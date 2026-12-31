# 儿童绘本工坊（StoryCraft for DuMate 纯技能）

这是面向百度搭子（DuMate）的 **纯技能包**（不含插件套件清单与入口 agent）：
- `SKILL.md`（`name: 儿童绘本工坊` + `metadata.dumate` 元数据与完整绘本流程）
- `assets/icon.png`（72×72 技能图标）
- `README.md`（本说明）

故事文字由 DuMate 模型撰写，插画由 DuMate 宿主生图能力生成（如内置 `baidu-image-gen` 技能）；绘本存储、创作卡片、生图 prompt 与 PDF 导出由 StoryCraft MCP 服务负责。

## 安装前准备：启动本机 StoryCraft MCP 并配置连接器

纯技能本身不声明连接器绑定，调用的是 DuMate 会话中已配置的 `storycraft` MCP 连接器工具，使用前请完成下面两步：

### 1. 在本机启动 StoryCraft Streamable HTTP 服务

要求这台 Mac 有 Node.js（建议 20+）。在终端执行（保持窗口运行，或用后台命令）：

```bash
node /绝对路径/storycraft-mcp/lib/server.js --http --port 18765
```

后台运行示例：

```bash
nohup node /绝对路径/storycraft-mcp/lib/server.js --http --port 18765 > /tmp/storycraft-http.log 2>&1 &
```

看到 `streamable http mcp ready: http://127.0.0.1:18765/mcp` 即就绪（可访问 `http://127.0.0.1:18765/health` 检查，返回 `ok`）。停止用 `pkill -f "lib/server.js --http"`。

### 2. 在 DuMate 添加名为 `storycraft` 的连接器

打开 DuMate **连接器 / MCP 设置 → 添加连接器（MCP）**，协议选 **Streamable HTTP**，名称填 `storycraft`，或用 JSON 导入：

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

并在会话中确保该连接器处于启用状态。

## 导入纯技能

- **方式一（推荐，本地导入文件夹）**：在 DuMate 技能管理的本地导入入口，选择本说明所在的 `儿童绘本工坊/` 文件夹导入。
- **方式二（zip 包导入）**：如你的 DuMate 版本支持技能 zip 导入，可直接选择同目录生成的 `儿童绘本工坊.zip`。

导入后在技能列表看到「儿童绘本工坊」，对话里说「给孩子做一本绘本」「看看我以前做的绘本」即可触发。

## 常见问题

- **助手提示找不到 storycraft 工具**：检查第 1 步 HTTP 服务是否在运行，以及第 2 步连接器名是否为 `storycraft` 且已启用。
- **看不到卡片**：告诉助手「直接走纯文本对话流程」，助手会用对话确认设定、写故事和改稿，并给出 PDF 本地文件链接。
- **图片回填失败/路径不存在**：图片若在 DuMate 隔离沙箱里生成，让助手改用图片 URL 或 base64 `dataUrl` 调 `attach_illustrations`（技能正文已写此规则）。
- **数据目录**：默认 `~/.storycraft/books/`；如需改目录，可在启动 HTTP 服务前设置 `STORYCRAFT_HOME=/path/to/dir`。
