# StoryCraft 历史绘本功能简短设计

日期：2026-12-31

## 目标与非目标

- 目标：让用户找回以前在 `~/.dsh/storycraft/books/` 下做过的绘本，查看封面与进度、继续设定/改文字/看预览、直接导出 PDF；同时支持对话唤起和卡片内一键切换。
- 范围：DSH 卡片宿主（`dsh-mcp-cards`）与 Codex 等支持 MCP Apps 的卡片宿主共用同一套工具与卡片；纯文本宿主（Codex CLI 等）通过 `list_books` 在对话中列清单并按编号打开、翻页。
- 非目标（本期不做）：版本回滚/历史快照、删除绘本、跨会话全局 DSH 侧边栏面板、新的索引数据库。
- 约束：不覆盖现有未提交改动；不新增测试类/测试文件；不自动 git commit。

## 方案取舍（已与用户确认）

- 方案一（已选）：历史绘本卡片。有封面缩略图、阶段与配图进度、最近修改时间，支持搜索过滤和 PDF 导出；另有顶部入口随时进入历史。
- 方案二（未选）：只做对话内 `list_books` 清单。实现最轻，但无封面浏览体验。
- 方案三（未选）：DSH 常驻侧边栏面板。入口固定但无法被 Codex 复用，前端与状态同步成本高。
- 打开方式（已选）：在当前卡片内直接切换视图，不经过模型、不在聊天里刷出新卡；顶部提供「← 返回历史/原绘本」。

## 数据与列表读取

- 不新建索引文件，直接扫描 `BOOKS_ROOT` 下符合 `bk_[a-z0-9]{6,16}` 的子目录并读取各自 `book.json`；单个文件损坏时跳过该本，不让整份列表失败。
- 读取不触发 `saveBook`，因此仅查看历史不会刷新 `updatedAt`；按 `updatedAt`（缺失时回退 `createdAt`）倒序排列。
- 摘要字段（`BookSummary`）：`id`、`title`（空时前端回退显示 `idea`/`character`）、`idea`、`character`、`style`、`language`、`ageRange`、`stage`、`totalPages`、`illustratedPages`、`coverFile`（原始文件名，优先第一张有插画的页面图，其次 `characterRef`）与 `createdAt`、`updatedAt`。服务端统一把 `coverFile` 拼成现有带 token 的 `/i/<TOKEN>/<bookId>/<file>` URL（`coverUrl`）。

## 工具与后端改动（`src/server.ts`）

- 新增 `list_books` 工具（**不带** `_meta.ui`，因此模型调用它不会在聊天里弹卡）：参数 `query?: string`、`page?: number`（1 起始，默认 1）、`pageSize?: number`（默认 12，夹在 1–50 之间）。服务端先按 `updatedAt` 倒序、再按 `query`（匹配标题/创意/主角，忽略大小写）过滤、最后切片分页；`page` 超出总页数时收敛到最后一页（无结果时 `page=1`、`books=[]`）。返回 `structuredContent: { books: BookSummary[], total, page, pageSize, totalPages }`；`content.text` 输出当前页带全局序号的文本清单（含 `bookId`、标题、阶段、配图进度、更新时间）及“共 N 本，第 x/y 页”，方便纯文本宿主直接展示并支持对话翻页。
- 扩展 `open_storycraft`：新增可选参数 `view: "history"`。传入时返回 `cardKind: 'history'` 的卡片状态并附带第 1 页分页结果（`books` 及 `total`/`page`/`pageSize`/`totalPages`，默认每页 12 本），**不创建新绘本目录**；不传时保持现有新建/打开逻辑不变。
- `CardKind` 增加 `'history'`。`CardState` 扩展可选分页字段 `books?: BookSummary[]`、`total?: number`、`page?: number`、`pageSize?: number`、`totalPages?: number`；历史卡片状态仍带 `view: 'storycraft'` 与 `cardKind: 'history'`，复用现有 MCP Apps 资源和图片 URL 规则。
- 卡片内从列表打开某本书：直接调用已有 `get_book({ bookId, cardKind? })`；不传 `cardKind` 时服务端按当前进度推导（无页面 -> `setup`，全部页有插画 -> `book`，其余 -> `story`）。
- 卡片内从历史列表直接导出 PDF：调用已有 `export_book`，传 `{ silent: true }` 避免 `callTool` 自动套用返回的 `book` 状态，拿到 `pdfUrl` 后 `openLink` 打开并保持停留在历史列表（导出后该书的 `updatedAt` 不变，无需重排当前页）。无故事页（`totalPages === 0`）时禁用导出按钮。

