import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const home = mkdtempSync(join(tmpdir(), 'storycraft-plan-'))
const transport = new StdioClientTransport({
  command: process.execPath,
  args: ['lib/server.js'],
  env: { ...process.env, STORYCRAFT_HOME: home },
  stderr: 'inherit',
})
const client = new Client({ name: 'verify', version: '0.2.0' })
await client.connect(transport)

const tools = await client.listTools()
const names = tools.tools.map(t => t.name)
assert(!names.includes('confirm_image_plan'), 'confirm_image_plan should be removed')
assert(!names.includes('update_illustration_selection'), 'update_illustration_selection should be removed')
const uiTools = tools.tools.filter(t => t._meta?.ui?.resourceUri).map(t => t.name)
assert.deepEqual(uiTools.sort(), ['open_storycraft', 'show_book'], 'only open_storycraft and show_book render cards')

const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args })
  if (r.isError) throw new Error(name + ' failed: ' + r.content.map(c => c.text).join('\n'))
  return r.structuredContent
}

const opened = await call('open_storycraft', { idea: '大熊猫过生日', character: '皮皮', pages: 3, style: '卡通', language: '中文' })
const bookId = opened.bookId

const saved = await call('save_story', {
  bookId,
  title: '皮皮过生日',
  characterDescription: 'a cute panda wearing a little yellow hat',
  pages: [
    { text: '今天是皮皮的生日。', textEn: 'should be cleared' },
    { text: '朋友们来祝他生日快乐。', textEn: '' },
    { text: '大家一起吃蛋糕。', textEn: '' },
  ],
})
assert(saved.pages.every(p => p.textEn === ''), 'Chinese mode must clear textEn')
assert(saved.cardKind === 'story')

// set_image_plan with supportsGroup=false -> auto single + useCharacterRef=true
const planRes = await call('set_image_plan', { bookId, toolName: 'workbuddy_draw_image', supportsReference: true, supportsGroup: false, maxBatch: 1, notes: '一次一张' })
assert.equal(planRes.imagePlan.mode, 'single')
assert.equal(planRes.imagePlan.useCharacterRef, true, 'useCharacterRef must auto-enable without asking')
assert.deepEqual(planRes.missingPageIds, [1, 2, 3])

const job1 = await call('get_illustration_job', { bookId })
assert(job1.characterPrompt, 'characterPrompt must be returned automatically')
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
await call('attach_illustrations', { bookId, kind: 'character', character: { dataUrl: png } })
const job2 = await call('get_illustration_job', { bookId })
assert(!job2.characterPrompt, 'no characterPrompt when ref already exists')
assert(job2.characterRefPath && job2.characterRefPath.endsWith('.png'), 'characterRefPath local path must be provided for image reference')

// manual add blank page (allowEmpty=true) and delete
await call('add_page', { bookId, text: '', textEn: '', allowEmpty: true })
let b = await call('get_book', { bookId })
assert.equal(b.pages.length, 4)
await call('update_page', { bookId, sceneId: 4, text: '皮皮许了一个生日愿望。' })
await call('delete_page', { bookId, sceneId: 2 })
b = await call('get_book', { bookId })
assert.equal(b.pages.length, 3)
assert.equal(b.pages[1].text, '朋友们来祝他生日快乐。' === b.pages[1].text ? '' : b.pages[1].text, 'sanity')
assert.equal(b.pages[1].text, '大家一起吃蛋糕。')
assert.equal(b.pages[2].text, '皮皮许了一个生日愿望。')
assert.equal(b.pages[2].id, 3, 'page ids must be renumbered')
assert.equal(b.requestedPages, 3)

// group-supported plan
const groupPlan = await call('set_image_plan', { bookId, toolName: 'some-group-tool', supportsReference: true, supportsGroup: true, maxBatch: 8, notes: '支持组图' })
assert.equal(groupPlan.imagePlan.mode, 'group')

await client.close()
console.log('ALL ASSERTIONS PASSED')
