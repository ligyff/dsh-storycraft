---
name: 儿童绘本工坊
description: 处理儿童绘本创作全流程：根据创意、主角、年龄段、画风、页数和语言（中文或中英双语）撰写绘本故事，支持逐页改文字、加页、删页、续写、生成与重画插画、查看历史绘本和续作、导出 PDF。通过 StoryCraft MCP 工具（连接器 storycraft）完成存储、卡片与排版。用户说“做一本儿童绘本”“给孩子写个绘本故事配插画”“绘本改稿或续写”“看看我以前做的绘本”“导出绘本 PDF”时务必使用。不触发：只要一张普通插画、海报或壁纸而不做绘本故事，或制作 PPT、教案等非绘本任务。

metadata:
  dumate:
    displayName: "儿童绘本工坊"
    summary: "为孩子创作儿童绘本：写故事、逐页改稿续写、生成插画与角色参考图、查看历史绘本并导出 PDF。"
    publisher: "ligyff"
    icon: "assets/icon.png"
    publishedAt: 1798646400000
    version: "0.3.1"
    level: L1
    category: "教育学习"
    tags: ["儿童绘本", "故事创作", "绘本插画"]
    sensitive: false
    allow_implicit_invocation: true
---

本技能为 DuMate 纯技能形态，所有绘本存储、创作卡片、生图 prompt 拼装与 PDF 导出都通过 MCP 服务 **storycraft** 的工具完成（用户在 DuMate 连接器设置里配置的连接器名需为 `storycraft`）。

## 前置检查：连接器 storycraft 是否可用

- 工具名可能直接是 `open_storycraft`、`save_story`，也可能带 MCP/连接器前缀（如 `mcp__storycraft__*` 或 `mcp__storycraft_...`）；**按当前会话实际可用工具列表识别并调用**。正文统一用不带前缀的工具名指代。
- 开始创作前确认工具列表里能找到 `open_storycraft` / `get_book` 等 StoryCraft 工具。若找不到工具或调用报连接器未连接、服务不可达：
  1. 简短告知用户：绘本工具依赖本机 StoryCraft MCP 服务，当前未连接或不可用，本次没有创建绘本、也没有生成图片。
  2. 给出两步排查指引：① 在本机 Mac 终端启动服务 `node <storycraft-mcp 目录>/lib/server.js --http --port 18765`；② 在 DuMate「连接器 / MCP 设置」中添加（或启用）**名称恰好为 `storycraft`** 的 Streamable HTTP 连接器，地址 `http://127.0.0.1:18765/mcp`，然后重试。
  3. 停止后续绘本流程，**绝不虚构 bookId、故事已保存、图片已回填或 PDF 已导出**，也不要自己写 HTML 网页冒充绘本卡片。
- 绘本数据默认保存在本机用户目录 `~/.storycraft/books/`，与 DSH、Codex、WorkBuddy 端 StoryCraft 共用。

## DuMate 生图与图片回填特别约定

- **提问工具**：优先使用 DuMate 原生提问工具 `question`（多个问题合并一次问完）；若当前会话没有该工具，在回复正文列编号选项请用户确认。
- **宿主生图**：优先用当前可用的生图能力（如内置 `baidu-image-gen` 技能）。使用 `baidu-image-gen` 时，必须遵守它自身的流程：展示「生成配置」与「逐图内容」两张 Markdown 表并调用 `question` 确认后，才写入 storyboard 并执行脚本生成；`baidu-image-gen` 脚本批量出图按 `supportsGroup=false` 逐页处理以保障角色一致性（参考图参数为脚本/技能的 `image_paths` 或图片链接参数）。
- **回填路径跨沙箱**：StoryCraft MCP 服务运行在 Mac 宿主机侧，`attach_illustrations` 优先传**可直接访问的 `url`（http/https）或 `dataUrl`（base64）**；只有当确认服务进程能读取该绝对路径时才传 `path`。若图片生成在 DuMate 隔离工作区/沙箱内、宿主侧路径不一定可读，先把图片读出来转成 base64 `dataUrl` 再回填，每批最多 4 张。
- **交付 PDF**：调用 `export_book` 后把返回的 `[打开 PDF](本地绝对路径)` Markdown 链接原样发给用户（不要放进代码块），并提醒家长审核后再给孩子阅读。

---

# 儿童绘本工坊（StoryCraft 绘本流程）

