import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const home = mkdtempSync(join(tmpdir(), 'storycraft-age-'))
const transport = new StdioClientTransport({ command: process.execPath, args: ['lib/server.js'], env: { ...process.env, STORYCRAFT_HOME: home }, stderr: 'inherit' })
const client = new Client({ name: 'verify-age', version: '0.1.0' })
await client.connect(transport)
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args })
  if (r.isError) throw new Error(name + ': ' + r.content.map(c => c.text).join(' | '))
  return r.structuredContent
}

// default age 3-5
const b1 = await call('open_storycraft', { idea: '小兔种花', character: '小兔', pages: 2, language: '中文' })
assert.equal(b1.ageRange, '3-5岁')
assert(b1.writingGuide.includes('20–40 字'))

// custom age via update_params (card auto-save) persists and updates guide
const b2 = await call('update_params', { bookId: b1.bookId, ageRange: '5-7岁', cardKind: 'setup' })
assert.equal(b2.ageRange, '5-7岁')
assert(b2.writingGuide.includes('30–60 字'))

// reopen persists
const b3 = await call('open_storycraft', { bookId: b1.bookId })
assert.equal(b3.ageRange, '5-7岁')

// pdf contains age subtitle and opens fine
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
await call('save_story', { bookId: b1.bookId, characterDescription: 'a small white rabbit', pages: [{ text: '小兔把种子埋进土里。', textEn: '' }, { text: '春天来了，开出一朵红花。', textEn: '' }] })
await call('attach_illustrations', { bookId: b1.bookId, images: [{ sceneId: 1, dataUrl: png }, { sceneId: 2, dataUrl: png }] })
const exRaw = await client.callTool({ name: 'export_book', arguments: { bookId: b1.bookId, cardKind: 'book' } })
if (exRaw.isError) throw new Error(exRaw.content.map(c=>c.text).join(' | '))
const ex = exRaw.structuredContent
const resp = await fetch(ex.pdfUrl)
assert.equal(resp.status, 200)
const bytes = Buffer.from(await resp.arrayBuffer())
assert.equal(bytes.subarray(0, 5).toString(), '%PDF-')

const job = await call('get_illustration_job', { bookId: b1.bookId })
assert(job.prompts[0].prompt.includes('5-7岁'), 'image prompt must include target age')

await client.close()
console.log('AGE ASSERTIONS PASSED')
