export const CARD_HTML = String.raw`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>StoryCraft 绘本工坊</title>
<style>
  :root {
    color-scheme: light dark;
    font: 14px/1.5 ui-sans-serif, system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
    --bg: color-mix(in srgb, Canvas 96%, CanvasText 4%);
    --card: Canvas;
    --line: color-mix(in srgb, CanvasText 14%, transparent);
    --soft: color-mix(in srgb, CanvasText 62%, transparent);
    --accent: #2563eb;
    --accent-soft: color-mix(in srgb, #2563eb 12%, transparent);
    --warm: #f59e0b;
    --ok: #059669;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: transparent; color: CanvasText; }
  .wrap { display: flex; flex-direction: column; max-height: 780px; }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--line); }
  .brand { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 15px; min-width: 0; }
  .brand .mark { width: 22px; height: 22px; border-radius: 7px; background: linear-gradient(135deg, #2563eb, #f59e0b); flex: none; }
  .badge { font-weight: 500; font-size: 12px; color: var(--soft); max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stage-pill { flex: none; font-size: 12px; font-weight: 600; color: var(--accent); background: var(--accent-soft); padding: 4px 10px; border-radius: 999px; }
  .body { padding: 12px 14px; overflow: auto; flex: 1; }
  .hint { font-size: 12px; color: var(--soft); margin: 0 0 10px; }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
  .field label { font-size: 12.5px; color: var(--soft); font-weight: 600; }
  input, textarea, select { width: 100%; border: 1px solid var(--line); border-radius: 9px; background: var(--card); color: CanvasText; padding: 7px 9px; font: inherit; font-size: 13.5px; outline: none; }
  input:focus, textarea:focus, select:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent); }
  textarea { resize: vertical; }
  .btn { border: 1px solid var(--line); background: var(--card); color: CanvasText; padding: 7px 12px; border-radius: 9px; font: inherit; font-size: 13px; cursor: pointer; font-weight: 600; }
  .btn.primary { background: var(--accent); color: #fff; border-color: transparent; }
  .btn.warm { background: #fff7ed; color: #b45309; border-color: #fed7aa; }
  .btn.small { padding: 4px 9px; font-size: 12px; border-radius: 7px; }
  .btn:disabled { opacity: .45; cursor: not-allowed; }
  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .spacer { flex: 1; }
  .save-state { font-size: 12px; color: var(--soft); }
  .status { min-height: 22px; padding: 6px 14px 8px; font-size: 12px; color: var(--soft); border-top: 1px solid var(--line); }
  .status.err { color: #dc2626; }
  .notice { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; border-radius: 9px; padding: 7px 10px; font-size: 12px; margin-bottom: 10px; }
  .muted { color: var(--soft); font-size: 12px; }

  /* story editor */
  .story-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
  .story-head .title { font-weight: 700; font-size: 14px; }
  .story-layout { display: grid; grid-template-columns: 150px 1fr; gap: 12px; align-items: start; }
  .page-list { display: flex; flex-direction: column; gap: 6px; max-height: 420px; overflow: auto; padding-right: 2px; }
  .page-list button { display: flex; align-items: center; gap: 8px; width: 100%; text-align: left; border: 1px solid var(--line); background: var(--card); color: CanvasText; border-radius: 9px; padding: 6px 8px; font: inherit; font-size: 12.5px; cursor: pointer; }
  .page-list button.on { border-color: var(--accent); background: var(--accent-soft); font-weight: 600; }
  .page-list .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--soft); flex: none; }
  .page-list .dot.ok { background: var(--ok); }
  .editor { border: 1px solid var(--line); border-radius: 12px; padding: 12px; background: var(--card); }
  .editor-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-size: 12.5px; color: var(--soft); }
  .editor label { display: block; font-size: 12px; font-weight: 600; color: var(--soft); margin: 6px 0 4px; }
  .editor textarea { line-height: 1.7; }
  .char-count { text-align: right; font-size: 11px; color: var(--soft); margin-top: 2px; }
  .ref-box { display: flex; gap: 8px; align-items: flex-start; padding: 8px 10px; border: 1px dashed var(--line); border-radius: 10px; margin-bottom: 10px; font-size: 12px; color: var(--soft); }
  .ref-box b { color: CanvasText; }

  /* book */
  .book-top { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
  .spread { display: grid; grid-template-columns: 1.05fr .95fr; gap: 16px; align-items: stretch; }
  .book-page { border-radius: 16px; overflow: hidden; background: #f3f4f6; border: 1px solid var(--line); display: flex; align-items: center; justify-content: center; min-height: 340px; max-height: 430px; }
  .book-page img { display: block; width: 100%; height: 100%; max-height: 430px; object-fit: contain; }
  .book-page .empty { color: #9ca3af; font-size: 13px; padding: 40px 20px; text-align: center; }
  .book-text { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 16px; padding: 16px; background: var(--card); }
  .book-text .kicker { font-size: 11.5px; letter-spacing: .08em; color: var(--soft); text-transform: uppercase; margin-bottom: 4px; }
  .book-text h3 { margin: 0 0 10px; font-size: 18px; line-height: 1.35; }
  .book-text .zh { font-size: 16px; line-height: 1.9; margin: 0 0 12px; }
  .book-text .en { font-size: 13px; line-height: 1.75; color: var(--soft); margin: 0 0 12px; font-style: italic; }
  .book-text .controls { margin-top: auto; }
  .filmstrip { display: flex; gap: 8px; overflow-x: auto; padding: 10px 2px 2px; }
  .filmstrip button { flex: none; width: 58px; border: 2px solid transparent; border-radius: 10px; padding: 2px; background: var(--bg); cursor: pointer; font: inherit; color: var(--soft); }
  .filmstrip button.on { border-color: var(--accent); color: CanvasText; }
  .filmstrip .thumb { width: 50px; height: 66px; border-radius: 7px; overflow: hidden; background: #e5e7eb; display: flex; align-items: center; justify-content: center; font-size: 12px; color: #9ca3af; margin-bottom: 2px; }
  .filmstrip .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .filmstrip .num { font-size: 11px; font-weight: 600; }

  .page-list-tools { display: flex; flex-direction: column; gap: 5px; margin-top: 4px; }
  @media (max-width: 620px) {
    .story-layout { grid-template-columns: 1fr; }
    .page-list { flex-direction: row; flex-wrap: wrap; max-height: none; }
    .page-list button { width: auto; }
    .spread { grid-template-columns: 1fr; }
    .grid2 { grid-template-columns: 1fr; }
  }
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <div class="brand"><span class="mark"></span><span>StoryCraft 绘本工坊</span><span class="badge" id="title-badge"></span></div>
    <div class="stage-pill" id="stage-pill"></div>
  </div>
  <div class="body" id="body"></div>
  <div class="status" id="status" role="status" aria-live="polite"></div>
</div>
<script>
(function () {
  "use strict";
  var S = null;
  var kind = "";
  var storyIndex = 0;
  var readerIndex = 0;
  var lastPdfUrl = "";
  var busy = false;
  var reqNo = 0;
  var pending = {};
  var hostCaps = null;
  var parentOrigin = "";
  var synced = false;
  var setupTimer = 0;
  var pageTimer = 0;
  try { parentOrigin = document.referrer ? new URL(document.referrer).origin : ""; } catch (e) { parentOrigin = ""; }

  function post(msg) { window.parent.postMessage(msg, parentOrigin || "*"); }
  function request(method, params, timeout) {
    var id = "sc-" + (++reqNo);
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { delete pending[id]; reject(new Error("宿主未响应请求: " + method)); }, timeout || 120000);
      pending[id] = { resolve: resolve, reject: reject, timer: timer };
      post({ jsonrpc: "2.0", id: id, method: method, params: params || {} });
    });
  }
  function notify(method, params) { post({ jsonrpc: "2.0", method: method, params: params || {} }); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function $(id) { return document.getElementById(id); }
  function setStatus(text, isErr) {
    var el = $("status");
    el.textContent = text || "";
    el.className = "status" + (isErr ? " err" : "");
    scheduleSize();
  }
  function scheduleSize() {
    requestAnimationFrame(function () {
      try {
        var h = Math.ceil(document.documentElement.scrollHeight);
        notify("ui/notifications/size-changed", { width: Math.ceil(window.innerWidth), height: h });
      } catch (e) {}
    });
  }
  function toolResult(payload) {
    if (!payload || typeof payload !== "object") return null;
    if (payload.structuredContent) return payload.structuredContent;
    if (payload.result && payload.result.structuredContent) return payload.result.structuredContent;
    return payload;
  }
  function stageLabel(k) {
    return k === "setup" ? "① 创作设定" : k === "story" ? "② 故事编辑" : k === "book" ? "绘本预览" : "";
  }
  function applyState(next, renderIt) {
    if (!next || next.view !== "storycraft") return;
    if (!kind) {
      kind = next.cardKind || (next.pages.length === 0 ? "setup" : next.pages.every(function (p) { return p.imageUrl; }) ? "book" : "story");
    }
    S = next;
    S.cardKind = kind;
    if (storyIndex >= S.pages.length) storyIndex = Math.max(0, S.pages.length - 1);
    if (readerIndex >= S.pages.length) readerIndex = Math.max(0, S.pages.length - 1);
    if (renderIt !== false) render();
  }
  async function callTool(name, args, opts) {
    opts = opts || {};
    var res = await request("tools/call", { name: name, arguments: args || {} }, 180000);
    if (res && res.isError) {
      var text = (res.content || []).map(function (c) { return c.text || ""; }).join("\n");
      throw new Error(text || "工具调用失败: " + name);
    }
    var sc = toolResult(res);
    if (!opts.silent && sc && sc.view === "storycraft") applyState(sc, true);
    if (opts.assign && sc && sc.view === "storycraft") applyState(sc, false);
    return sc || res;
  }
  async function sendTask(visible, marker, payload, instructions) {
    var ctx = marker + " " + JSON.stringify(payload) + "\n" + instructions;
    var hidden = false;
    if (hostCaps && hostCaps.updateModelContext) {
      try {
        await request("ui/update-model-context", {
          content: [{ type: "text", text: ctx }],
          structuredContent: Object.assign({ action: marker }, payload)
        }, 30000);
        hidden = true;
      } catch (e) { hidden = false; }
    }
    var text = hidden ? visible : visible + "\n\n" + ctx;
    await request("ui/message", { role: "user", content: [{ type: "text", text: text }] }, 30000);
  }
  async function openLink(url) {
    await request("ui/open-link", { url: url }, 30000);
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    render();
    try { await fn(); } catch (e) { setStatus(e && e.message ? e.message : String(e), true); }
    busy = false;
    render();
  }

  function renderHeader() {
    $("title-badge").textContent = S ? (S.title || S.character || S.bookId) : "";
    $("stage-pill").textContent = stageLabel(kind);
  }

  function renderSetup() {
    var opts = [3, 4, 5, 6, 8, 10, 12];
    if (opts.indexOf(S.requestedPages) < 0) opts.push(S.requestedPages);
    opts.sort(function (a, b) { return a - b; });
    var html = "";
    html += '<p class="hint">这里会确认故事创意、主角、年龄段、页数和画风；年龄段直接决定句子难度和篇幅，输入内容会自动保存。</p>';
    html += '<div id="setup-form">';
    html += '<div class="field"><label for="f-idea">故事创意</label><textarea id="f-idea" rows="3" placeholder="例如：小兔子在森林里发现一颗神奇种子，每天浇水，长成一棵结满糖果的树">' + esc(S.idea) + "</textarea></div>";
    html += '<div class="grid2">';
    html += '<div class="field"><label for="f-character">主角名字</label><input id="f-character" value="' + esc(S.character) + '" placeholder="例如：小兔子、朵朵"></div>';
    html += '<div class="field"><label for="f-age">适合年龄段（可点选也可直接输入）</label><input id="f-age" list="age-presets" value="' + esc(S.ageRange || "3-5岁") + '" placeholder="例如：3-5岁"><datalist id="age-presets"><option value="0-2岁"></option><option value="3-5岁"></option><option value="5-7岁"></option><option value="7-10岁"></option></datalist></div>';
    html += '<div class="field"><label for="f-pages">页数（每页一个场景）</label><select id="f-pages">' + opts.map(function (n) { return '<option value="' + n + '"' + (n === S.requestedPages ? " selected" : "") + ">" + n + " 页</option>"; }).join("") + "</select></div>";
    html += '<div class="field"><label for="f-style">画风</label><select id="f-style">' + ["卡通", "水彩画", "动漫", "中国风", "漫画风", "油画", "古典", "水墨画"].map(function (s) { return '<option value="' + s + '"' + (s === S.style ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select></div>";
    html += '<div class="field"><label for="f-language">语言</label><select id="f-language"><option value="双语"' + (S.language === "双语" ? " selected" : "") + '>中英双语</option><option value="中文"' + (S.language === "中文" ? " selected" : "") + ">仅中文</option></select></div>";
    html += "</div></div>";
    html += '<div class="row"><button class="btn primary" data-action="start-story"' + (busy ? " disabled" : "") + '>生成故事</button><span class="save-state" id="save-state">输入会自动保存</span></div>';
    return html;
  }

  function renderStory() {
    if (!S.pages.length) return '<p class="muted">还没有故事。</p>';
    var page = S.pages[storyIndex];
    var missingCount = S.pages.filter(function (p) { return !p.imageUrl; }).length;
    var html = "";
    html += '<div class="story-head"><span class="title">' + esc(S.title || S.character || "我的绘本") + '</span><span class="muted">共 ' + S.pages.length + ' 页 · ' + esc(S.ageRange || '3-5岁') + ' · ' + esc(S.style) + ' · ' + (S.language === "中文" ? "仅中文" : "中英双语") + '</span><span class="spacer"></span><span class="save-state" id="save-state">输入会自动保存</span><button class="btn primary" data-action="illustrate-story"' + (busy ? " disabled" : "") + '>' + (missingCount > 0 ? "生成插画（" + missingCount + " 页未配图）" : "生成插画") + '</button></div>';
    if (S.characterDescription) {
      html += '<div class="ref-box"><span>👤</span><div><b>角色设定：</b>' + esc(S.characterDescription) + "</div></div>";
    }
    html += '<div class="story-layout">';
    html += '<div><div class="page-list">';
    S.pages.forEach(function (p, i) {
      html += '<button data-action="goto-story" data-idx="' + i + '" class="' + (i === storyIndex ? "on" : "") + '"><span class="dot' + (p.imageUrl ? " ok" : "") + '"></span>第 ' + (i + 1) + ' 页' + (p.imageUrl ? " · 已配图" : "") + "</button>";
    });
    html += '</div><div class="page-list-tools"><button class="btn small" data-action="story-add-page"' + (busy ? " disabled" : "") + '>＋ 添加一页</button><button class="btn small" data-action="story-ask-add-page"' + (busy ? " disabled" : "") + '>让助手续写一页</button></div></div>';
    html += '<div class="editor" data-edit-page="' + page.id + '">';
    html += '<div class="editor-head"><span>第 ' + (storyIndex + 1) + " / " + S.pages.length + ' 页</span><span>' + (page.imageUrl ? "✓ 已有插画" : page.imageError ? "✗ " + esc(page.imageError) : "尚无插画") + "</span></div>";
    html += '<label for="edit-zh">中文正文</label><textarea id="edit-zh" rows="5" maxlength="400" placeholder="按 ' + esc(S.ageRange || "3-5岁") + ' 理解能力来写">' + esc(page.text) + '</textarea><div class="char-count" id="count-zh">' + page.text.length + " / 400</div>";
    if (S.language === "双语") {
      html += '<label for="edit-en">English text</label><textarea id="edit-en" rows="4" maxlength="800" placeholder="Simple English for children">' + esc(page.textEn) + '</textarea><div class="char-count" id="count-en">' + page.textEn.length + " / 800</div>";
    }
    html += '<div class="row" style="margin-top:8px"><button class="btn" data-action="prev-story"' + (storyIndex === 0 ? " disabled" : "") + '>上一页</button><button class="btn" data-action="next-story"' + (storyIndex >= S.pages.length - 1 ? " disabled" : "") + '>下一页</button><button class="btn" data-action="story-delete-page"' + (S.pages.length <= 1 || busy ? " disabled" : "") + '>删除本页</button><span class="spacer"></span><button class="btn" data-action="save-story-page"' + (busy ? " disabled" : "") + '>保存本页</button><button class="btn warm" data-action="illustrate-page" data-id="' + page.id + '"' + (busy ? " disabled" : "") + '>' + (page.imageUrl ? "重画此页" : "生成此页") + '</button></div>';
    html += "</div></div>";
    return html;
  }

  function renderBook() {
    if (!S.pages.length) return '<p class="muted">还没有绘本内容。</p>';
    var page = S.pages[Math.min(readerIndex, S.pages.length - 1)];
    var html = "";
    html += '<div class="book-top"><button class="btn primary" data-action="export-pdf"' + (busy ? " disabled" : "") + '>下载 PDF</button><span class="spacer"></span><span class="muted">' + S.pages.length + " 页 · " + esc(S.style) + '</span><button class="btn small" data-action="sync"' + (busy ? " disabled" : "") + '>同步最新</button></div>';
    if (lastPdfUrl) {
      html += '<div class="pdf-tip" style="margin:8px 0;padding:8px 10px;border-radius:8px;font-size:12px;line-height:1.6;background:rgba(128,128,128,0.12)">已尝试在右侧栏打开 PDF。<b>若右侧打不开 PDF</b>，可点右侧按钮复制链接，到外部浏览器（Chrome / Safari）地址栏粘贴打开：<div class="row" style="margin-top:6px;display:flex;gap:8px"><input id="pdf-link-input" type="text" readonly value="' + esc(lastPdfUrl) + '" style="flex:1;min-width:0"><button class="btn small" data-action="copy-pdf">复制链接</button></div></div>';
    }
    html += '<div class="spread">';
    html += '<div><div class="book-page">' + (page.imageUrl ? '<img src="' + esc(page.imageUrl) + '" alt="第 ' + page.id + ' 页插画">' : '<div class="empty">这一页还没有插画<br>可以点右侧“生成此页”</div>') + "</div></div>";
    html += '<div class="book-text"><div class="kicker">' + esc(S.ageRange || "3-5岁") + " · 第 " + (readerIndex + 1) + " / " + S.pages.length + ' 页</div>';
    html += "<h3>" + esc(S.title || S.character || "我的绘本") + "</h3>";
    html += '<p class="zh">' + esc(page.text) + "</p>";
    if (S.language === "双语" && page.textEn) html += '<p class="en">' + esc(page.textEn) + "</p>";
    html += '<div class="controls"><div class="row"><button class="btn" data-action="prev-book"' + (readerIndex === 0 ? " disabled" : "") + '>上一页</button><button class="btn" data-action="next-book"' + (readerIndex >= S.pages.length - 1 ? " disabled" : "") + '>下一页</button><span class="spacer"></span><button class="btn warm" data-action="illustrate-page" data-id="' + page.id + '"' + (busy ? " disabled" : "") + '>' + (page.imageUrl ? "重新生成此页" : "生成此页") + "</button></div></div>";
    html += "</div></div>";
    html += '<div class="filmstrip">' + S.pages.map(function (p, i) {
      return '<button data-action="goto-book" data-idx="' + i + '" class="' + (i === readerIndex ? "on" : "") + '"><div class="thumb">' + (p.imageUrl ? '<img src="' + esc(p.imageUrl) + '" alt="">' : (i + 1)) + '</div><div class="num">' + (i + 1) + "</div></button>";
    }).join("") + "</div>";
    return html;
  }

  function render() {
    if (!S) {
      $("body").innerHTML = '<p class="muted">正在加载 StoryCraft…</p>';
      return;
    }
    renderHeader();
    var html = "";
    if (S.notice) html += '<div class="notice">' + esc(S.notice) + "</div>";
    if (kind === "setup") html += renderSetup();
    else if (kind === "story") html += renderStory();
    else html += renderBook();
    if (kind !== "book") html += '<p class="muted" style="margin-top:10px">AI 生成的文字和插画请家长审核后再给孩子阅读。</p>';
    $("body").innerHTML = html;
    scheduleSize();
  }

  function setupValues() {
    return {
      idea: ($("f-idea") || {}).value || "",
      character: ($("f-character") || {}).value || "",
      pages: Number(($("f-pages") || {}).value || S.requestedPages),
      style: ($("f-style") || {}).value || S.style,
      language: ($("f-language") || {}).value || S.language,
      ageRange: (($("f-age") || {}).value || S.ageRange || "3-5岁").trim() || "3-5岁",
    };
  }
  function setSaveState(text) { var el = $("save-state"); if (el) el.textContent = text; }
  async function saveSetup() {
    if (!S || kind !== "setup") return;
    var v = setupValues();
    S.idea = v.idea; S.character = v.character; S.requestedPages = v.pages; S.style = v.style; S.language = v.language; S.ageRange = v.ageRange;
    try {
      await callTool("update_params", Object.assign({ bookId: S.bookId, cardKind: "setup" }, v), { silent: true, assign: true });
      setSaveState("已自动保存 " + new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }));
    } catch (e) { setSaveState("保存失败，请重试"); }
  }
  function scheduleSetupSave() {
    clearTimeout(setupTimer);
    setSaveState("正在保存…");
    setupTimer = setTimeout(function () { void saveSetup(); }, 650);
  }
  function readStoryEditor() {
    var page = S.pages[storyIndex];
    if (!page) return;
    page.text = ($("edit-zh") || {}).value || "";
    var en = $("edit-en");
    if (en) page.textEn = en.value || "";
    var cz = $("count-zh"); if (cz) cz.textContent = page.text.length + " / 400";
    var ce = $("count-en"); if (ce) ce.textContent = page.textEn.length + " / 800";
  }
  async function saveStoryPage() {
    if (!S || kind !== "story") return;
    readStoryEditor();
    var page = S.pages[storyIndex];
    if (!page) return;
    try {
      await callTool("update_page", { bookId: S.bookId, sceneId: page.id, text: page.text, textEn: page.textEn, cardKind: "story" }, { silent: true, assign: true });
      setSaveState("已自动保存 " + new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }));
    } catch (e) { setSaveState("保存失败，请重试"); }
  }
  function schedulePageSave() {
    clearTimeout(pageTimer);
    setSaveState("正在保存…");
    pageTimer = setTimeout(function () { void saveStoryPage(); }, 650);
  }

  document.addEventListener("click", function (event) {
    var btn = event.target.closest("[data-action]");
    if (!btn || btn.disabled) return;
    var action = btn.getAttribute("data-action");
    if (action === "goto-story") { readStoryEditor(); storyIndex = Number(btn.getAttribute("data-idx")) || 0; render(); return; }
    if (action === "prev-story") { readStoryEditor(); storyIndex = Math.max(0, storyIndex - 1); render(); return; }
    if (action === "next-story") { readStoryEditor(); storyIndex = Math.min(S.pages.length - 1, storyIndex + 1); render(); return; }
    if (action === "goto-book") { readerIndex = Number(btn.getAttribute("data-idx")) || 0; render(); return; }
    if (action === "prev-book") { readerIndex = Math.max(0, readerIndex - 1); render(); return; }
    if (action === "next-book") { readerIndex = Math.min(S.pages.length - 1, readerIndex + 1); render(); return; }
    if (action === "save-story-page") {
      void run(async function () { await saveStoryPage(); setStatus("本页已保存"); });
      return;
    }
    if (action === "sync") {
      void run(async function () {
        await sendTask("请把这本绘本的最新内容重新弹成一张新卡片", "[storycraft:show]", { bookId: S.bookId }, "这是 StoryCraft 卡片发出的内部任务（同步最新）：请只调用一次 show_book 工具，参数 bookId 为 " + S.bookId + "，不要传 cardKind（让服务端按最新进度自动选择阶段），在对话末尾弹出一张新的绘本卡片。不要调用 get_book、save_story、attach_illustrations 等查询或写入工具，不要修改故事或插画，完成后简短回复一句“已弹出最新卡片”。");
        setStatus("已请求助手在下方弹出最新卡片，请稍候…");
      });
      return;
    }
    if (action === "start-story") {
      var v = setupValues();
      if (!v.idea.trim() || !v.character.trim()) { setStatus("请填写故事创意和主角名字", true); return; }
      void run(async function () {
        clearTimeout(setupTimer);
        await saveSetup();
        var visible = "请帮我给「" + v.character + "」写一个 " + v.pages + " 页的绘本故事吧，主题是：" + v.idea + "，给 " + v.ageRange + " 的孩子看，画风用" + v.style + "，" + (v.language === "中文" ? "只写中文" : "中英文双语") + "。";
        var guide = S.writingGuide || ("按 " + v.ageRange + " 年龄段的词汇与理解能力写作");
        await sendTask(visible, "[storycraft:write]", { bookId: S.bookId, pages: v.pages, language: v.language, ageRange: v.ageRange }, "这是 StoryCraft 卡片发出的内部任务，请先加载 skill storycraft-picture-book，按流程写 " + v.pages + " 页绘本故事并调用 save_story 回填。目标读者年龄段为“" + v.ageRange + "”（写作要求：" + guide + "）。语言为“" + v.language + "”：" + (v.language === "中文" ? "textEn 必须为空字符串，不要输出英文。" : "每页必须同时提供中文 text 和英文 textEn，英文难度也要匹配该年龄段。"));
        setStatus("已经告诉助手啦，写好后会给你一张新的故事卡片。");
      });
      return;
    }
    if (action === "illustrate-story") {
      void run(async function () {
        clearTimeout(pageTimer);
        await saveStoryPage();
        var title = S.title || S.character || "这本绘本";
        var missing = S.pages.filter(function (p) { return !p.imageUrl; }).length;
        var visible = missing > 0
          ? "帮我把《" + title + "》的插画生成出来吧（还有 " + missing + " 页没配图）。"
          : "帮我给《" + title + "》生成一套新的插画吧。";
        await sendTask(visible, "[storycraft:illustrate]", { bookId: S.bookId }, "这是 StoryCraft 卡片发出的内部任务，请先加载 skill storycraft-picture-book。先查看当前宿主生图工具的能力并调用 set_image_plan 回填（不支持组图时服务端会自动设为逐页并自动启用角色设定图，不要询问用户、不要展示插画方案卡片）；若有页面范围或组图方式歧义，或宿主生图工具要求确认张数/费用，用 DSH 原生 ask_user_question 一次性合并提问确认；确认后调用 get_illustration_job 生成并 attach_illustrations 回填，最后只调用一次 show_book(bookId) 展示绘本卡片。");
        setStatus("已经交给助手处理插画啦，如果需要确认范围和费用，会直接弹出确认框。");
      });
      return;
    }
    if (action === "story-add-page") {
      void run(async function () {
        clearTimeout(pageTimer);
        await saveStoryPage();
        await callTool("add_page", { bookId: S.bookId, text: "", textEn: "", allowEmpty: true, cardKind: "story" });
        storyIndex = Math.max(0, S.pages.length - 1);
        render();
        var input = $("edit-zh");
        if (input) input.focus();
        setStatus("已添加空白新页，请直接输入正文（会自动保存）");
      });
      return;
    }
    if (action === "story-ask-add-page") {
      void run(async function () {
        clearTimeout(pageTimer);
        await saveStoryPage();
        var visible = "帮我把《" + (S.title || S.character || "这本绘本") + "》再续写一页吧，接着前面的故事往下写。";
        await sendTask(visible, "[storycraft:add-page]", { bookId: S.bookId }, "这是 StoryCraft 卡片发出的内部任务，请先加载 skill storycraft-picture-book，按该绘本设定的年龄段（get_book 返回的 ageRange 与 writingGuide）和语言规则续写 1 页故事（中文模式 textEn 为空字符串；双语模式中英文难度匹配年龄段），调用 add_page(bookId, text, textEn) 追加，然后调用 show_book(bookId, cardKind=\"story\") 恰好一次展示故事卡片。不要生成插画。");
        setStatus("已经告诉助手啦，续写好后会更新故事卡片。");
      });
      return;
    }
    if (action === "story-delete-page") {
      var page = S.pages[storyIndex];
      if (!page) return;
      var delId = page.id;
      void run(async function () {
        clearTimeout(pageTimer);
        await callTool("delete_page", { bookId: S.bookId, sceneId: delId });
        if (storyIndex >= S.pages.length) storyIndex = Math.max(0, S.pages.length - 1);
        setStatus("已删除原第 " + delId + " 页，剩余 " + S.pages.length + " 页");
        render();
      });
      return;
    }
    if (action === "illustrate-page") {
      var sceneId = Number(btn.getAttribute("data-id"));
      void run(async function () {
        if (kind === "story" && S.pages[storyIndex] && S.pages[storyIndex].id === sceneId) {
          clearTimeout(pageTimer);
          await saveStoryPage();
        }
        var visible = "帮我把《" + (S.title || S.character || "这本绘本") + "》第 " + sceneId + " 页的插画" + (S.pages[sceneId - 1] && S.pages[sceneId - 1].imageUrl ? "重新" : "") + "生成一下吧。";
        await sendTask(visible, "[storycraft:illustrate]", { bookId: S.bookId, sceneIds: [sceneId] }, "这是 StoryCraft 卡片发出的内部任务，请先加载 skill storycraft-picture-book。只生成并回填第 " + sceneId + " 页（get_illustration_job 传 sceneIds=[" + sceneId + "]），保留其他页不变；若宿主生图工具要求单张确认费用按其规则处理，完成后调用一次 show_book(bookId, cardKind=\"book\")。");
        setStatus("已经告诉助手啦，生成好后会给你一张新的绘本卡片。");
      });
      return;
    }
    if (action === "export-pdf") {
      void run(async function () {
        setStatus("正在排版 PDF…");
        var st = await callTool("export_book", { bookId: S.bookId, cardKind: "book" });
        if (!st || !st.pdfUrl) throw new Error("PDF 生成成功但未拿到下载地址");
        lastPdfUrl = st.pdfUrl;
        render();
        setStatus("已请求在右侧栏打开 PDF；若右侧打不开，可复制上方链接到外部浏览器打开。");
        await openLink(st.pdfUrl);
      });
      return;
    }
    if (action === "copy-pdf") {
      var inp = $("pdf-link-input");
      if (inp) { inp.focus(); inp.select(); }
      var copied = false;
      try { copied = document.execCommand("copy"); } catch (e) {}
      setStatus(copied ? "PDF 链接已复制，粘贴到外部浏览器打开即可" : "已选中链接，请按 Ctrl/Cmd+C 复制后到外部浏览器打开");
      return;
    }
  });

  document.addEventListener("input", function (event) {
    if (!S) return;
    if (kind === "setup" && event.target.closest("#setup-form")) {
      var v = setupValues();
      S.idea = v.idea; S.character = v.character; S.requestedPages = v.pages; S.style = v.style; S.language = v.language; S.ageRange = v.ageRange;
      scheduleSetupSave();
      return;
    }
    if (kind === "story" && event.target.closest("[data-edit-page]")) {
      readStoryEditor();
      schedulePageSave();
    }
  });
  document.addEventListener("change", function (event) {
    if (!S) return;
    if (kind === "setup" && event.target.closest("#setup-form")) {
      clearTimeout(setupTimer);
      void saveSetup();
    }

  });

  window.addEventListener("message", function (event) {
    if (event.source !== window.parent) return;
    if (parentOrigin && event.origin !== parentOrigin) return;
    var msg = event.data;
    if (!msg || msg.jsonrpc !== "2.0") return;
    if (msg.id && pending[msg.id]) {
      var entry = pending[msg.id];
      delete pending[msg.id];
      clearTimeout(entry.timer);
      if (msg.error) entry.reject(new Error(msg.error.message || "MCP Apps 请求失败"));
      else entry.resolve(msg.result);
      return;
    }
    if (msg.method === "ui/notifications/tool-result") {
      var state = toolResult(msg.params);
      if (state) {
        applyState(state, true);
        if (!synced && hostCaps) {
          synced = true;
          void callTool("get_book", { bookId: S.bookId, cardKind: kind }, { silent: true, assign: true }).then(function () { render(); }).catch(function () {});
        }
      }
    }
    if (msg.method === "ui/notifications/host-context-changed" && msg.params) hostCaps = msg.params;
  });

  request("ui/initialize", {
    protocolVersion: "2026-01-26",
    appInfo: { name: "storycraft", version: "0.3.1" },
    appCapabilities: {}
  }, 20000).then(function (res) {
    hostCaps = res && res.hostCapabilities ? res.hostCapabilities : null;
    notify("ui/notifications/initialized", {});
    scheduleSize();
    if (S && !synced) {
      synced = true;
      void callTool("get_book", { bookId: S.bookId, cardKind: kind }, { silent: true, assign: true }).then(function () { render(); }).catch(function () {});
    }
  }).catch(function (err) {
    $("body").innerHTML = '<p class="muted">MCP Apps 连接失败：' + esc(err && err.message ? err.message : String(err)) + '</p>';
  });
  window.addEventListener("resize", scheduleSize);
})();
</script>
</body>
</html>`
