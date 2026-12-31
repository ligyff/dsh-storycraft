#!/usr/bin/env python3
"""StoryCraft 有声绘本视频合成：TTS 配音 + Pillow 排单帧 + FFmpeg 合成 MP4。

用法: python3 video/compose.py job.json   或   python3 video/compose.py --self-check
stdout 最后一行输出 JSON 结果，进度日志走 stderr。
"""
import asyncio
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import time
import urllib.request
import wave

W, H = 1920, 1080
FPS = 30
LEAD_PAD = 0.45
TAIL_PAD = 0.9
PROMPT_PREFIX = "You are a helpful assistant.<|endofprompt|>"
COSY_URL = "http://127.0.0.1:8765"
COSY_CLI = str(Path.home() / "cosyvoice3.sh")
COSY_SERVER_RE = "cosyvoice3_server.py"

FONT_CANDIDATES = [
    "/System/Library/Fonts/PingFang.ttc",
    "/System/Library/Fonts/Hiragino Sans GB.ttc",
    "/System/Library/Fonts/STHeiti Medium.ttc",
    "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
    "C:/Windows/Fonts/msyh.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
]


def log(msg):
    print(msg, file=sys.stderr, flush=True)


def run(cmd, timeout=300, check=True):
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if check and r.returncode != 0:
        raise RuntimeError(f"命令失败({r.returncode}): {cmd[0]}\n{(r.stderr or r.stdout)[-600:]}")
    return r


def media_duration(ffprobe, file):
    out = run([ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(file)], timeout=30).stdout.strip()
    return float(out)


def to_wav24(ffmpeg, src, dst):
    run([ffmpeg, "-y", "-loglevel", "error", "-i", str(src), "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", str(dst)], timeout=120)


def cosy_prefix_ref(text):
    t = text.strip()
    return t if t.startswith("You are a helpful assistant") else PROMPT_PREFIX + t


def wrap_text(draw, text, font, max_width):
    tokens = re.findall(r"[A-Za-z0-9'’\-]+|\s+|.", text.strip())
    lines, cur = [], ""
    for tok in tokens:
        if not cur and tok.isspace():
            continue
        cand = cur + tok
        if cur and draw.textlength(cand, font=font) > max_width:
            if tok in "，。、；：！？）】》”’,.!?;:":
                cur = cand
                continue
            lines.append(cur.strip())
            cur = "" if tok.isspace() else tok
        else:
            cur = cand
    if cur.strip():
        lines.append(cur.strip())
    return lines or [""]


def srt_time(sec):
    ms = int(round(sec * 1000))
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def make_srt(cues):
    blocks = []
    for i, (start, end, text) in enumerate(cues, 1):
        blocks.append(f"{i}\n{srt_time(start)} --> {srt_time(max(end, start + 0.5))}\n{text.strip()}\n")
    return "\n".join(blocks)


def verify_cosy_stopped():
    lsof = shutil.which("lsof") or "/usr/sbin/lsof"
    ok = True
    st = run(["zsh", COSY_CLI, "status"], timeout=20, check=False)
    good = st.returncode == 0 and st.stdout.startswith("Stopped") and not st.stdout.startswith("Stopped?")
    ok = ok and good
    pg = run(["pgrep", "-f", COSY_SERVER_RE], timeout=10, check=False)
    ok = ok and (pg.returncode != 0 and not pg.stdout.strip())
    ls = run([lsof, "-nP", "-iTCP:8765", "-sTCP:LISTEN", "-t"], timeout=10, check=False)
    ok = ok and (ls.returncode != 0 and not ls.stdout.strip())
    try:
        urllib.request.urlopen(COSY_URL + "/health", timeout=2)
        ok = False
    except Exception:
        pass
    return ok


def stop_cosy_verified():
    run(["zsh", COSY_CLI, "stop"], timeout=60, check=False)
    if verify_cosy_stopped():
        return
    run(["pkill", "-f", "/Volumes/samsung/cosyvoice3/cosyvoice3_server.py"], timeout=10, check=False)
    time.sleep(2)
    if not verify_cosy_stopped():
        raise RuntimeError("CosyVoice3 服务未能完全关闭，请手动执行 ~/cosyvoice3.sh stop 检查残留进程")


