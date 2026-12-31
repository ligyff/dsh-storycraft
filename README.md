# storycraft-mcp

StoryCraft 儿童绘本创作插件，同时支持 **DSH（DeepSeek Harness）**、**Codex**、**WorkBuddy** 与 **DuMate（百度搭子）**。基于 MCP 与 MCP Apps，改造自 [cn-vhql/StoryCraft](https://github.com/cn-vhql/StoryCraft)（MIT）。第三方依赖的许可证声明见 [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES)。

## 核心机制（各端共用）

- **分工**：故事文字由宿主模型撰写，插画由宿主生图工具生成；插件本身不调用任何文本/生图模型 API，不需要额外 API Key。
- **插件负责**：创作流程编排、会话与图片存储、生图 prompt 拼装、插画回填、排版导出 PDF（带随机 token 的临时下载链接 + 本地文件路径）。
- **统一入口**：各端都注册 `storycraft-picture-book` skill，并提供同一个 `storycraft` MCP 服务；MCP 工具与存储格式完全一致，绘本进度可以跨宿主接续。
- **历史绘本**：对助手说“看看历史绘本”，或点任意绘本卡片右上角的「历史绘本」，即可查看带封面缩略图的历史作品列表（支持关键词搜索、每页 12 本的分页、卡片内直接打开继续编辑/查看、单本导出 PDF）；纯文本对话通过 `list_books` 分页列出并按序号打开。

## 各端差异一览

| 维度 | DSH | Codex | WorkBuddy | DuMate |
| --- | --- | --- | --- | --- |
| 插件/技能形态 | DSH bundle（`cordis.patch.yml` + `dsh.bundle.patch`） | Codex 插件（`.codex-plugin/plugin.json` + `.mcp.json` + `skills/`） | `.codebuddy-plugin/plugin.json`（内联 `mcpServers`）+ `marketplace.json` | DuMate **纯技能包**（根目录 `SKILL.md` 带 `metadata.dumate` + `assets/icon.png` + `README.md`，源在 `packaging/dumate`） |
| MCP 接入方式 | `cordis.patch.yml` 写入 MCP 配置 | 根目录 `.mcp.json`（stdio，相对路径 `cwd: .`） | 内联 `mcpServers`（`node ${CODEBUDDY_PLUGIN_ROOT}/lib/server.js`，stdio） | `lib/server.js --http` 在本机跑 Streamable HTTP，用户在 DuMate 添加名为 `storycraft` 的连接器（纯技能直接调用其工具） |
| 卡片渲染依赖 | 需要安装并启用 `dsh-mcp-cards` | 无需 `dsh-mcp-cards`；支持 MCP Apps 的桌面端会话可直接渲染卡片 | 支持 MCP Apps 的会话直接渲染 | 连接器支持 MCP Apps 卡片；不渲染时降级纯文本 |
| 交互形态 | 设定卡 → 故事编辑卡 → 绘本预览卡 | 支持卡片的桌面端走卡片；Codex CLI / 纯文本会话走纯文本对话流程 | 卡片优先；不显示卡片自动走纯文本对话流程 | 卡片优先（原生 `question` 确认）；纯文本流程兜底 |
| 常用生图工具 | `workbuddy_draw_image` 等宿主生图工具 | 内置 `image_gen` / `$imagegen` 技能（本地图片路径回填） | `workbuddy_draw_image` 等宿主生图工具 | `baidu-image-gen` 技能等宿主生图能力（优先 `url`/`dataUrl` 回填） |
| 卡片内任务下发 | 通过 `ui/update-model-context` 注入模型上下文 | 支持 `ui/update-model-context` 的宿主同样注入；不支持的宿主把标记附在可见消息末尾 | 同左（宿主不支持时降级为可见消息标记） | 同左（宿主不支持时降级为可见消息标记） |

## 在 DSH 中使用

### 安装

前置：DSH profile 已安装并启用 [`dsh-mcp-cards`](https://github.com/ligyff/dsh-mcp-cards)（MCP Apps 卡片渲染插件，请按该仓库说明安装）。

```bash
git clone https://github.com/ligyff/storycraft-mcp.git
cd storycraft-mcp
pnpm install
pnpm run build
# 在 DSH 中安装该目录为 bundle
```

安装后插件会自动注册 `storycraft-picture-book` skill，并把 `storycraft` stdio MCP 服务合并写入 `mcp-cards` 的 `servers` 配置（不覆盖其他服务器）。首次激活后可检查 `mcp-cards.config.servers.storycraft` 是否已写入；若未自动写入，可在 MCP Apps 卡片详情页手动添加 stdio 服务器：命令 `node`，参数 `<项目目录>/lib/server.js`。

> 从旧名 `dsh-storycraft` 迁移：包名已改为 `storycraft-mcp`，DSH 会将其识别为新 bundle。已安装旧包的用户请先在插件管理中移除 `dsh-storycraft` 再安装本包；运行时 MCP 服务 key（`storycraft`）、skill 名（`storycraft-picture-book`）和数据目录均未变。

### 使用流程

1. 对助手说：`用 StoryCraft 给孩子做一本绘本，主题是小兔子发现神奇种子`。
2. 在弹出的**设定卡**确认创意、主角、年龄段、页数、画风和语言，点“生成故事”。
3. 助手写完故事后返回**故事编辑卡**，可逐页改文字、加页、删页或让助手续写一页。
4. 点“生成插画”，助手自动探测生图工具能力并确定方案（仅在有歧异或工具要求确认张数/费用时弹 `ask_user_question`），完成后展示**绘本预览卡**，可翻页、单页重画、导出 PDF（导出后助手在对话回复里给出本地文件链接，点击即可在右侧栏或文件预览打开）。详细说明见 [docs/DETAIL.md](docs/DETAIL.md)。

## 在 Codex 中使用

### 安装

Codex 侧通过本地 marketplace（清单在 `.agents/plugins/marketplace.json`，源名 `storycraft-local`）安装 `storycraft` 插件，安装后即可同时获得 skill 和 `storycraft` MCP 服务，**不需要** `dsh-mcp-cards`。

`lib/server.js` 是已内联全部依赖的单文件 bundle（已随仓库提交），Codex 安装后直接由 `node` 运行，无需在插件目录执行 `pnpm install`。

**方式一：直接从 GitHub 仓库添加 marketplace**（需先等包含 `.codex-plugin/`、`.agents/` 的最新提交推送到远端 `main`）：

```bash
codex plugin marketplace add ligyff/storycraft-mcp
codex plugin add storycraft@storycraft-local
```

**方式二：添加本地仓库路径作为 marketplace**（适合本地开发调试，先执行一次 `pnpm run build`）：

```bash
git clone https://github.com/ligyff/storycraft-mcp.git
cd storycraft-mcp
pnpm install && pnpm run build

codex plugin marketplace add /absolute/path/to/storycraft-mcp
codex plugin add storycraft@storycraft-local
```

- 若终端 `PATH` 中没有 `codex`，macOS 桌面端自带的 CLI 位于 `/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`。
- 在 Codex / ChatGPT 桌面端使用：添加 marketplace 后重启桌面端，打开 **Plugins Directory**，在显示名为 **StoryCraft** 的本地源下安装 **StoryCraft 绘本工坊**。

### 两种使用形态

- **支持 MCP Apps 的桌面端会话**：按设定卡 → 故事编辑卡 → 绘本预览卡推进，体验与 DSH 卡片一致。
- **Codex CLI / 纯文本会话**：不显示 iframe 卡片属正常现象。助手会按 `storycraft-picture-book` skill 的“纯文本对话流程”，在对话里一次性列设定供你确认、写故事改稿（支持改页、删页、续写）、生成插画，并通过 `export_book` 返回 `[打开 PDF](本地绝对路径)` 链接与路径 `pdfPath`（`pdfUrl` 是随 MCP 服务进程存活的临时链接，仅作备用）。
- **生图说明**：Codex 中优先使用内置生图（`image_gen` / `$imagegen`），本地图片路径通过 `attach_illustrations` 的 `path` 字段回填。没有可用生图工具时，仍可正常写故事和修改文字。

## 在 WorkBuddy 中使用

### 安装

WorkBuddy 插件入口在仓库根目录 `.codebuddy-plugin/`（`plugin.json` + 本地市场 `marketplace.json`，源名 `storycraft-local`），复用仓库已有的 `lib/server.js`（已内联全部依赖）与 `skills/storycraft-picture-book/`，不需要 `dsh-mcp-cards`，也不需要额外 API Key。

- **方式一：添加本地目录作为市场**（适合本地开发，先执行一次 `pnpm run build` 或 `node scripts/build.mjs`）：

```text
在 WorkBuddy 插件市场中添加本地市场路径 /absolute/path/to/storycraft-mcp，然后安装 storycraft 插件。
```

- **方式二：直接从 GitHub 仓库添加市场**：将 `https://github.com/ligyff/storycraft-mcp` 添加为插件市场源，再安装其中的 `storycraft`（展示名在市场中为 `storycraft`）。
- **MCP 启动方式**：插件通过内联 `mcpServers` 自动拉起 `node ${CODEBUDDY_PLUGIN_ROOT}/lib/server.js`（stdio），不依赖 Codex 使用的根目录 `.mcp.json`。请确保 WorkBuddy 的 MCP 进程环境中 `node` 在 `PATH` 中。
- **使用形态**：支持 MCP Apps 的 WorkBuddy 会话可直接渲染设定卡、故事卡和绘本卡；若会话不渲染卡片，按 `storycraft-picture-book` 技能自动走纯文本对话流程。
- **生图**：优先使用宿主 `workbuddy_draw_image` 等可用生图工具；Skill 已内置其参考图参数（`image`）以及多张计费报价确认规则。

## 在 DuMate 中使用（纯技能）

DuMate 端按**纯技能**分发（不是插件套件）：源文件在 `packaging/dumate/`（根目录 `SKILL.md` 含 `metadata.dumate`、`assets/icon.png` 72×72 图标和 `README.md`，不带 `plugin.json` 与 `agents/`）。构建生成可直接本地导入的文件夹 `dist/dumate/儿童绘本工坊/` 和平铺 zip `dist/dumate/儿童绘本工坊.zip`。

纯技能没有入口 agent 和 `connectors` 声明，直接调用会话中已启用的 MCP 连接器工具；同时 DuMate 连接器只支持 Streamable HTTP / SSE，因此需要先在本机起一个 `--http` 服务：

### 安装（三步）

1. **启动本机 HTTP MCP 服务**（在 Mac 终端运行，需 Node.js 20+，可放后台常驻）：

```bash
node /Volumes/samsung/workspace/dsh-storycraft/lib/server.js --http --port 18765
```

2. **在 DuMate 连接器 / MCP 设置中添加连接器**：协议选 **Streamable HTTP**，名称必须填 `storycraft`（确保已启用），或用 JSON 导入：

```json
{
  "mcpServers": {
    "storycraft": {
      "url": "http://127.0.0.1:18765/mcp",
      "type": "streamableHttp"
    }
  }
}
```

3. **本地导入纯技能**：在 DuMate 技能管理中用本地导入选择文件夹 `dist/dumate/儿童绘本工坊/`（若当前版本支持 zip 导入技能，也可直接选 `儿童绘本工坊.zip`）。导入后说「给孩子做一本绘本」「看看我以前做的绘本」即可触发。

- **元数据与版本**：`SKILL.md` 的 `name` 与目录同名（`儿童绘本工坊`），`description` ≤300 字且含触发词与不触发条件，`metadata.dumate` 带齐 11 个键（`publisher` 为 `ligyff`）；构建时 `version` 自动同步 `package.json`。
- **生图与回填**：插画用宿主生图能力（如 `baidu-image-gen` 技能，遵守其两表展示与 `question` 确认规则）生成；跨沙箱回填优先用 `url` 或 base64 `dataUrl`，找不到工具时技能会引导检查 HTTP 服务与 `storycraft` 连接器，不虚构结果。

## 数据目录与跨宿主共用

各平台（DSH、Codex、WorkBuddy、DuMate 等）默认共用同一数据目录 `~/.storycraft`（同一台电脑、同一个系统用户下）：

- 会话数据：`books/<bookId>/book.json`
- 插画图片：`books/<bookId>/images/`
- 导出 PDF：`books/<bookId>/book-*.pdf`

- **历史共享**：任何一端启动时都会自动把旧的 `~/.dsh/storycraft` 迁移到 `~/.storycraft`（若新目录尚未生成；迁移失败则继续使用旧目录）。在任一端说“看看历史绘本”即可列出所有平台做过的绘本，再选一本接着做。
- **升级提示**：迁移后旧路径不再使用，请重启各平台的 MCP 服务（或刷新插件缓存），避免仍在运行的旧版本进程继续读写旧目录。
- **自定义/隔离存储**：如需改目录或按宿主隔离，可在对应平台的 MCP 配置中为 `storycraft` 服务设置绝对路径环境变量 `STORYCRAFT_HOME`（该目录下会建 `books/`）。设置后不会触发上述自动迁移；若希望多端共享，所有平台应保持一致或不设。

## 开发

```bash
pnpm run typecheck
pnpm run build
```

`scripts/build.mjs` 会重新打包 `lib/server.js` 与 `lib/index.js`，把 `package.json` 的 `version` 同步到 `.codex-plugin/plugin.json`、`.codebuddy-plugin/plugin.json` 和 `.codebuddy-plugin/marketplace.json`，并调用 `scripts/build-dumate.mjs` 生成 DuMate 纯技能文件夹 `dist/dumate/儿童绘本工坊/` 与平铺压缩包 `dist/dumate/儿童绘本工坊.zip`（并清理旧的插件套件产物）。npm 包的 `files` 已包含 Codex、WorkBuddy 清单和 DuMate 套件源文件。



只重新生成 DuMate 打包产物（不重新编译 `lib/`）可执行：`pnpm run build:dumate` 或 `node scripts/build-dumate.mjs`。

服务端冒烟验证：

```bash
node scripts/smoke.mjs
```
