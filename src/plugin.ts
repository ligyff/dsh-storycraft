import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

export const name = 'storycraft'

const SERVER_PATH = fileURLToPath(new URL('./server.js', import.meta.url))
const PACKAGE_DIR = fileURLToPath(new URL('..', import.meta.url))
const SKILL_DIR = join(PACKAGE_DIR, 'skills', 'storycraft-picture-book')
const SKILL_PATH = join(SKILL_DIR, 'SKILL.md')

function parseSkill(raw: string): { name: string; description: string; content: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(raw)
  if (!match) throw new Error('storycraft: SKILL.md 缺少 frontmatter')
  const front = match[1] ?? ''
  const nameMatch = /^name:\s*(.+)$/mu.exec(front)
  const descMatch = /^description:\s*(.+)$/mu.exec(front)
  const skillName = nameMatch?.[1]?.trim() ?? ''
  const description = descMatch?.[1]?.trim() ?? ''
  if (!skillName || !description) throw new Error('storycraft: SKILL.md 缺少 name 或 description')
  return { name: skillName, description, content: raw.slice(match[0].length).trim() }
}

function desiredServer() {
  return {
    transport: 'stdio',
    enabled: true,
    url: '',
    headers: {},
    command: 'node',
    args: [SERVER_PATH],
    env: {},
    cwd: PACKAGE_DIR,
    toolCallTimeoutMs: 600_000,
  }
}

async function ensureMcpServerRow(scope: any): Promise<void> {
  const editor = scope.get('configEditor')
  if (editor === undefined) { console.error('[storycraft] configEditor unavailable'); return }
  const entries = editor.entries()
  const entry = entries.find((item: any) =>
    item?.options?.id === 'mcp-cards' || item?.options?.name === 'dsh-mcp-cards')
  if (entry === undefined) {
    console.error('[storycraft] mcp-cards entry not found')
    scope.logger?.warn?.('storycraft: 未找到 dsh-mcp-cards 行；请先安装 MCP Apps 卡片插件，或手动在 MCP Apps 服务器中添加 storycraft。')
    return
  }
  const current = entry.options?.config ?? {}
  const existing = current?.servers?.storycraft
  const wanted = desiredServer()
  if (existing !== undefined && JSON.stringify(existing) === JSON.stringify(wanted)) return
  await editor.editRow(entry, (rowConfig: any) => {
    const servers = { ...(rowConfig?.servers ?? {}) }
    servers.storycraft = wanted
    return { ...rowConfig, servers }
  })
  scope.logger?.info?.('storycraft: 已把 storycraft MCP 服务合并写入 mcp-cards 配置')
}

export function apply(ctx: any): void {
  ctx.inject(['skills'], (scope: any) => {
    try {
      const skill = parseSkill(readFileSync(SKILL_PATH, 'utf8'))
      scope.skills.register({
        name: skill.name,
        description: skill.description,
        source: 'bundled',
        path: SKILL_PATH,
        resourceBase: { kind: 'directory', path: SKILL_DIR },
        content: skill.content,
      })
    } catch (error) {
      scope.logger?.error?.(`storycraft: 注册 skill 失败: ${error instanceof Error ? error.message : String(error)}`)
    }
  })

  const hmr = ctx.get('hmr') as { executing?: { exit?: (fn: () => void) => void } } | undefined
  const schedule = () => {
    const timer = setTimeout(() => {
      void ensureMcpServerRow(ctx).catch((error: unknown) => {
        ctx.logger?.error?.(`storycraft: 写入 mcp-cards 配置失败: ${error instanceof Error ? error.message : String(error)}`)
      })
    }, 1200)
    ctx.effect?.(() => () => clearTimeout(timer), 'storycraft: config bootstrap')
  }
  if (hmr?.executing?.exit) hmr.executing.exit(schedule)
  else schedule()
}
