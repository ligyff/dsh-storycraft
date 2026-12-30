---
name: storycraft-picture-book
description: 处理 StoryCraft 绘本卡片发来的写故事、生成插画、单页重生成、续写一页请求；规定宿主 Agent 的工具能力自动判定、原生确认框消除歧异、角色设定图自动启用与单卡回填规则。
---

# StoryCraft 绘本流程

当模型上下文里出现 `[storycraft:write]`、`[storycraft:illustrate]` 或 `[storycraft:add-page]` 标记（它们来自卡片注入的模型上下文，可见用户消息只是口语化的一句话），或用户明确要求用 StoryCraft 做儿童绘本时，按本流程执行。DSH 中 StoryCraft 工具名带 `mcp__storycraft__` 前缀。

## 打开卡片

用户说“想做一个儿童绘本”但还没有绘本卡片时，只调用一次 `open_storycraft`（可带创意/主角/页数/画风/语言），然后停止并请用户在卡片里填写或确认。**不要在同一轮继续写故事或生成插画**；每一步等用户在卡片里点击后再继续。

## 核心原则

- **故事由你写，插画由宿主生图工具出**：插件本身不调任何 LLM 或生图 API，也不持有模型密钥。不要用 shell/curl 调外部模型或生图服务，不要伪造图片地址。
- **不要用插画方案卡片确认**：StoryCraft 只有三种展示卡片——设定卡（`setup`）、故事卡（`story`）、绘本卡（`book`）。没有“插画方案确认卡”。
- **需要确认时用宿主原生确认框**：当存在歧异或宿主生图工具要求确认张数/费用时，调用 DSH 原生工具 `ask_user_question`（在 PTC 中为 `tools.ask_user_question`）。它会在输入框区域弹出原生确认面板。
  - **合并提问**：多个问题放在**同一次** `ask_user_question` 调用里，不要连续弹好几次。
  - 推荐选项放第一个，并在标签末尾加 `(Recommended)`。
  - 用户跳过或取消（`selected` 为空且没有 `custom`，或工具报错取消）：**不要生成图片**，也不要调用 `show_book`；直接简短回复“已取消，本次未生成图片”。
- **每轮最多一张 StoryCraft 卡片**：`get_book`、`save_story`、`get_illustration_job`、`set_image_plan`、`attach_illustrations`、`add_page` 都不渲染卡片；只有 `open_storycraft` 和 `show_book` 出卡片。每个任务完成后只调用一次 `show_book`。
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

查看当前宿主可用的生图工具（DSH 中如 `workbuddy_draw_image`）的**名称、说明与参数 schema**，判断：是否支持参考图（如 `image` 参数）、是否支持组图/一次多张、单次上限、可用尺寸。不要为探测而真实调用生图工具。

调用 `set_image_plan(bookId, toolName, supportsReference, supportsGroup, maxBatch, notes, mode?)` 保存探测结果（此工具不出卡片）。返回值里的 `imagePlan` 是服务端自动定好的方案：
- **不支持组图（`supportsGroup=false`）**：服务端已强制 `mode="single"`；若工具支持参考图，`useCharacterRef` 已自动设为 `true`（用角色设定图保障角色一致性）。
  - **此时不要就“要不要角色设定图”或“逐页还是组图”问用户，也不要展示卡片让用户选。** 直接按 `plan` 执行。
- **支持组图（`supportsGroup=true`）**：`mode` 为 `group`（若未指定 single）；组图本身自带一致性，默认 `useCharacterRef` 为 `false`；若 `mode` 为 `single` 且支持参考图，`useCharacterRef` 为 `true`。

同时查看 `get_book(bookId)`（或 `set_image_plan` 返回的 `missingPageIds`、`totalPages`），确认哪些页已有插画、哪些页缺插画。

### 第 2 步：只在有歧异或工具要求确认时弹 `ask_user_question`

**如果下面所有条件都不成立，不要弹确认框，直接进入第 3 步生图：**
- 需要弹确认框的情形：
  1. **生成范围有歧异**：用户没有指定 `sceneIds`（即点了“生成插画”而非“重画此页”），且**部分页已有插画、部分页未配图**——不确定是只补缺失还是全部重画。问题选项示例：“只生成未配图的 N 页 (Recommended)” vs “重新生成全部 M 页”。
  2. **组图方式有歧异**：`plan.supportsGroup=true` 且用户未指定方式——询问组图一次生成还是逐页生成（把推荐项放第一）。若用户选了 `mode` 变化导致需要角色设定图开关改变，重新调用一次 `set_image_plan` 让服务端按新 `mode` 计算 `useCharacterRef`。
  3. **宿主生图工具自身的确认规则**：例如 `workbuddy_draw_image` 规定一次要出超过 1 张必须先报张数和两档单价并等用户明确同意。**必须遵守**，用 `ask_user_question` 把报价和总张数写清楚让用户确认（例如把“生成 N 页插画 + 可能 1 张角色设定图，约多少积分”作为一个确认问题，选项“确认生成 (Recommended)” / “取消”）。