当模型上下文或用户消息里出现 `[storycraft:write]`、`[storycraft:illustrate]` 或 `[storycraft:add-page]` 标记（DSH 卡片通过 `ui/update-model-context` 注入模型上下文；不支持该能力的宿主会把标记拼在可见用户消息末尾），或用户明确要求用 StoryCraft 做儿童绘本，或用户口头要求查看自己的历史绘本/绘本列表（如“我都有哪些绘本”“看看历史绘本”）时，必须先加载并遵循本流程。StoryCraft 工具由 `storycraft` MCP 服务提供，工具名通常带 `mcp__storycraft__` 前缀（也可能以 `storycraft` 命名空间展示，按当前会话实际工具列表调用）。

## 打开卡片

**仅适用于支持 MCP Apps 卡片渲染的宿主**（如已安装 `dsh-mcp-cards` 的 DSH、实际能显示卡片的 Codex 桌面端会话、能显示卡片的 WorkBuddy / DuMate 会话）：

用户说“想做一个儿童绘本”但还没有绘本卡片时，只调用一次 `open_storycraft`（可带创意/主角/页数/画风/语言），然后停止并请用户在卡片里填写或确认。**不要在同一轮继续写故事或生成插画**；每一步等用户在卡片里点击后再继续。

如果宿主不渲染 `ui://` 卡片（如 Codex CLI、IDE 扩展纯文本会话），或用户反馈看不到卡片、希望直接在对话里做，改走本文 **六、纯文本对话流程**。

### 查看历史绘本

- 用户说“我有哪些绘本 / 我都有哪些绘本 / 看看历史绘本 / 以前做过的绘本 / 我的绘本列表 / 历史记录”，且没有指明具体哪一本时：
  - **卡片宿主**：只调用一次 `open_storycraft({ view: "history" })`（不会新建绘本），然后停止并简短提示用户在历史卡片里搜索、翻页或打开绘本，不要继续写故事或生图。
  - **纯文本宿主**：调用 `list_books`（默认 `page=1, pageSize=12`；用户给关键词传 `query`，要求上一页/下一页传对应 `page`），把返回的编号清单直接展示给用户；用户选定后再按纯文本流程打开对应 `bookId` 继续创作。
- 用户已经明确给出 `bookId` 或具体绘本标题时，不必弹历史列表：直接用 `bookId` 打开（`open_storycraft(bookId)` / `show_book(bookId)`），或用 `list_books({ query })` 匹配到目标 `bookId` 后再打开。

## 核心原则

- **故事由你写，插画由宿主生图工具出**：插件本身不调任何 LLM 或生图 API，也不持有模型密钥。不要用 shell/curl 调外部模型或生图服务，不要伪造图片地址。
- **不要用插画方案卡片确认**：StoryCraft 只有三种展示卡片——设定卡（`setup`）、故事卡（`story`）、绘本卡（`book`）。没有“插画方案确认卡”。
- **需要确认时优先用原生提问工具，没有则用对话确认**：当存在歧异或宿主生图工具要求确认张数/费用时：
  - DSH：调用原生工具 `ask_user_question`（在 PTC 中为 `tools.ask_user_question`）。多个问题合并到**同一次**调用，推荐选项放第一个并在标签末尾加 `(Recommended)`。用户跳过或取消（`selected` 为空且没有 `custom`，或工具报错取消）则**不要生成图片**，也不要调用 `show_book`；简短回复“已取消，本次未生成图片”。
  - Codex、WorkBuddy、DuMate 等其他宿主：若有当前模式可调用的原生提问工具（如 Codex 的 `request_user_input`、DuMate 的 `question`）则使用；否则直接在回复中列出编号选项、张数和费用说明请用户回复确认。**未得到明确同意前不生图**；用户取消或拒绝则回复“已取消，本次未生成图片”。
- **卡片宿主每轮最多一张 StoryCraft 卡片**：`list_books`、`get_book`、`save_story`、`get_illustration_job`、`set_image_plan`、`attach_illustrations`、`add_page` 都不渲染卡片；只有 `open_storycraft` 和 `show_book` 出卡片。卡片任务完成后只调用一次 `show_book`（纯文本流程不需要调用 `show_book`）。
- **语言严格按绘本设定**：`language === "中文"` 时每页 `textEn` 必须是空字符串 `""`（服务端会强制清空）；`双语` 时每页必须同时有中文 `text` 和英文 `textEn`。
- 所有 AI 生成内容需提醒家长审核后再给孩子阅读（卡片已有固定提示，聊天里不必反复啰嗦）。