def synth_cosy_batch(pages, texts, cache_dir, ref_wav, ref_text):
    missing = [(i, p, texts[i]) for i, p in enumerate(pages) if not (cache_dir / p["_wavName"]).exists()]
    if not missing:
        return
    if not os.path.exists(COSY_CLI):
        raise RuntimeError(f"未找到 CosyVoice3 启动脚本 {COSY_CLI}，无法使用 CosyVoice3 配音")
    payload_base = {"ref_audio": str(ref_wav), "ref_text": cosy_prefix_ref(ref_text), "speed": 1.0}
    try:
        st = run(["zsh", COSY_CLI, "status"], timeout=20, check=False)
        if not st.stdout.startswith("Running"):
            log("启动 CosyVoice3 服务…")
            try:
                run(["zsh", COSY_CLI, "start"], timeout=210)
            except RuntimeError as e:
                if "operation not permitted" in str(e):
                    raise RuntimeError("CosyVoice3 启动目录 /Volumes/samsung/cosyvoice3 的日志/run 文件被当前沙箱拒绝写入。请改用 edge 引擎，或在非沙箱环境/放开该目录权限后重试。") from e
                raise
        for i, p, spoken in missing:
            target = cache_dir / p["_wavName"]
            body = dict(payload_base, text=spoken, output=str(target))
            log(f"CosyVoice3 合成第 {i + 1} 页配音…")
            req = urllib.request.Request(
                COSY_URL + "/generate",
                data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=600) as resp:
                json.loads(resp.read().decode("utf-8"))
            if not target.exists() or target.stat().st_size < 1000:
                raise RuntimeError(f"CosyVoice3 第 {i + 1} 页未生成有效音频文件")
    finally:
        log("关闭并验证 CosyVoice3 服务…")
        stop_cosy_verified()


def synth_pages(job, pages, work_dir, ffmpeg, ffprobe):
    tts_dir = work_dir / "tts"
    tts_dir.mkdir(parents=True, exist_ok=True)
    engine = job["engine"]
    voice = job.get("voice") or ""
    bilingual = bool(job.get("bilingual"))
    ref_key = ""
    if engine == "cosyvoice":
        ref_dur = media_duration(ffprobe, job["refAudio"])
        if ref_dur > 30:
            raise RuntimeError(f"参考录音时长 {ref_dur:.1f}s 超过 30 秒，请提供 5–20 秒的干净人声片段")
        ref_dir = work_dir / "ref"
        ref_dir.mkdir(parents=True, exist_ok=True)
        ref_wav = ref_dir / "ref_24k.wav"
        to_wav24(ffmpeg, job["refAudio"], ref_wav)
        ref_key = hashlib.sha256(ref_wav.read_bytes()).hexdigest()[:12]
    else:
        ref_wav = None

    spoken_list = []
    for p in pages:
        t = (p.get("text") or "").strip()
        en = (p.get("textEn") or "").strip()
        spoken = (t + " " + en) if (bilingual and en) else t
        spoken = spoken.strip()
        if not spoken:
            raise RuntimeError(f"第 {p['id']} 页正文为空，无法配音")
        spoken_list.append(spoken)
        h = hashlib.sha256(json.dumps([engine, voice, spoken, ref_key], ensure_ascii=False).encode("utf-8")).hexdigest()[:24]
        p["_wavName"] = f"{h}.wav"

    if engine == "cosyvoice":
        synth_cosy_batch(pages, spoken_list, tts_dir, ref_wav, job["refText"])
    else:
        for i, (p, spoken) in enumerate(zip(pages, spoken_list)):
            dst = tts_dir / p["_wavName"]
            if dst.exists() and dst.stat().st_size > 1000:
                continue
            log(f"合成第 {i + 1}/{len(pages)} 页配音（{engine}）…")
            if engine == "edge":
                try:
                    import edge_tts
                except ImportError as e:
                    raise RuntimeError("当前 Python 未安装 edge_tts，请运行 python3 -m pip install edge-tts，或改用 say 引擎") from e
                mp3 = dst.with_suffix(".mp3")
                asyncio.run(edge_tts.Communicate(spoken, voice or "zh-CN-XiaoxiaoNeural").save(str(mp3)))
                to_wav24(ffmpeg, mp3, dst)
                mp3.unlink(missing_ok=True)
            elif engine == "say":
                if not shutil.which("say"):
                    raise RuntimeError("当前系统没有 macOS say 命令，请改用 edge 引擎")
                aiff = dst.with_suffix(".aiff")
                cmd = ["say", "-o", str(aiff)]
                if voice:
                    cmd += ["-v", voice]
                r = run(cmd + [spoken], timeout=60, check=False)
                if r.returncode != 0 and voice:
                    log(f"say 音色 {voice} 不可用，改用系统默认音色")
                    run(["say", "-o", str(aiff), spoken], timeout=60)
                to_wav24(ffmpeg, aiff, dst)
                aiff.unlink(missing_ok=True)
            else:
                raise RuntimeError(f"不支持的配音引擎: {engine}")

    wavs, durs = [], []
    for p in pages:
        w = tts_dir / p["_wavName"]
        wavs.append(w)
        durs.append(media_duration(ffprobe, w))
    return wavs, durs, spoken_list


