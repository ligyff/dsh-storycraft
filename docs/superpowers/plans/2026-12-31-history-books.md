# StoryCraft 历史绘本 Implementation Plan

> **For agentic workers:** 按 Task 1–4 顺序在本会话直接实施。项目 AGENTS.md 规则优先：不写测试类/测试文件、不自动 git commit，验证用 `pnpm run typecheck`、`pnpm run build` 与临时 `STORYCRAFT_HOME` 一次性断言脚本。

**Goal:** 提供带封面缩略图、服务端分页与搜索的历史绘本卡片，支持卡片内秒开、返回原绘本与 PDF 导出。

**Architecture:** `store.ts` 直接扫描 `BOOKS_ROOT` 生成按 `updatedAt` 倒序的绘本摘要并做过滤分页；`server.ts` 提供无 UI meta 的 `list_books` 工具并给 `open_storycraft` 加 `view: 'history'`；`card.ts` 新增 `history` 视图并用带 `forceKind` 的显式本地导航切换阶段，保持被动 tool-result 不顶掉当前视图。

**Tech Stack:** TypeScript、Node.js fs/path、MCP SDK、原生 ES5 兼容浏览器脚本（内嵌于 `src/card.ts`）。

**Spec:** `docs/superpowers/specs/2026-12-31-history-books-design.md`

## Global Constraints

- 不写测试文件；不自动 git commit；保留当前所有未提交改动（含 `card.ts` 中 10:49 新增的年龄段自定义下拉框）。
- `list_books` 不带 `_meta.ui`；默认 `page=1`、`pageSize=12`（范围 1–50），越界页码收敛到 `1..totalPages`（无结果时为 1）。
- `open_storycraft({ view: 'history' })` 绝不创建新绘本目录。
- 卡片在 `setup`/`story` 切走时先清理定时器并落盘当前输入；历史搜索输入重绘后恢复焦点与光标。

## Task 1: types 与 store 分页读取

- Files: Modify `src/types.ts`, `src/store.ts`
- Produces: `CardKind` 含 `'history'`；`BookSummary`（含可选 `coverFile`/`coverUrl`）、`BookListResult`（`books, total, page, pageSize, totalPages`）；`CardState` 增加可选 `books/total/page/pageSize/totalPages/query`；`listBooks(input?: { query?: string; page?: number; pageSize?: number }): BookListResult`。
- Check: `./node_modules/.bin/tsc --noEmit -p tsconfig.json`（本机 pnpm run 会触发非 TTY 的 install/purge 检查，故直接调本地 tsc）。

## Task 2: server 工具与历史状态

- Files: Modify `src/server.ts`
- Produces: `list_books` 工具（返回带分页的 CardState structuredContent + 带全局序号的文本清单）；`open_storycraft` 支持 `view: 'history'`。
- Check: `./node_modules/.bin/tsc --noEmit -p tsconfig.json`（本机 pnpm run 会触发非 TTY 的 install/purge 检查，故直接调本地 tsc）。

## Task 3: card.ts 历史视图

- Files: Modify `src/card.ts`（基于 566 行最新版本）
- Implements: 顶部「历史绘本」按钮；历史工具栏（返回原绘本、搜索框、总数）、封面网格、卡片进度与修改时间、打开/PDF 按钮、底部上一页/下一页分页条；成书预览加「编辑故事文字」；`render()` 保留 `#history-q` 焦点与光标；历史初始化不调用 `get_book`。
- Check: `./node_modules/.bin/tsc --noEmit -p tsconfig.json` 与 `node scripts/build.mjs`；另用 jsdom 模拟宿主消息流做交互断言（已在临时脚本中执行通过）。

## Task 4: 文档与端到端临时目录验证

- Files: Modify `skills/storycraft-picture-book/SKILL.md`、`README.md`（只追加相关小节）
- Verify: 在 `mktemp -d` 作为 `STORYCRAFT_HOME` 生成 27 本绘本（含空草稿、不同标题/更新时间与损坏 JSON 目录），用一次性 Node 脚本通过 MCP stdio 或编译模块验证分页、过滤、越界收敛与 `open_storycraft(view='history')` 不新增目录；清理临时目录。