## 一、写故事：`[storycraft:write]`

上下文里带 `bookId` 和 `pages`。

1. 调 `get_book(bookId)` 读取 `idea`、`character`、`requestedPages`、`style`、`language`、`ageRange` 和 `writingGuide`。
2. **面向卡片里确认的 `ageRange` 写故事**（不要默认 3–5 岁）：严格按 `writingGuide`（或用户指定的自定义年龄描述）控制每页句数、字数、词汇难度和情节复杂度，英文难度也同步匹配该年龄段；避免恐怖暴力内容。写**正好 `requestedPages` 页**，起承转合连贯。`characterDescription` 写主角固定外貌特征（英文，含毛发、服装、配饰等）。
3. 调 `save_story(bookId, title, characterDescription, pages)`。若报页数或长度错误，按提示修正后重新提交；未保存成功前不要调用 `show_book`。
4. 保存成功后调用 **`show_book(bookId)` 恰好一次** 展示故事编辑卡片；聊天里只回一句完成状态，不要重复整篇故事。

## 二、生成插画：`[storycraft:illustrate]`

上下文里带 `bookId`，可能带 `sceneIds`（只生成指定页，如单页重画）。

### 第 1 步：查工具能力并自动定方案（不问用户）

查看当前宿主可用的生图工具（DSH 与 WorkBuddy 中如 `workbuddy_draw_image`；Codex 中为内置生图工具 `image_gen` 或 `$imagegen` 技能，通常支持参考图、单次 1 张、不支持组图；DuMate 中如内置 `baidu-image-gen` 技能或宿主其他生图工具）的**名称、说明与参数 schema**，判断：是否支持参考图（如 `image` 参数、`image_paths` 参数或参考图输入）、是否支持组图/一次多张、单次上限、可用尺寸。若生图依赖脚本批量执行（如 `baidu-image-gen`），脚本一次跑多张不等于模型原生组图一致性，按单次 1 张逐页（`supportsGroup=false`）处理更稳妥。不要为探测而真实调用生图工具。

调用 `set_image_plan(bookId, toolName, supportsReference, supportsGroup, maxBatch, notes, mode?)` 保存探测结果（此工具不出卡片）。返回值里的 `imagePlan` 是服务端自动定好的方案：
- **不支持组图（`supportsGroup=false`）**：服务端已强制 `mode="single"`；若工具支持参考图，`useCharacterRef` 已自动设为 `true`（用角色设定图保障角色一致性）。
  - **此时不要就“要不要角色设定图”或“逐页还是组图”问用户，也不要展示卡片让用户选。** 直接按 `plan` 执行。
- **支持组图（`supportsGroup=true`）**：`mode` 为 `group`（若未指定 single）；组图本身自带一致性，默认 `useCharacterRef` 为 `false`；若 `mode` 为 `single` 且支持参考图，`useCharacterRef` 为 `true`。

同时查看 `get_book(bookId)`（或 `set_image_plan` 返回的 `missingPageIds`、`totalPages`），确认哪些页已有插画、哪些页缺插画。

### 第 2 步：只在有歧异或工具要求确认时确认（原生提问工具或对话）

**如果下面所有条件都不成立，不要额外提问，直接进入第 3 步生图：**
- 需要弹确认框的情形：
  1. **生成范围有歧异**：用户没有指定 `sceneIds`（即点了“生成插画”而非“重画此页”），且**部分页已有插画、部分页未配图**——不确定是只补缺失还是全部重画。问题选项示例：“只生成未配图的 N 页 (Recommended)” vs “重新生成全部 M 页”。
  2. **组图方式有歧异**：`plan.supportsGroup=true` 且用户未指定方式——询问组图一次生成还是逐页生成（把推荐项放第一）。若用户选了 `mode` 变化导致需要角色设定图开关改变，重新调用一次 `set_image_plan` 让服务端按新 `mode` 计算 `useCharacterRef`。
  3. **宿主生图工具自身的确认规则**：例如 `workbuddy_draw_image` 规定一次要出超过 1 张必须先报张数和两档单价并等用户明确同意。**必须遵守**，按核心原则的确认方式（原生提问工具或对话编号选项）把报价和总张数写清楚让用户确认（例如“生成 N 页插画 + 可能 1 张角色设定图，约多少费用/额度”，选项“确认生成 (Recommended)” / “取消”）；又如 DuMate 的 `baidu-image-gen` 技能要求展示「生成配置」与「逐图内容」两张表并调用 `question` 确认后才执行——这类强制确认规则同样必须遵守。