## 卡片交互改动（`src/card.ts`）

- 保持 `kind` 对被动 `ui/notifications/tool-result` 的粘性（避免后台生图回填把正在编辑的旧卡片顶掉），只在用户主动点击导航时显式改变 `kind`：
  - `enterHistory()`：若当前在 `setup` 或 `story` 视图，先 `clearTimeout` 并立即保存当前未落盘的自动保存输入；记录 `returnTo = { bookId: S.bookId, cardKind: kind }`；重置历史查询状态 `historyQuery = ''`、`historyPage = 1`，调 `list_books({ page: 1, pageSize: 12, query: '' })`（`silent: true`）后把 `kind = 'history'` 并渲染列表。
  - `fetchHistory(page, query)`：调 `list_books({ page, pageSize: 12, query })`（`silent: true`），用返回的分页字段构造历史 `S` 并渲染；翻页失败时保留原列表并提示错误。
  - `openFromHistory(bookId)`：调 `get_book({ bookId })`（`silent: true`），设置 `kind` 为返回的 `cardKind` 并应用状态。
  - 历史视图的「返回」按钮：若存在 `returnTo`，调 `get_book({ bookId: returnTo.bookId, cardKind: returnTo.cardKind })` 回到原绘本原阶段；无 `returnTo` 时不显示返回按钮（历史卡片是从对话单独弹出的，可浏览完直接打开某本）。
- 顶部区域在 `setup`/`story`/`book` 视图显示「历史绘本」按钮；`book` 预览视图在有故事页时增加「编辑故事文字」入口（本地调 `get_book(cardKind='story')` 切到故事卡），解决已成书后想改文字时无法本地切换的问题。
- 历史列表 UI：顶部显示“共 N 本”+ 服务端搜索框（输入防抖约 350ms 调 `list_books` 并把页码重置为 1）；响应式网格卡片展示封面占位/缩略图、标题、画风/年龄段、进度徽章（设定中 / 故事 n 页·已配 m 图 / 已成书）、本地格式化修改时间、`[打开/继续]`、`[导出 PDF]` 按钮；底部固定分页条 `上一页 / 第 x / y 页 / 下一页`（首尾页禁用对应按钮，翻页期间沿用现有 `busy` 状态防连点；保留搜索框当前焦点与光标位置，避免输入搜索词时因重绘丢焦点）；筛选无结果时显示“没有匹配的绘本”并提供清空搜索，完全无绘本时显示引导文案。
- `render()` 中把 `kind === 'history'` 分支接上，并避免在非 book 视图误显示与历史无关的页脚或表单状态。

## Skill 与文档（`skills/storycraft-picture-book/SKILL.md`、`README.md`）

- SKILL.md 增加“查看历史绘本”分支：卡片宿主下用户说“看看历史绘本/以前做过的绘本/继续之前的绘本（未指明哪本）”时只调用一次 `open_storycraft({ view: "history" })` 并停止；用户已明确给出某本 `bookId` 或明确标题时先用 `list_books(query=...)` 匹配再 `show_book(bookId)` 一次。纯文本宿主下调用 `list_books`（支持 `page`/`query`）展示当前页编号清单，用户要求“下一页”或给关键词时带对应分页参数再调 `list_books`，选定绘本后按宿主能力继续创作。
- README 核心机制/使用流程补一句历史绘本入口与分页说明。

## 验证

- `pnpm run typecheck`（TS 语法与类型检查）与 `pnpm run build`（生成更新后的 `lib/*.js` bundle）。
- 使用临时目录作为 `STORYCRAFT_HOME` 造超过一页的绘本数据，用一次性 Node 命令验证列表扫描/排序、`query` 过滤与分页切片/越界收敛正确，以及 `open_storycraft({view:"history"})` 只返回第 1 页且不新建目录（不往仓库写测试文件、不污染真实绘本目录）。
- 若本机 DSH profile 已加载该插件，构建后检查卡片刷新与既有绘本能否正常打开（不重启/替换用户现有服务）。
