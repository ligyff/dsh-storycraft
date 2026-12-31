# DuMate 与 WorkBuddy 插件 Implementation Plan

**Goal:** 为 storycraft-mcp 增加 WorkBuddy 与 DuMate 插件入口，并为 DuMate 连接器提供 Streamable HTTP MCP 服务。
**Spec:** docs/superpowers/specs/2026-12-31-dumate-workbuddy-plugins-design.md

## Global Constraints
- 不写测试文件/测试类，只验证 typecheck、build、官方校验脚本与一次性冒烟命令。
- 不自动 git commit；不改 ~/.workbuddy、DuMate 配置目录或 dumate_Plugin。
- 技能正文唯一来源为 skills/storycraft-picture-book/，DuMate 打包时原样复制。

## Tasks
- [ ] 1. src/server.ts：增加 --http [--port] Streamable HTTP 模式（/mcp + 静态资源同端口），typecheck 通过。
- [ ] 2. WorkBuddy：新增 .codebuddy-plugin/plugin.json、marketplace.json，build.mjs 同步版本。
- [ ] 3. DuMate：新增 packaging/dumate/（.claude-plugin/plugin.json、agents/storycraft.md、assets/icon.png、README.md）与 scripts/build-dumate.mjs，产出 dist/dumate/storycraft 与 storycraft.zip。
- [ ] 4. 同步更新 SKILL.md、package.json、.gitignore、README.md，执行 build + validate_plugin.py + stdio/http 冒烟验证。