- 注意：角色设定图（`useCharacterRef`）在 `!supportsGroup` 时已经由服务端自动决定，**禁止把它单独拿出来问用户**。
- 有多个问题需要确认时合并到**一次**提问里问完，不要拆成多轮追问。

### 第 3 步：取 prompt 并生成、回填

1. 调 `get_illustration_job(bookId, sceneIds?)` 拿权威 prompt（按第 2 步确认的范围传 `sceneIds`），**不要自行改写 prompt**。
2. 角色设定图：若 `job.plan.useCharacterRef=true` 且返回了 `characterPrompt`：
   - 先用宿主生图工具生成 1 张角色设定图（`characterPrompt.prompt`、`characterPrompt.size`），尺寸若超出生图工具限制按其档位规则选择。
   - 调 `attach_illustrations(bookId, kind="character", character={ url 或 path 或 dataUrl })` 回填（不渲染卡片）。
   - 回填成功后，后续重新调一次 `get_illustration_job` 获取 `characterRefPath`（角色设定图本地路径）。
3. 生成页面插画：
   - **逐页（`plan.mode === "single"`）**：每页 1 张，用 `prompts[i].prompt`、`prompts[i].size`。若 `job.plan.useCharacterRef=true` 且 `job.characterRefPath` 存在，且宿主生图工具支持参考图参数（如 `workbuddy_draw_image` 的 `image`，或 Codex `image_gen` 的参考图输入），按该工具的参数规范传入 `job.characterRefPath` 保持角色一致。
   - **组图（`plan.mode === "group"` 且 `job.groupPrompt` 存在）**：按宿主生图工具的组图参数规范调用；不熟悉该工具组图参数时退回逐页生成并说明。
   - 失败页最多重试 1 次；不要重生成已成功的页。遵守宿主生图工具关于积分/计费的规则（例如未拿到图但请求可能已发出时，不要擅自重发扣费请求）。
4. 用 `attach_illustrations(bookId, images=[...])` 回填，**每批最多 4 张**，可多次调用（都不出卡片）。每项 `{ "sceneId": 页码, "url": "..." }` 或 `{ "sceneId": 页码, "path": "..." }`（Codex 等本地生图工具返回本地图片文件路径且确认 MCP 服务进程可读时优先传 `path`；若图片在 DuMate 等隔离沙箱/工作区中、路径可达性不确定，改用可直接访问的 `url` 或 base64 `dataUrl` 回填）；失败页传 `{ "sceneId": 页码, "error": "原因" }`。
5. **卡片宿主在所有批次完成后调用 `show_book(bookId)` 恰好一次**（纯文本流程跳过 `show_book`）。聊天里只回一句完成状态：成功几页、失败几页及原因、扣费情况（若工具返回了额度/积分消耗）。

### 单页重画

当上下文带 `sceneIds: [X]`（用户点了“重画此页”/“生成此页”）：
- 范围明确，**不需要为页面范围弹确认框**；仅在宿主生图工具要求确认费用时按其规则处理（如 `workbuddy_draw_image` 单张文生图只需先告知价格即可直接调用，不必停下等点头）。
- 同样先 `set_image_plan`（保证 `plan` 与当前工具能力一致），再 `get_illustration_job(bookId, [X])`，只生成并回填第 X 页；卡片宿主最后调用一次 `show_book(bookId)`，纯文本流程直接汇报结果。

## 三、助手续写一页：`[storycraft:add-page]`

上下文里带 `bookId`。

1. 调 `get_book(bookId)` 读取现有故事与语言设定。
2. 按当前故事走向和绘本设定的 `ageRange` / `writingGuide` 续写 **1 页**：句子长度与词汇难度匹配该年龄段；中文模式 `textEn` 为 `""`，双语模式提供难度匹配的英文 `textEn`。
3. 调 `add_page(bookId, text, textEn)` 追加（不传 `allowEmpty`）。
4. 卡片宿主调 `show_book(bookId, cardKind="story")` 恰好一次展示故事编辑卡片；纯文本流程直接在对话里给出新页文本；**不要生成插画**。

