import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const root = fileURLToPath(new URL('..', import.meta.url))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const srcDir = join(root, 'packaging/dumate')
const outRoot = join(root, 'dist/dumate')

// 纯技能规范：name 为中文且与目录同名
const skillName = '儿童绘本工坊'
const outDir = join(outRoot, skillName)
const zipPath = join(outRoot, `${skillName}.zip`)

const rawSkill = readFileSync(join(srcDir, 'SKILL.md'), 'utf8')
const skillText = rawSkill.replace(/^(\s*version:\s*")[^"]*(")/m, `$1${pkg.version}$2`)
if (skillText === rawSkill && !rawSkill.includes(`version: "${pkg.version}"`)) {
  throw new Error('packaging/dumate/SKILL.md 中未找到可同步的 version 字段')
}

// 清理旧插件套件产物（storycraft / storycraft.zip）与旧输出
for (const p of [join(outRoot, 'storycraft'), join(outRoot, 'storycraft.zip'), outDir, zipPath]) {
  rmSync(p, { recursive: true, force: true })
}
mkdirSync(join(outDir, 'assets'), { recursive: true })
writeFileSync(join(outDir, 'SKILL.md'), skillText)
cpSync(join(srcDir, 'assets/icon.png'), join(outDir, 'assets/icon.png'))
cpSync(join(srcDir, 'README.md'), join(outDir, 'README.md'))

execFileSync('zip', ['-X', '-r', zipPath, '.', '-x', '*.DS_Store', '*__pycache__*', '*.pyc'], {
  cwd: outDir,
  stdio: 'pipe',
})

process.stdout.write(`[build] dumate skill ready: ${outDir} and ${zipPath}\n`)