def load_font(size):
    from PIL import ImageFont
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


def render_pages(pages, show_en, frames_dir):
    from PIL import Image, ImageDraw, ImageOps
    frames_dir.mkdir(parents=True, exist_ok=True)
    paths = []
    for idx, p in enumerate(pages):
        canvas = Image.new("RGB", (W, H), "#FAF6EE")
        draw = ImageDraw.Draw(canvas)
        zh_text = (p.get("text") or "").strip()
        en_text = (p.get("textEn") or "").strip() if show_en else ""

        zh_size = 44 if len(zh_text) <= 44 else 38
        zh_font = load_font(zh_size)
        zh_lines = wrap_text(draw, zh_text, zh_font, W - 320)
        if len(zh_lines) > 3:
            zh_font = load_font(34)
            zh_lines = wrap_text(draw, zh_text, zh_font, W - 260)
            zh_line_h = 48
        else:
            zh_line_h = int(zh_size * 1.42)

        en_font, en_lines, en_line_h = None, [], 0
        if en_text:
            en_font = load_font(30)
            en_lines = wrap_text(draw, en_text, en_font, W - 360)
            en_line_h = 40

        text_h = len(zh_lines) * zh_line_h + (len(en_lines) * en_line_h + 12 if en_lines else 0) + 46
        text_h = max(text_h, 150)
        img_top, img_bottom = 46, H - text_h - 22
        box_w, box_h = W - 200, img_bottom - img_top

        im = ImageOps.exif_transpose(Image.open(p["image"]).convert("RGB"))
        fitted = ImageOps.contain(im, (box_w, box_h), Image.Resampling.LANCZOS)
        fx = (W - fitted.width) // 2
        fy = img_top + (box_h - fitted.height) // 2
        pad = 10
        draw.rounded_rectangle(
            [fx - pad, fy - pad, fx + fitted.width + pad, fy + fitted.height + pad],
            radius=16, fill="#FFFFFF", outline="#E5DDD0", width=2,
        )
        canvas.paste(fitted, (fx, fy))

        ty = H - text_h + 18
        for ln in zh_lines:
            tw = draw.textlength(ln, font=zh_font)
            draw.text(((W - tw) / 2, ty), ln, font=zh_font, fill="#2A2520")
            ty += zh_line_h
        if en_lines:
            ty += 8
            for ln in en_lines:
                tw = draw.textlength(ln, font=en_font)
                draw.text(((W - tw) / 2, ty), ln, font=en_font, fill="#6B6258")
                ty += en_line_h

        label = f"{idx + 1} / {len(pages)}"
        num_font = load_font(24)
        draw.text((W - 90 - draw.textlength(label, font=num_font), H - 48), label, font=num_font, fill="#9A9286")

        out = frames_dir / f"page_{idx + 1:02d}.png"
        canvas.save(out, format="PNG")
        paths.append(out)
    return paths


