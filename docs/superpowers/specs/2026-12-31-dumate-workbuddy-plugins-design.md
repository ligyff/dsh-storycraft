# StoryCraft 新增 DuMate 与 WorkBuddy 插件简短设计

日期：2026-12-31

## 目标与非目标

- 目标：让 StoryCraft（`storycraft-mcp`）在现有 DSH、Codex 之外，新增 **WorkBuddy** 与 **DuMate（百度搭子）** 两个宿主插件入口；复用现有 `skills/storycraft-picture-book` 和 `lib/server.js`，MCP 服务 key 与运行时标识保持 `storycraft` 不变，绘本数据继续共用 `~/.storycraft`。
- 非目标：不修改 `dumate_Plugin` 仓库或 `~/.workbuddy` / DuMate 用户配置目录；不在本机常驻启动 HTTP 服务；不新增测试类/测试文件；不自动 git commit。

## 方案取舍（已与用户确认）

- 存放位置（已选）：当前仓库维护。WorkBuddy 清单放根目录 `.codebuddy-plugin/`；DuMate 套件源码放 `packaging/dumate/`，构建时复制现有 `skills/storycraft-picture-book/` 到 `dist/dumate/storycraft/` 并打出平铺根目录的 `dist/dumate/storycraft.zip`。
- WorkBuddy（已选）：`.codebuddy-plugin/plugin.json` 内联 `mcpServers`（`node ${CODEBUDDY_PLUGIN_ROOT}/lib/server.js`），避免和 Codex 使用的根目录 `.mcp.json` 冲突；另配 `.codebuddy-plugin/marketplace.json`（源名 `storycraft-local`，`source: "./"`），支持本地目录或 GitHub 仓库作为市场添加。
- DuMate（已选）：DuMate 连接器只支持 Streamable HTTP / SSE（不支持插件自带 stdio），且插件沙箱不保证有 `node`；因此采用「插件包 + `agents[0].connectors: ["storycraft"]` 引用用户已配置连接器」的两层结构：
  - 服务端 `lib/server.js` 增加 `--http [--port <端口>]` 模式（默认端口 `18765`，亦可用 `STORYCRAFT_MCP_PORT` 覆盖），在 `127.0.0.1` 同一 HTTP 服务上提供 `/mcp`（无会话态 Streamable HTTP）和原有图片/PDF/健康检查路由；HTTP 模式下不绑定 stdin end 退出。
  - `packaging/dumate/.claude-plugin/plugin.json`：字段顺序遵循官方 `plugin-creator`，`name: "storycraft"`，`displayName: "儿童绘本工坊"`（6 个中文字，≤10），`agents[0]` 指向 `./agents/storycraft.md`、`skills: ["storycraft-picture-book"]`、`connectors: ["storycraft"]`、`mcpServers: []`、`icon: "./assets/icon.png"`（256×256 PNG 由现有 `icon.svg` 预生成入库）。
  - `packaging/dumate/agents/storycraft.md`：角色设定、能力边界/不触发、连接器 `storycraft` 依赖与工具调用规范、卡片优先与纯文本降级、宿主生图（DuMate 如 `baidu-image-gen` 技能，遵守其确认规则）与 `url`/`dataUrl` 优先回填。
- 命名默认（已确认）：连接器名 `storycraft`、DuMate 展示名「儿童绘本工坊」、HTTP 地址 `http://127.0.0.1:18765/mcp`。

## 文件改动清单

- 新增：`.codebuddy-plugin/plugin.json`、`.codebuddy-plugin/marketplace.json`、`packaging/dumate/.claude-plugin/plugin.json`、`packaging/dumate/agents/storycraft.md`、`packaging/dumate/README.md`、`packaging/dumate/assets/icon.png`、`scripts/build-dumate.mjs`。
- 修改：
  - `src/server.ts`：抽出 `/mcp` 分发到 `handleMcpHttp`（`StreamableHTTPServerTransport`，`sessionIdGenerator: undefined`），`startHttp` 支持指定端口和 MCP 处理器，`main` 按 `--http` 分支。
  - `scripts/build.mjs`：同步版本号到 `.codebuddy-plugin/plugin.json`、`.codebuddy-plugin/marketplace.json` 和 DuMate 生成的 `plugin.json`；调用 `scripts/build-dumate.mjs` 产出 `dist/dumate/`。
  - `skills/storycraft-picture-book/SKILL.md`：最小补充 WorkBuddy / DuMate 宿主示例与 DuMate 生图/回填注意点（正文仍只有一份，`packaging/dumate` 原样复制）。
  - `package.json`：`files` 增加 `.codebuddy-plugin`、`packaging`，新增 `build:dumate` 脚本。
  - `.gitignore`：忽略 `dist/`。
  - `README.md`：补充 WorkBuddy 与 DuMate 差异说明、安装与连接器配置步骤。

## 验证

- `pnpm run typecheck` 与 `pnpm run build`（重建 `lib/*.js`、同步版本、生成 DuMate 目录与 zip）。
- DuMate 官方 `validate_plugin.py` 校验 `dist/dumate/storycraft`；`unzip -l` 确认 zip 根目录平铺、无 `.DS_Store`/`__pycache__`。
- 用临时 `STORYCRAFT_HOME` 与临时端口启动 `node lib/server.js --http --port <临时端口>`，通过官方 `StreamableHTTPClientTransport` 完成握手、`listTools`、`open_storycraft`、`save_story`、`export_book` 与 PDF URL 拉取冒烟，结束后关闭子进程。
- 用 `StdioClientTransport` 跑一遍既有 `scripts/smoke.mjs` 确认 stdio 与 Codex/DSH/WorkBuddy 路径无回归。
## 变更记录：DuMate 改为纯技能（2026-12-31 追加，已与用户确认）

- 用户明确要求 DuMate 不定义插件、改为纯技能。已删除 `packaging/dumate/.claude-plugin` 与 `agents/`。
- 新形态：`name: 儿童绘本工坊`（与目录同名）、`publisher: ligyff`、`metadata.dumate` 11 个键（含固定 `publishedAt`）、72×72 `assets/icon.png`、包内 `README.md`；`SKILL.md` 内合并连接器检查/降级与 DuMate 生图/回填规则并复用完整绘本流程正文。
- 产物：`dist/dumate/儿童绘本工坊/` 与平铺 `dist/dumate/儿童绘本工坊.zip`；WorkBuddy 部分不变。