- 注意：角色设定图（`useCharacterRef`）在 `!supportsGroup` 时已经由服务端自动决定，**禁止把它单独拿出来问用户**。
- 合并成一个 `ask_user_question` 调用一次性问完上述所有适用的问题。

### 第 3 步：取 prompt 并生成、回填

1. 调 `get_illustration_job(bookId, sceneIds?)` 拿权威 prompt（按第 2 步确认的范围传 `sceneIds`），**不要自行改写 prompt**。
2. 角色设定图：若 `job.plan.useCharacterRef=true` 且返回了 `characterPrompt`：
   - 先用宿主生图工具生成 1 张角色设定图（`characterPrompt.prompt`、`characterPrompt.size`），尺寸若超出生图工具限制按其档位规则选择。
   - 调 `attach_illustrations(bookId, kind="character", character={ url 或 path 或 dataUrl })` 回填（不渲染卡片）。
   - 回填成功后，后续重新调一次 `get_illustration_job` 获取 `characterRefPath`（角色设定图本地路径）。
3. 生成页面插画：
   - **逐页（`plan.mode === "single"`）**：每页 1 张，用 `prompts[i].prompt`、`prompts[i].size`。若 `job.plan.useCharacterRef=true` 且 `job.characterRefPath` 存在，且宿主生图工具支持参考图参数（如 `workbuddy_draw_image` 的 `image`），传入 `image: [job.characterRefPath]` 保持角色一致。
   - **组图（`plan.mode === "group"` 且 `job.groupPrompt` 存在）**：按宿主生图工具的组图参数规范调用；不熟悉该工具组图参数时退回逐页生成并说明。
   - 失败页最多重试 1 次；不要重生成已成功的页。遵守宿主生图工具关于积分/计费的规则（例如未拿到图但请求可能已发出时，不要擅自重发扣费请求）。
4. 用 `attach_illustrations(bookId, images=[...])` 回填，**每批最多 4 张**，可多次调用（都不出卡片）。每项 `{ "sceneId": 页码, "url": "..." }` 或 `{ "sceneId": 页码, "path": "..." }`；失败页传 `{ "sceneId": 页码, "error": "原因" }`。
5. **所有批次完成后调用 `show_book(bookId)` 恰好一次**（有插画的页会自动展示绘本预览卡）。聊天里只回一句完成状态：成功几页、失败几页及原因、扣费情况（若工具返回了 `credit`）。

### 单页重画

当上下文带 `sceneIds: [X]`（用户点了“重画此页”/“生成此页”）：
- 范围明确，**不需要为页面范围弹确认框**；仅在宿主生图工具要求确认费用时按其规则处理（如 `workbuddy_draw_image` 单张文生图只需先告知价格即可直接调用，不必停下等点头）。
- 同样先 `set_image_plan`（保证 `plan` 与当前工具能力一致），再 `get_illustration_job(bookId, [X])`，只生成并回填第 X 页，最后调用一次 `show_book(bookId)`。

## 三、助手续写一页：`[storycraft:add-page]`

上下文里带 `bookId`。

1. 调 `get_book(bookId)` 读取现有故事与语言设定。
2. 按当前故事走向和绘本设定的 `ageRange` / `writingGuide` 续写 **1 页**：句子长度与词汇难度匹配该年龄段；中文模式 `textEn` 为 `""`，双语模式提供难度匹配的英文 `textEn`。
3. 调 `add_page(bookId, text, textEn)` 追加（不传 `allowEmpty`）。
4. 调 `show_book(bookId, cardKind="story")` 恰好一次展示故事编辑卡片；**不要生成插画**。

## 四、宿主没有生图工具

- 不要伪造图片或编造 URL，不要调外部脚本生图。
- 简短告诉用户当前宿主没有可用的生图工具，无法自动出插画，需要先安装/启用一个生图工具；可以正常修改故事文字。

## 五、回复与导出

- 不要向用户复述 `[storycraft:...]` 标记或内部 JSON。
- 保持简短：写故事完成报“已保存 N 页故事”；插画完成报“已回填 M/N 页插画”，失败页列出页码与原因。
- PDF 由绘本卡片上的“下载 PDF”按钮生成，你不需要手动生成 PDF。
- 收到模型上下文里的 `[storycraft:show]`（卡片“同步最新”按钮）：只调用一次 `show_book(bookId)`（不传 cardKind）弹出最新卡片，不做任何查询或写入，简短回复一句即可。