def build_video(ffmpeg, frames, wavs, seg_durs, voice_starts, srt_path, total, tmp_out, out_path):
    n = len(frames)
    cmd = [ffmpeg, "-y", "-loglevel", "error"]
    for f, d in zip(frames, seg_durs):
        cmd += ["-loop", "1", "-framerate", str(FPS), "-t", f"{d:.3f}", "-i", str(f)]
    for w in wavs:
        cmd += ["-i", str(w)]
    cmd += ["-i", str(srt_path)]

    fc = []
    for i in range(n):
        fc.append(f"[{i}:v]scale={W}:{H},fps={FPS},format=yuv420p,setsar=1[v{i}]")
    fc.append("".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0,tpad=stop_mode=clone:stop_duration=2,trim=duration={total:.3f},setpts=PTS-STARTPTS[vout]")
    for i in range(n):
        ms = int(round(voice_starts[i] * 1000))
        fc.append(f"[{n + i}:a]aresample=24000,adelay={ms}:all=1[a{i}]")
    fc.append("".join(f"[a{i}]" for i in range(n)) + f"amix=inputs={n}:duration=longest:normalize=0,apad,atrim=duration={total:.3f},asetpts=PTS-STARTPTS[aout]")

    cmd += [
        "-filter_complex", ";".join(fc),
        "-map", "[vout]", "-map", "[aout]", "-map", f"{2 * n}:s?",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", str(FPS),
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
        "-c:s", "mov_text", "-metadata:s:s:0", "language=zho",
        "-movflags", "+faststart", str(tmp_out),
    ]
    log("FFmpeg 合成视频中…")
    run(cmd, timeout=600)
    os.replace(tmp_out, out_path)


def self_check():
    from PIL import Image, ImageDraw
    draw = ImageDraw.Draw(Image.new("RGB", (100, 100)))
    assert wrap_text(draw, "Hello world test", load_font(40), 80)
    assert cosy_prefix_ref("你好") == PROMPT_PREFIX + "你好"
    assert cosy_prefix_ref(PROMPT_PREFIX + "你好") == PROMPT_PREFIX + "你好"
    s = make_srt([(0.5, 2.25, "第一行"), (3.0, 5.0, "第二行")])
    assert "00:00:00,500 --> 00:00:02,250" in s and "2\n00:00:03,000" in s
    print("SELF_CHECK_OK")


def main():
    if len(sys.argv) == 2 and sys.argv[1] == "--self-check":
        self_check()
        return
    if len(sys.argv) != 2:
        raise SystemExit("usage: compose.py <job.json> | --self-check")
    def on_term(signum, _frame):
        raise SystemExit(128 + signum)
    signal.signal(signal.SIGTERM, on_term)

    job = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    ffmpeg, ffprobe = job["ffmpeg"], job["ffprobe"]
    work_dir = Path(job["workDir"])
    work_dir.mkdir(parents=True, exist_ok=True)
    pages = job["pages"]

    wavs, durs, spoken_list = synth_pages(job, pages, work_dir, ffmpeg, ffprobe)
    seg_durs, voice_starts, cues = [], [], []
    cur = 0.0
    for d, spoken in zip(durs, spoken_list):
        v_start = cur + LEAD_PAD
        seg_dur = round(LEAD_PAD + d + TAIL_PAD, 3)
        seg_durs.append(seg_dur)
        voice_starts.append(round(v_start, 3))
        cues.append((v_start, min(cur + seg_dur - 0.2, v_start + d + 0.15), spoken))
        cur += seg_dur
    total = round(cur, 3)

    frames = render_pages(pages, bool(job.get("showEn")), work_dir / "frames")
    srt_path = Path(job["srtPath"])
    srt_path.write_text(make_srt(cues), encoding="utf-8")
    out_path = Path(job["outPath"])
    build_video(ffmpeg, frames, wavs, seg_durs, voice_starts, srt_path, total, work_dir / "out_tmp.mp4", out_path)

    print(json.dumps({
        "ok": True, "video": str(out_path), "srt": str(srt_path),
        "duration": round(media_duration(ffprobe, out_path), 2),
        "pages": len(pages), "engine": job["engine"],
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