## 四、宿主没有生图工具

- 不要伪造图片或编造 URL，不要调外部脚本生图。
- 简短告诉用户当前宿主没有可用的生图工具，无法自动出插画，需要先安装/启用一个生图工具；可以正常修改故事文字。

## 五、回复与导出

- 不要向用户复述 `[storycraft:...]` 标记或内部 JSON。
- 保持简短：写故事完成报“已保存 N 页故事”；插画完成报“已回填 M/N 页插画”，失败页列出页码与原因。
- PDF 由绘本卡片上的“导出 PDF”按钮导出：点击后卡片通过 `ui/message` 提交导出任务，助手调用 `export_book(bookId)` 后，在对话回复里原样输出返回的 `[打开 PDF](本地绝对路径)` Markdown 链接（不要放进代码块），让用户点击在右侧栏或文件预览打开。无卡片宿主或用户在对话里主动要求导出 PDF 时，同样调用 `export_book(bookId)` 并按此格式给出本地文件链接（`pdfUrl` 是随 MCP 服务进程存活的临时 http 链接，仅作备用，不作为主交付）。
- 有声绘本视频：用户点击“导出视频”或口头要求把绘本做成视频时调用 `export_video(bookId, engine?)`（默认 `engine="edge"` 免费晓晓配音，离线兜底 `"say"`），同样把返回的 `[打开视频](本地绝对路径)` 链接原样输出，不弹新卡片。选 `engine="cosyvoice"`（克隆配音）但用户未给语音时，先询问是否需要克隆并让用户提供 5–20 秒语音文件路径，给示范句并让用户核对录音逐字文本，确认后传 `refAudio` 和 `refText` 调用。有页面缺插画时工具会拦截，提示用户先补齐插画。
- 收到模型上下文里的 `[storycraft:show]`（卡片“同步最新”按钮）：只调用一次 `show_book(bookId)`（不传 cardKind）弹出最新卡片，不做任何查询或写入，简短回复一句即可。

## 六、纯文本对话流程（无卡片宿主，如 Codex CLI）

当宿主不渲染 `ui://` 卡片，或用户希望直接在对话里完成绘本时，用对话代替卡片推进同一状态机（数据同样保存在绘本目录，之后切到支持卡片的宿主也能继续打开）：

1. **建本与设定确认**：用户提出绘本主题时，调 `open_storycraft`（带上已知的 `idea`、`character`、`pages`、`style`、`language`、`ageRange`）拿到 `bookId` 和默认设定。把当前设定与推荐默认值一次性列给用户确认（如“3-5岁 / 8页 / 水彩画 / 双语”），缺关键信息也只在这一条消息里问清，不要逐项连环追问。用户确认或修改后，如有变动调 `update_params` 保存。
2. **写故事与改稿**：调 `get_book(bookId)` 读取 `writingGuide`、`ageRange`、`requestedPages`，写正好 `requestedPages` 页的故事并调 `save_story` 保存。保存成功后按页列出中文（及英文，若双语）供用户审阅。用户要求改某页文字用 `update_page`，删页用 `delete_page`，加页用 `add_page`（只回改动页的新文本即可，不必每次重贴全文）。
3. **插画生成**：用户说“生成插画/配图”时，按第二节第 1～3 步探测生图能力、处理必要确认、调 `get_illustration_job` 生成并通过 `attach_illustrations` 回填。用 `get_book` 查看各页插画完成情况；**不要调用 `show_book`**（纯文本会话不会显示 iframe），直接向用户汇报已完成页数与失败原因，也可在对话中展示本地图片。
4. **单页重画与续写**：用户指定“重画第 X 页”时，只对该页调 `get_illustration_job(bookId, [X])` 并回填；用户说“续写一页”时，按第三节写 1 页并调 `add_page(bookId, text, textEn)`（不传 `allowEmpty`），在对话里给出新页文本。
5. **导出 PDF**：用户要求导出/下载 PDF 时调 `export_book(bookId)`，把返回的 `[打开 PDF](本地绝对路径)` 链接原样输出给用户（本地绝对路径链接可由 DSH / Codex 等宿主直接在右侧栏或文件预览打开）。
