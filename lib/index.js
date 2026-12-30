// src/plugin.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
var name = "storycraft";
var SERVER_PATH = fileURLToPath(new URL("./server.js", import.meta.url));
var PACKAGE_DIR = fileURLToPath(new URL("..", import.meta.url));
var SKILL_DIR = join(PACKAGE_DIR, "skills", "storycraft-picture-book");
var SKILL_PATH = join(SKILL_DIR, "SKILL.md");
function parseSkill(raw) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(raw);
  if (!match) throw new Error("storycraft: SKILL.md \u7F3A\u5C11 frontmatter");
  const front = match[1] ?? "";
  const nameMatch = /^name:\s*(.+)$/mu.exec(front);
  const descMatch = /^description:\s*(.+)$/mu.exec(front);
  const skillName = nameMatch?.[1]?.trim() ?? "";
  const description = descMatch?.[1]?.trim() ?? "";
  if (!skillName || !description) throw new Error("storycraft: SKILL.md \u7F3A\u5C11 name \u6216 description");
  return { name: skillName, description, content: raw.slice(match[0].length).trim() };
}
function desiredServer() {
  return {
    transport: "stdio",
    enabled: true,
    url: "",
    headers: {},
    command: "node",
    args: [SERVER_PATH],
    env: {},
    cwd: PACKAGE_DIR,
    toolCallTimeoutMs: 6e5
  };
}
async function ensureMcpServerRow(scope) {
  const editor = scope.get("configEditor");
  if (editor === void 0) {
    console.error("[storycraft] configEditor unavailable");
    return;
  }
  const entries = editor.entries();
  const entry = entries.find((item) => item?.options?.id === "mcp-cards" || item?.options?.name === "dsh-mcp-cards");
  if (entry === void 0) {
    console.error("[storycraft] mcp-cards entry not found");
    scope.logger?.warn?.("storycraft: \u672A\u627E\u5230 dsh-mcp-cards \u884C\uFF1B\u8BF7\u5148\u5B89\u88C5 MCP Apps \u5361\u7247\u63D2\u4EF6\uFF0C\u6216\u624B\u52A8\u5728 MCP Apps \u670D\u52A1\u5668\u4E2D\u6DFB\u52A0 storycraft\u3002");
    return;
  }
  const current = entry.options?.config ?? {};
  const existing = current?.servers?.storycraft;
  const wanted = desiredServer();
  if (existing !== void 0 && JSON.stringify(existing) === JSON.stringify(wanted)) return;
  await editor.editRow(entry, (rowConfig) => {
    const servers = { ...rowConfig?.servers ?? {} };
    servers.storycraft = wanted;
    return { ...rowConfig, servers };
  });
  scope.logger?.info?.("storycraft: \u5DF2\u628A storycraft MCP \u670D\u52A1\u5408\u5E76\u5199\u5165 mcp-cards \u914D\u7F6E");
}
function apply(ctx) {
  ctx.inject(["skills"], (scope) => {
    try {
      const skill = parseSkill(readFileSync(SKILL_PATH, "utf8"));
      scope.skills.register({
        name: skill.name,
        description: skill.description,
        source: "bundled",
        path: SKILL_PATH,
        resourceBase: { kind: "directory", path: SKILL_DIR },
        content: skill.content
      });
    } catch (error) {
      scope.logger?.error?.(`storycraft: \u6CE8\u518C skill \u5931\u8D25: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  const hmr = ctx.get("hmr");
  const schedule = () => {
    const timer = setTimeout(() => {
      void ensureMcpServerRow(ctx).catch((error) => {
        ctx.logger?.error?.(`storycraft: \u5199\u5165 mcp-cards \u914D\u7F6E\u5931\u8D25: ${error instanceof Error ? error.message : String(error)}`);
      });
    }, 1200);
    ctx.effect?.(() => () => clearTimeout(timer), "storycraft: config bootstrap");
  };
  if (hmr?.executing?.exit) hmr.executing.exit(schedule);
  else schedule();
}
export {
  apply,
  name
};
