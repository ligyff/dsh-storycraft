# dsh-storycraft

StoryCraft 儿童绘本 MCP Apps 卡片插件，改造自 [cn-vhql/StoryCraft](https://github.com/cn-vhql/StoryCraft)（MIT）。第三方依赖的许可证声明见 [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES)。

- 插件：DSH bundle，安装后自动注册 `storycraft-picture-book` skill，并把 `storycraft` stdio MCP 服务合并写入 `mcp-cards` 的 `servers` 配置（不覆盖其他服务器）。
- 卡片：自包含 MCP Apps HTML，三种阶段卡片（设定 / 故事 / 绘本），每张卡片只显示自己的阶段；插画方案由工具能力自动决定，歧异与费用确认走宿主原生 `ask_user_question`；对话只显示口语化消息。
- 服务：保存会话与图片、拼装 prompt、生成 PDF、提供带随机 token 的本地下载地址。

## 安装（本地）

```bash
git clone https://github.com/ligyff/dsh-storycraft.git
cd dsh-storycraft
pnpm install
pnpm run build
# 在 DSH 中安装该目录为 bundle
```

需要 DSH profile 已安装并启用 [`dsh-mcp-cards`](https://github.com/ligyff/dsh-mcp-cards)（MCP Apps 卡片渲染插件，npm 上无同名包，请按该仓库说明安装）。首次激活后检查 `cordis.patch.yml` 中 `mcp-cards.config.servers.storycraft` 是否已写入；若未自动写入，可在 MCP Apps 卡片详情页手动添加 stdio 服务器：命令 `node`，参数 `<项目目录>/lib/server.js`。

## 开发

```bash
pnpm run typecheck
pnpm run build
```

服务端冒烟测试可直接用 stdio JSON-RPC 与 `lib/server.js` 交互。
