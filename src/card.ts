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
  .combo { position: relative; }
  .combo input { padding-right: 32px; }
  .combo-toggle { position: absolute; right: 1px; top: 1px; bottom: 1px; width: 30px; border: 0; background: transparent; color: var(--soft); font: inherit; font-size: 14px; cursor: pointer; border-radius: 0 8px 8px 0; }
  .combo-toggle:hover { color: CanvasText; background: var(--bg); }
  .combo-menu { position: absolute; z-index: 30; top: calc(100% + 4px); left: 0; right: 0; background: var(--card); border: 1px solid var(--line); border-radius: 9px; box-shadow: 0 6px 20px rgba(0,0,0,.12); padding: 4px; }
  .combo-menu button { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: CanvasText; font: inherit; font-size: 13.5px; padding: 6px 9px; border-radius: 6px; cursor: pointer; }
  .combo-menu button:hover, .combo-menu button.on { background: var(--accent-soft); color: var(--accent); }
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
  .story-preview { margin: 6px 0 10px; border-radius: 12px; overflow: hidden; background: #f3f4f6; border: 1px solid var(--line); display: flex; align-items: center; justify-content: center; min-height: 120px; max-height: 280px; }
  .story-preview img { display: block; width: 100%; max-height: 280px; object-fit: contain; }
  .story-preview .empty { color: #9ca3af; font-size: 12px; padding: 16px; }
  .ref-box { display: flex; gap: 8px; align-items: flex-start; padding: 8px 10px; border: 1px dashed var(--line); border-radius: 10px; margin-bottom: 10px; font-size: 12px; color: var(--soft); }
  .ref-box b { color: CanvasText; }

  /* book */
  .book-top { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
  .book-top select { border: 1px solid var(--line); background: var(--card); color: CanvasText; border-radius: 8px; padding: 6px 8px; font: inherit; font-size: 12.5px; }
  .spread { display: grid; grid-template-columns: 1.05fr .95fr; gap: 16px; align-items: stretch; }
  .book-page { border-radius: 16px; overflow: hidden; background: #f3f4f6; border: 1px solid var(--line); display: flex; align-items: center; justify-content: center; min-height: 340px; max-height: 430px; }
  .book-page img { display: block; width: 100%; height: 100%; max-height: 430px; object-fit: contain; }
  .book-page .empty { color: #9ca3af; font-size: 13px; padding: 40px 20px; text-align: center; }
  img[data-img-uri]:not([src]) { opacity: 0; }
  .book-text { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 16px; padding: 16px; background: var(--card); }
  .book-text .kicker { font-size: 11.5px; letter-spacing: .08em; color: var(--soft); text-transform: uppercase; margin-bottom: 4px; }
  .book-text h3 { margin: 0 0 10px; font-size: 18px; line-height: 1.35; }
  .book-text .zh { font-size: 16px; line-height: 1.9; margin: 0 0 12px; }
  .book-text .en { font-size: 13px; line-height: 1.75; color: var(--soft); margin: 0 0 12px; font-style: italic; }
  .book-text .controls { margin-top: auto; }
  .filmstrip { display: flex; gap: 8px; overflow-x: auto; padding: 10px 2px 2px; }
  .filmstrip button { flex: none; width: 58px; border: 2px solid transparent; border-radius: 10px; padding: 2px; background: var(--bg); cursor: pointer; font: inherit; color: var(--soft); }
  .filmstrip button.on { border-color: var(--accent); color: CanvasText; }
  .filmstrip .thumb { position: relative; width: 50px; height: 66px; border-radius: 7px; overflow: hidden; background: #e5e7eb; display: flex; align-items: center; justify-content: center; font-size: 12px; color: #9ca3af; margin-bottom: 2px; }
  .filmstrip .thumb img { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
  .filmstrip .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .filmstrip .num { font-size: 11px; font-weight: 600; }

  .page-list-tools { display: flex; flex-direction: column; gap: 5px; margin-top: 4px; }

  /* history */
  .history-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
  .history-toolbar input { flex: 1; min-width: 160px; max-width: 280px; width: auto; }
  .history-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; }
  .history-card { border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: var(--card); display: flex; flex-direction: column; }
  .history-cover { position: relative; height: 138px; background: var(--bg); display: flex; align-items: center; justify-content: center; color: var(--soft); font-size: 28px; overflow: hidden; }
  .history-cover img { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 20%; display: block; }
  .history-body { padding: 10px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
  .history-title { font-weight: 700; font-size: 13.5px; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 36px; }
  .history-meta { font-size: 11.5px; color: var(--soft); }
  .history-tag { display: inline-block; font-size: 11px; font-weight: 600; color: var(--accent); background: var(--accent-soft); padding: 2px 7px; border-radius: 999px; width: fit-content; }
  .history-actions { display: flex; gap: 6px; margin-top: auto; padding-top: 4px; flex-wrap: wrap; }
  .history-pager { display: flex; align-items: center; justify-content: center; gap: 12px; margin-top: 14px; }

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
    <div class="row" style="flex:none;gap:8px"><button type="button" class="btn small" id="top-history-btn" data-action="open-history" style="display:none">历史绘本</button><span class="stage-pill" id="stage-pill"></span></div>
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
  var busy = false;
  var reqNo = 0;
  var pending = {};
  var hostCaps = null;
  var parentOrigin = "";
  var synced = false;
  var setupTimer = 0;
  var pageTimer = 0;
  var HISTORY_PAGE_SIZE = 12;
  var historyQuery = "";
  var historyTimer = 0;
  var historySeq = 0;
  var imageCache = new Map();
  var imagePending = new Map();
  var imageQueue = [];
  var imageQueued = {};
  var imageInFlight = 0;
  var previewCacheOrder = [];
  var smallCacheOrder = [];
  var imageIo = null;
  var prefetchTimer = 0;
  var returnTo = null;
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
    return k === "setup" ? "① 创作设定" : k === "story" ? "② 故事编辑" : k === "book" ? "绘本预览" : k === "history" ? "历史绘本" : "";
  }
  function applyState(next, renderIt, forceKind) {
    if (!next || next.view !== "storycraft") return;
    if (forceKind) kind = forceKind;
    else if (!kind) kind = next.cardKind || (next.pages.length === 0 ? "setup" : next.pages.every(function (p) { return p.imageUrl; }) ? "book" : "story");
    if (kind === "history" && next.cardKind !== "history") return;
    if (kind !== "history" && next.cardKind === "history") return;
    S = next;
    S.cardKind = kind;
    if (kind !== "history") {
      if (storyIndex >= S.pages.length) storyIndex = Math.max(0, S.pages.length - 1);
      if (readerIndex >= S.pages.length) readerIndex = Math.max(0, S.pages.length - 1);
    }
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
    if (!opts.silent && sc && sc.view === "storycraft") applyState(sc, true, opts.forceKind);
    if (opts.assign && sc && sc.view === "storycraft") applyState(sc, false, opts.forceKind);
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
  async function run(fn) {
    if (busy) return;
    busy = true;
    render();
    try { await fn(); } catch (e) { setStatus(e && e.message ? e.message : String(e), true); }
    busy = false;
    render();
  }

  function touchCacheKey(arr, key) {
    var i = arr.indexOf(key);
    if (i >= 0) arr.splice(i, 1);
    arr.push(key);
  }
  function cacheDataUrl(uri, dataUrl) {
    imageCache.set(uri, dataUrl);
    if (uri.indexOf("/preview/") > 0) {
      touchCacheKey(previewCacheOrder, uri);
      while (previewCacheOrder.length > 12) { var old = previewCacheOrder.shift(); if (old !== uri) imageCache.delete(old); }
    } else {
      touchCacheKey(smallCacheOrder, uri);
      while (smallCacheOrder.length > 80) { var oldSmall = smallCacheOrder.shift(); imageCache.delete(oldSmall); }
    }
  }
  function loadImageData(uri, fallbackUrl) {
    if (imageCache.has(uri)) return Promise.resolve(imageCache.get(uri));
    if (imagePending.has(uri)) return imagePending.get(uri);
    var task = request("resources/read", { uri: uri }, 90000).then(function (res) {
      var c = res && res.contents && res.contents[0];
      if (!c || typeof c.blob !== "string" || !c.blob) throw new Error("图片资源为空");
      var dataUrl = "data:" + (c.mimeType || "image/webp") + ";base64," + c.blob;
      cacheDataUrl(uri, dataUrl);
      return dataUrl;
    }).catch(function (err) {
      if (fallbackUrl) { imageCache.set(uri, fallbackUrl); return fallbackUrl; }
      throw err;
    }).finally(function () { imagePending.delete(uri); });
    imagePending.set(uri, task);
    return task;
  }
  function paintCachedUri(uri) {
    if (!imageCache.has(uri)) return;
    var nodes = document.querySelectorAll("img[data-img-uri]");
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.getAttribute("data-img-uri") !== uri || !n.isConnected) continue;
      var ph = n.parentElement ? n.parentElement.querySelector(".img-loading") : null;
      if (ph) ph.remove();
      n.src = imageCache.get(uri);
    }
  }
  function markImageFailed(uri) {
    var nodes = document.querySelectorAll("img[data-img-uri]");
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.getAttribute("data-img-uri") !== uri) continue;
      n.removeAttribute("data-img-uri");
      var ph = n.parentElement ? n.parentElement.querySelector(".img-loading") : null;
      if (ph) ph.textContent = "图片加载失败，可点同步最新重试";
    }
  }
  function enqueueImage(uri, fallbackUrl, front) {
    if (!uri || imageCache.has(uri) || imageQueued[uri]) return;
    var item = { uri: uri, fallback: fallbackUrl || "" };
    imageQueued[uri] = true;
    if (front) imageQueue.unshift(item); else imageQueue.push(item);
    pumpImageQueue();
  }
  function startImageTask(item) {
    imageInFlight++;
    loadImageData(item.uri, item.fallback).then(function () {
      paintCachedUri(item.uri);
    }).catch(function () {
      markImageFailed(item.uri);
    }).finally(function () {
      delete imageQueued[item.uri];
      imageInFlight--;
      pumpImageQueue();
    });
  }
  function pumpImageQueue() {
    while (imageInFlight < 4 && imageQueue.length) startImageTask(imageQueue.shift());
  }
  function imgTag(resourceUri, fallbackUrl, attrs) {
    var a = attrs || "";
    if (resourceUri && imageCache.has(resourceUri)) return "<img src=\"" + imageCache.get(resourceUri) + "\" " + a + ">";
    if (resourceUri) return "<img data-img-uri=\"" + esc(resourceUri) + "\" data-fallback-src=\"" + esc(fallbackUrl || "") + "\" " + a + ">";
    return fallbackUrl ? "<img src=\"" + esc(fallbackUrl) + "\" " + a + ">" : "";
  }
  function afterRenderImages() {
    if (imageIo) { imageIo.disconnect(); imageIo = null; }
    clearTimeout(prefetchTimer);
    var prioNodes = document.querySelectorAll('img[data-img-uri][data-img-prio="1"]');
    for (var i = 0; i < prioNodes.length; i++) enqueueImage(prioNodes[i].getAttribute("data-img-uri"), prioNodes[i].getAttribute("data-fallback-src"), true);
    var lazyNodes = document.querySelectorAll("img[data-img-uri]:not([data-img-prio])");
    if ("IntersectionObserver" in window) {
      imageIo = new IntersectionObserver(function (entries) {
        for (var k = 0; k < entries.length; k++) {
          if (!entries[k].isIntersecting) continue;
          var el = entries[k].target;
          if (imageIo) imageIo.unobserve(el);
          enqueueImage(el.getAttribute("data-img-uri"), el.getAttribute("data-fallback-src"), false);
        }
      }, { root: null, rootMargin: "150px 240px" });
      for (var j = 0; j < lazyNodes.length; j++) imageIo.observe(lazyNodes[j]);
    } else {
      for (var m = 0; m < Math.min(lazyNodes.length, 12); m++) enqueueImage(lazyNodes[m].getAttribute("data-img-uri"), lazyNodes[m].getAttribute("data-fallback-src"), false);
    }
    if ((kind === "book" || kind === "story") && S && S.pages.length) {
      prefetchTimer = setTimeout(function () {
        if (!S || (kind !== "book" && kind !== "story")) return;
        var idx = kind === "book" ? readerIndex : storyIndex;
        var neighbors = [idx + 1, idx - 1];
        for (var n = 0; n < neighbors.length; n++) {
          var p = S.pages[neighbors[n]];
          if (p && p.imageResourceUri) enqueueImage(p.imageResourceUri, p.imageUrl || "", false);
        }
      }, 400);
    }
  }

  function renderHeader() {
    $("title-badge").textContent = kind === "history" ? "我的绘本作品库" : (S ? (S.title || S.character || S.bookId) : "");
    $("stage-pill").textContent = stageLabel(kind);
    var hb = $("top-history-btn");
    if (hb) {
      hb.style.display = S && kind !== "history" ? "" : "none";
      hb.disabled = busy;
    }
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
    html += '<div class="field"><label for="f-age">适合年龄段（可点选也可直接输入）</label><div class="combo"><input id="f-age" autocomplete="off" value="' + esc(S.ageRange || "3-5岁") + '" placeholder="例如：3-5岁"><button type="button" class="combo-toggle" data-action="age-toggle" aria-label="展开年龄段选项" aria-expanded="false">▾</button><div class="combo-menu" id="age-menu" hidden>' + ["0-2岁", "3-5岁", "5-7岁", "7-10岁"].map(function (a) { return '<button type="button" data-action="age-pick" data-value="' + a + '" class="' + (a === S.ageRange ? "on" : "") + '">' + a + "</button>"; }).join("") + "</div></div></div>";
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
    if (page.imageUrl) html += '<div class="story-preview">' + imgTag(page.imageResourceUri, page.imageUrl, 'data-img-prio="1" alt="第 ' + page.id + ' 页插画预览"') + (page.imageResourceUri && imageCache.has(page.imageResourceUri) ? "" : '<div class="empty img-loading">插画加载中…</div>') + "</div>";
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
    var prevEng = ($("video-engine") && $("video-engine").value) || "edge";
    var engOpts = [["edge", "配音：晓晓"], ["say", "配音：系统 say"], ["cosyvoice", "配音：CosyVoice3 克隆"]].map(function (o) {
      return '<option value="' + o[0] + '"' + (prevEng === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
    }).join("");
    var html = "";
    html += '<div class="book-top"><button class="btn primary" data-action="export-pdf"' + (busy ? " disabled" : "") + '>导出 PDF</button><button class="btn" data-action="export-video"' + (busy ? " disabled" : "") + '>导出视频</button><select id="video-engine" title="选择视频配音引擎"' + (busy ? " disabled" : "") + ">" + engOpts + "</select>" + '<button class="btn small" data-action="edit-story-from-book"' + (busy ? " disabled" : "") + '>编辑故事文字</button><span class="spacer"></span><span class="muted">' + S.pages.length + " 页 · " + esc(S.style) + '</span><button class="btn small" data-action="sync"' + (busy ? " disabled" : "") + '>同步最新</button></div>';
    html += '<div class="spread">';
    html += '<div><div class="book-page">' + (page.imageUrl ? imgTag(page.imageResourceUri, page.imageUrl, 'data-img-prio="1" alt="第 ' + page.id + ' 页插画"') + (page.imageResourceUri && imageCache.has(page.imageResourceUri) ? "" : '<div class="empty img-loading">插画加载中…</div>') : '<div class="empty">这一页还没有插画<br>可以点右侧“生成此页”</div>') + "</div></div>";
    html += '<div class="book-text"><div class="kicker">' + esc(S.ageRange || "3-5岁") + " · 第 " + (readerIndex + 1) + " / " + S.pages.length + ' 页</div>';
    html += "<h3>" + esc(S.title || S.character || "我的绘本") + "</h3>";
    html += '<p class="zh">' + esc(page.text) + "</p>";
    if (S.language === "双语" && page.textEn) html += '<p class="en">' + esc(page.textEn) + "</p>";
    html += '<div class="controls"><div class="row"><button class="btn" data-action="prev-book"' + (readerIndex === 0 ? " disabled" : "") + '>上一页</button><button class="btn" data-action="next-book"' + (readerIndex >= S.pages.length - 1 ? " disabled" : "") + '>下一页</button><span class="spacer"></span><button class="btn warm" data-action="illustrate-page" data-id="' + page.id + '"' + (busy ? " disabled" : "") + '>' + (page.imageUrl ? "重新生成此页" : "生成此页") + "</button></div></div>";
    html += "</div></div>";
    html += '<div class="filmstrip">' + S.pages.map(function (p, i) {
      return '<button data-action="goto-book" data-idx="' + i + '" class="' + (i === readerIndex ? "on" : "") + '"><div class="thumb">' + (p.imageUrl ? (i + 1) + imgTag(p.thumbResourceUri, p.imageUrl, 'alt=""') : (i + 1)) + '</div><div class="num">' + (i + 1) + "</div></button>";
    }).join("") + "</div>";
    return html;
  }

  function historyStatusLabel(b) {
    if (b.totalPages === 0) return "设定中";
    return b.illustratedPages >= b.totalPages ? "已成书" : "故事编辑中";
  }
  function formatHistoryTime(value) {
    var d = new Date(value);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  }
  function renderHistory() {
    var books = S.books || [];
    var total = S.total || 0;
    var page = S.page || 1;
    var totalPages = S.totalPages || 1;
    var html = "";
    html += '<div class="history-toolbar">';
    if (returnTo) html += '<button class="btn small" data-action="history-back"' + (busy ? " disabled" : "") + '>← 返回原绘本</button>';
    html += '<input id="history-q" type="search" autocomplete="off" placeholder="搜索标题、创意或主角…" value="' + esc(historyQuery) + '">';
    html += '<span class="muted">共 ' + total + ' 本</span><span class="spacer"></span><button class="btn small" data-action="history-refresh"' + (busy ? " disabled" : "") + '>刷新</button>';
    html += "</div>";
    if (!books.length) {
      html += '<p class="muted" style="padding:28px 0;text-align:center">' + (historyQuery ? '没有匹配「' + esc(historyQuery) + '」的绘本。 <button type="button" class="btn small" data-action="history-clear-query">清空搜索</button>' : '还没有历史绘本，新建一本开始创作吧。') + "</p>";
    } else {
      html += '<div class="history-grid">';
      books.forEach(function (b) {
        var name = b.title || b.idea || b.character || "未命名绘本";
        var openLabel = b.totalPages === 0 ? "继续设定" : (b.illustratedPages >= b.totalPages ? "打开绘本" : "继续创作");
        html += '<div class="history-card">';
        html += '<div class="history-cover">' + (b.coverResourceUri || b.coverUrl ? imgTag(b.coverResourceUri, b.coverUrl, 'alt="封面"') + (b.coverResourceUri && imageCache.has(b.coverResourceUri) ? "" : '<span class="img-loading" style="font-size:12px">加载中…</span>') : "📖") + "</div>";
        html += '<div class="history-body">';
        html += '<div class="history-title" title="' + esc(name) + '">' + esc(name) + "</div>";
        html += '<div><span class="history-tag">' + historyStatusLabel(b) + "</span></div>";
        html += '<div class="history-meta">' + esc(b.ageRange || "3-5岁") + " · " + esc(b.style || "卡通") + " · 图 " + b.illustratedPages + "/" + b.totalPages + "</div>";
        html += '<div class="history-meta">更新于 ' + esc(formatHistoryTime(b.updatedAt) || "未知时间") + "</div>";
        html += '<div class="history-actions"><button class="btn small primary" data-action="history-open" data-id="' + esc(b.id) + '"' + (busy ? " disabled" : "") + ">" + openLabel + "</button>";
        if (b.totalPages > 0) html += '<button class="btn small" data-action="history-pdf" data-id="' + esc(b.id) + '"' + (busy ? " disabled" : "") + ">导出 PDF</button>";
        html += "</div></div></div>";
      });
      html += "</div>";
    }
    if (totalPages > 1 || page > 1) {
      html += '<div class="history-pager"><button class="btn small" data-action="history-prev"' + (page <= 1 || busy ? " disabled" : "") + '>上一页</button><span class="muted">第 ' + page + " / " + totalPages + ' 页</span><button class="btn small" data-action="history-next"' + (page >= totalPages || busy ? " disabled" : "") + ">下一页</button></div>";
    }
    return html;
  }

  function render() {
    var active = document.activeElement;
    var keepSearch = active && active.id === "history-q" ? active.selectionStart : null;
    if (!S) {
      $("body").innerHTML = '<p class="muted">正在加载 StoryCraft…</p>';
      return;
    }
    renderHeader();
    var html = "";
    if (S.notice && kind !== "history") html += '<div class="notice">' + esc(S.notice) + "</div>";
    if (kind === "setup") html += renderSetup();
    else if (kind === "story") html += renderStory();
    else if (kind === "history") html += renderHistory();
    else html += renderBook();
    if (kind === "setup" || kind === "story") html += '<p class="muted" style="margin-top:10px">AI 生成的文字和插画请家长审核后再给孩子阅读。</p>';
    $("body").innerHTML = html;
    var strip = document.querySelector(".filmstrip");
    var stripLeft = strip ? strip.scrollLeft : null;
    $("body").innerHTML = html;
    if (stripLeft !== null) {
      var nextStrip = document.querySelector(".filmstrip");
      if (nextStrip) nextStrip.scrollLeft = stripLeft;
    }
    if (keepSearch !== null) {
      var q = $("history-q");
      if (q) { q.focus(); try { q.setSelectionRange(keepSearch, keepSearch); } catch (e) {} }
    }
    afterRenderImages();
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

  async function flushCurrentEdits() {
    if (!S) return;
    if (kind === "setup" && setupTimer) {
      clearTimeout(setupTimer); setupTimer = 0;
      await saveSetup();
    } else if (kind === "story") {
      if (pageTimer) { clearTimeout(pageTimer); pageTimer = 0; }
      await saveStoryPage();
    }
  }
  async function loadHistoryPage(targetPage, targetQuery) {
    var seq = ++historySeq;
    var res = await callTool("list_books", { page: targetPage, pageSize: HISTORY_PAGE_SIZE, query: targetQuery || "" }, { silent: true });
    if (seq !== historySeq) return;
    historyQuery = targetQuery || "";
    applyState(res, false, "history");
    render();
  }
  async function openBookById(bookId, targetKind, restorePos) {
    clearTimeout(setupTimer); setupTimer = 0;
    clearTimeout(pageTimer); pageTimer = 0;
    clearTimeout(historyTimer); historyTimer = 0;
    var args = { bookId: bookId };
    if (targetKind) args.cardKind = targetKind;
    var res = await callTool("get_book", args, { silent: true });
    var nextKind = targetKind || res.cardKind || "story";
    storyIndex = restorePos ? restorePos.storyIndex || 0 : 0;
    readerIndex = restorePos ? restorePos.readerIndex || 0 : 0;
    applyState(res, false, nextKind);
    render();
  }

  document.addEventListener("click", function (event) {
    var openMenu = $("age-menu");
    if (openMenu && !openMenu.hidden && !event.target.closest(".combo")) openMenu.hidden = true;
    var btn = event.target.closest("[data-action]");
    if (!btn || btn.disabled) return;
    var action = btn.getAttribute("data-action");
    if (action === "age-toggle") {
      var m = $("age-menu");
      if (m) {
        m.hidden = !m.hidden;
        btn.setAttribute("aria-expanded", m.hidden ? "false" : "true");
        var cur = ($("f-age") || {}).value || "";
        var opts = m.querySelectorAll("button");
        for (var j = 0; j < opts.length; j++) opts[j].className = opts[j].getAttribute("data-value") === cur ? "on" : "";
      }
      return;
    }
    if (action === "age-pick") {
      var picked = btn.getAttribute("data-value") || "";
      var ageInput = $("f-age");
      if (ageInput) ageInput.value = picked;
      S.ageRange = picked;
      if (openMenu) openMenu.hidden = true;
      var items = document.querySelectorAll("#age-menu button");
      for (var i = 0; i < items.length; i++) items[i].className = items[i].getAttribute("data-value") === picked ? "on" : "";
      clearTimeout(setupTimer);
      void saveSetup();
      return;
    }
    if (action === "open-history") {
      if (!S || !S.bookId) return;
      void run(async function () {
        await flushCurrentEdits();
        returnTo = { bookId: S.bookId, cardKind: kind, storyIndex: storyIndex, readerIndex: readerIndex };
        await loadHistoryPage(1, "");
        setStatus("已打开历史绘本列表");
      });
      return;
    }
    if (action === "history-back") {
      if (!returnTo) return;
      var rt = returnTo;
      void run(async function () {
        await openBookById(rt.bookId, rt.cardKind, rt);
        returnTo = null;
        setStatus("");
      });
      return;
    }
    if (action === "history-refresh") {
      void run(async function () { await loadHistoryPage(S.page || 1, historyQuery); setStatus("历史列表已刷新"); });
      return;
    }
    if (action === "history-prev" || action === "history-next") {
      var nextPage = (S.page || 1) + (action === "history-next" ? 1 : -1);
      void run(async function () { await loadHistoryPage(nextPage, historyQuery); setStatus(""); });
      return;
    }
    if (action === "history-clear-query") {
      void run(async function () { await loadHistoryPage(1, ""); setStatus(""); });
      return;
    }
    if (action === "history-open") {
      var openId = btn.getAttribute("data-id") || "";
      if (!openId) return;
      void run(async function () { await openBookById(openId); setStatus(""); });
      return;
    }
    if (action === "history-pdf") {
      var pdfId = btn.getAttribute("data-id") || "";
      if (!pdfId) return;
      void run(async function () {
        await sendTask("帮我导出这本绘本的 PDF。", "[storycraft:export-pdf]", { bookId: pdfId }, "这是 StoryCraft 卡片发出的内部任务：请只调用一次 export_book 工具（参数 bookId 为 " + pdfId + "）导出 PDF，不要调用 show_book 弹新卡片。导出成功后，把返回文本里的 [打开 PDF](...) 本地文件链接原样发给用户（不要放进代码块，不要改成 http://127.0.0.1 链接），并简短提示用户点击链接即可在右侧栏或文件预览中打开。");
        setStatus("已提交导出任务，PDF 生成后会在这条消息下方给出 [打开 PDF] 链接。");
      });
      return;
    }
    if (action === "edit-story-from-book") {
      var editId = S && S.bookId;
      if (!editId) return;
      var pos = { storyIndex: readerIndex, readerIndex: readerIndex };
      void run(async function () { await openBookById(editId, "story", pos); setStatus("已切换到故事编辑，输入会自动保存"); });
      return;
    }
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
      if (!S || !S.bookId) return;
      var exportId = S.bookId;
      var exportTitle = S.title || S.character || "这本绘本";
      void run(async function () {
        await sendTask("帮我导出《" + exportTitle + "》的 PDF。", "[storycraft:export-pdf]", { bookId: exportId }, "这是 StoryCraft 卡片发出的内部任务：请只调用一次 export_book 工具（参数 bookId 为 " + exportId + "）导出 PDF，不要调用 show_book 弹新卡片。导出成功后，把返回文本里的 [打开 PDF](...) 本地文件链接原样发给用户（不要放进代码块，不要改成 http://127.0.0.1 链接），并简短提示用户点击链接即可在右侧栏或文件预览中打开。");
        setStatus("已提交导出任务，PDF 生成后会在这条消息下方给出 [打开 PDF] 链接。");
      });
      return;
    }
    if (action === "export-video") {
      if (!S || !S.bookId) return;
      var vId = S.bookId;
      var vTitle = S.title || S.character || "这本绘本";
      var vEngine = ($("video-engine") && $("video-engine").value) || "edge";
      var common = "导出成功后，把返回文本里的 [打开视频](...) 本地文件链接原样发给用户（不要放进代码块，不要改成 http://127.0.0.1 链接），并简短说明时长和配音引擎、请用户试听读音。不要调用 show_book 弹新卡片，不要运行 open 命令弹外部浏览器。";
      var instr;
      if (vEngine === "cosyvoice") {
        instr = "这是 StoryCraft 卡片发出的内部任务，请先加载 skill storycraft-picture-book。用户选择了 CosyVoice3 克隆配音但尚未提供参考语音：请先用原生提问工具（ask_user_question，无此工具则对话提问）询问用户是否需要克隆声音；若确认克隆，请用户提供一段语音文件的本地路径（手机语音备忘录 .m4a 或 .wav/.mp3 均可，5–20 秒安静环境干净人声），并给出可直接照读的示范句“晚上好，宝贝。今晚，我们要讲一个关于月亮和小兔子的故事，你准备好了吗？”，说明这段录音的原话将作为参考文本。若用户改用免费配音（edge）则直接用 engine=edge 调用。用户提供语音文件后，若本机存在 ~/.agents/skills/cosyvoice3/scripts/run_generate.py 可先执行 --prepare-ref 转成 24k WAV 并识别逐字文本，再请用户核对逐字原话（同音字按原话改正）；得到确认的参考音频路径和逐字文本后，只调用一次 export_video（参数 bookId 为 " + vId + "，engine 为 \"cosyvoice\"，refAudio 为参考音频路径，refText 为确认的逐字原话）。用户取消则不导出。" + common;
      } else {
        instr = "这是 StoryCraft 卡片发出的内部任务：请只调用一次 export_video 工具（参数 bookId 为 " + vId + "，engine 为 \"" + (vEngine === "say" ? "say" : "edge") + "\"）导出有声绘本视频。若提示缺插画，请告知用户哪些页缺插画并请先补齐。" + common;
      }
      void run(async function () {
        await sendTask(vEngine === "cosyvoice" ? "帮我用克隆声音导出《" + vTitle + "》的视频。" : "帮我导出《" + vTitle + "》的视频。", "[storycraft:export-video]", { bookId: vId, engine: vEngine }, instr);
        setStatus(vEngine === "cosyvoice" ? "已提交给助手，助手会先向你确认克隆用的语音文件。" : "已提交视频导出任务，完成后会在下方给出 [打开视频] 链接。");
      });
      return;
    }
  });

  document.addEventListener("input", function (event) {
    if (!S) return;
    if (kind === "history" && event.target.id === "history-q") {
      var queryValue = event.target.value;
      clearTimeout(historyTimer);
      historySeq++;
      historyTimer = setTimeout(function () {
        loadHistoryPage(1, queryValue).then(function () { setStatus(""); }).catch(function (e) { setStatus(e && e.message ? e.message : String(e), true); });
      }, 350);
      return;
    }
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
        if (!synced && hostCaps && kind !== "history") {
          synced = true;
          void callTool("get_book", { bookId: S.bookId, cardKind: kind }, { silent: true, assign: true }).then(function () { render(); }).catch(function () {});
        }
      }
    }
  });

  request("ui/initialize", {
    protocolVersion: "2026-01-26",
    appInfo: { name: "storycraft", version: "0.3.1" },
    appCapabilities: {}
  }, 20000).then(function (res) {
    hostCaps = res && res.hostCapabilities ? res.hostCapabilities : null;
    notify("ui/notifications/initialized", {});
    scheduleSize();
    if (S && !synced && kind !== "history") {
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
