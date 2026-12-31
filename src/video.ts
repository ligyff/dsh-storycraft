import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bookDir, imagesDir } from './store.ts'
import type { Book } from './types.ts'

export type VideoEngine = 'edge' | 'cosyvoice' | 'say'

export interface VideoOptions {
  engine?: string
  voice?: string
  bilingual?: boolean
  refAudio?: string
  refText?: string
}

export interface VideoResult {
  videoPath: string
  srtPath: string
  duration: number
  pages: number
  engine: VideoEngine
}

const binCache = new Map<string, string>()

function resolveBin(key: string, candidates: (string | undefined)[], args: string[], pythonProbe?: string): string {
  const ck = key + ':' + (pythonProbe ?? '')
  const hit = binCache.get(ck)
  if (hit) return hit
  for (const c of candidates) {
    if (!c) continue
    if (c.includes('/') && !existsSync(c)) continue
    const cmdArgs = pythonProbe ? ['-c', pythonProbe] : args
    const r = spawnSync(c, cmdArgs, { stdio: 'ignore', timeout: 10_000 })
    if (!r.error && r.status === 0) {
      binCache.set(ck, c)
      return c
    }
  }
  throw new Error(`找不到可用的 ${key}（已尝试常见安装路径）。macOS 可执行 brew install ffmpeg，或设置环境变量 ${key === 'ffmpeg' ? 'FFMPEG' : key.toUpperCase()} 指定路径。`)
}

export function generateBookVideo(book: Book, opts: VideoOptions = {}): Promise<VideoResult> {
  if (book.pages.length === 0) return Promise.reject(new Error('请先生成故事，再导出视频'))
  const missing = book.pages.filter(p => !p.image || !existsSync(join(imagesDir(book.id), p.image)))
  if (missing.length > 0) {
    return Promise.reject(new Error(`还有 ${missing.length} 页（第 ${missing.map(p => p.id).join('、')} 页）缺少插画，请先补齐插画后再导出视频。`))
  }
  const engine: VideoEngine = opts.engine === 'cosyvoice' || opts.engine === 'say' ? opts.engine : 'edge'
  const refAudio = (opts.refAudio ?? '').trim()
  const refText = (opts.refText ?? '').trim()
  if (engine === 'cosyvoice') {
    if (!refAudio || !existsSync(refAudio) || !refText) {
      return Promise.reject(new Error('CosyVoice3 配音需要参考语音文件路径 refAudio 和该录音的逐字文本 refText。请先询问用户是否需要克隆声音并请用户提供 5–20 秒的语音文件（.m4a/.wav/.mp3 均可），核对录音原话后再传入这两个参数调用。'))
    }
  }

  const ffmpeg = resolveBin('ffmpeg', [process.env.FFMPEG, process.env.STORYCRAFT_FFMPEG, '/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', 'ffmpeg'], ['-version'])
  const ffprobe = resolveBin('ffprobe', [process.env.FFPROBE, process.env.STORYCRAFT_FFPROBE, '/opt/homebrew/bin/ffprobe', '/usr/local/bin/ffprobe', 'ffprobe'], ['-version'])
  const probe = engine === 'edge' ? 'import PIL, edge_tts' : 'import PIL'
  const python = resolveBin('python3', [process.env.STORYCRAFT_PYTHON, '/usr/bin/python3', '/opt/homebrew/bin/python3', 'python3'], [], probe)

  const composeScript = fileURLToPath(new URL('../video/compose.py', import.meta.url))
  if (!existsSync(composeScript)) return Promise.reject(new Error(`未找到视频合成脚本: ${composeScript}`))

  const workDir = join(bookDir(book.id), 'video')
  mkdirSync(workDir, { recursive: true })
  const jobFile = join(workDir, `job-${process.pid}-${Date.now()}.json`)
  const outPath = join(bookDir(book.id), 'book.mp4')
  const srtPath = join(bookDir(book.id), 'book.srt')
  writeFileSync(jobFile, JSON.stringify({
    bookId: book.id,
    title: book.title || book.character || '绘本',
    workDir,
    outPath,
    srtPath,
    engine,
    voice: opts.voice ?? '',
    bilingual: !!opts.bilingual,
    showEn: book.language === '双语',
    refAudio,
    refText,
    ffmpeg,
    ffprobe,
    pages: book.pages.map(p => ({ id: p.id, text: p.text, textEn: p.textEn, image: join(imagesDir(book.id), p.image!) })),
  }), 'utf8')

  return new Promise<VideoResult>((resolve, reject) => {
    const child = spawn(python, [composeScript, jobFile], { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    let settled = false
    const killTimer = setTimeout(() => {
      child.kill('SIGTERM')
      setTimeout(() => { if (!settled) child.kill('SIGKILL') }, 30_000).unref()
    }, 540_000)
    killTimer.unref()

    const cleanup = () => {
      clearTimeout(killTimer)
      try { rmSync(jobFile, { force: true }) } catch {}
    }
    child.stdout.on('data', d => { stdout = (stdout + String(d)).slice(-1_000_000) })
    child.stderr.on('data', d => { stderr = (stderr + String(d)).slice(-2_000_000) })
    child.on('error', err => {
      settled = true; cleanup(); reject(err)
    })
    child.on('close', code => {
      settled = true
      cleanup()
      if (code !== 0) {
        const detail = stderr.trim().split('\n').slice(-8).join('\n')
        reject(new Error(`视频合成失败（退出码 ${code}）：\n${detail || stdout.slice(-800)}`))
        return
      }
      try {
        const line = stdout.trim().split('\n').filter(Boolean).pop() ?? ''
        const parsed = JSON.parse(line) as { video: string; srt: string; duration: number; pages: number }
        if (!existsSync(parsed.video) || statSync(parsed.video).size === 0) throw new Error('输出文件不存在或为空')
        resolve({ videoPath: parsed.video, srtPath: parsed.srt, duration: parsed.duration, pages: parsed.pages, engine })
      } catch (e) {
        reject(new Error(`解析视频结果失败: ${e instanceof Error ? e.message : String(e)}\n${stderr.slice(-600)}`))
      }
    })
  })
}
