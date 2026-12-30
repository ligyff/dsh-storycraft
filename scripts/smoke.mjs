import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const home = mkdtempSync(join(tmpdir(), 'storycraft-smoke-'))
const transport = new StdioClientTransport({
  command: process.execPath,
  args: ['lib/server.js'],
  env: { ...process.env, STORYCRAFT_HOME: home },
  stderr: 'inherit',
})
const client = new Client({ name: 'smoke', version: '0.1.0' })
await client.connect(transport)

const tools = await client.listTools()
console.log('tools:', tools.tools.map(t => t.name + (t._meta?.ui?.resourceUri ? '[ui]' : t._meta?.ui?.visibility ? '[app]' : '')).join(', '))
const resources = await client.listResources()
console.log('resource:', resources.resources[0]?.uri, resources.resources[0]?.mimeType)
const card = await client.readResource({ uri: 'ui://storycraft/card.html' })
console.log('card bytes:', card.contents[0].text.length)

const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args })
  if (r.isError) throw new Error(name + ' failed: ' + r.content.map(c => c.text).join('\n'))
  return r
}

const opened = await call('open_storycraft', { idea: '小兔子发现神奇种子', character: '小兔子', pages: 2, style: '卡通' })
const bookId = opened.structuredContent.bookId
console.log('book:', bookId, opened.structuredContent.stage)

const saved = await call('save_story', {
  bookId,
  title: '小兔子的神奇种子',
  characterDescription: 'a small white rabbit with pink ears and a blue scarf',
  pages: [
    { text: '小兔子在森林里发现了一颗闪闪发光的种子。', textEn: 'Little Rabbit found a shiny seed in the forest.' },
    { text: '他每天给种子浇水，种子长成了一棵糖果树。', textEn: 'He watered it every day, and it grew into a candy tree.' },
  ],
})
console.log('story pages:', saved.structuredContent.pages.length, 'stage:', saved.structuredContent.stage)

const job = await call('get_illustration_job', { bookId })
console.log('job:', job.structuredContent.characterPrompt ? 'has character prompt' : 'no character prompt', 'prompts:', job.structuredContent.prompts.length)

// 1x1 PNG red pixel
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const ref = await call('attach_illustrations', { bookId, kind: 'character', character: { dataUrl: png } })
console.log('characterRef:', ref.structuredContent.hasCharacterRef)
const attached = await call('attach_illustrations', { bookId, images: [{ sceneId: 1, dataUrl: png }, { sceneId: 2, dataUrl: png }] })
console.log('images:', attached.structuredContent.pages.map(p => p.imageUrl ? 'ok' : 'missing').join(','), 'stage:', attached.structuredContent.stage)

const exported = await call('export_book', { bookId })
const pdfUrl = exported.structuredContent.pdfUrl
console.log('pdfUrl:', pdfUrl)
const pdfRes = await fetch(pdfUrl)
const bytes = Buffer.from(await pdfRes.arrayBuffer())
console.log('pdf status:', pdfRes.status, 'type:', pdfRes.headers.get('content-type'), 'magic:', bytes.subarray(0, 5).toString(), 'bytes:', bytes.length)

const bad = await client.callTool({ name: 'get_book', arguments: { bookId: 'bad' } })
console.log('bad id isError:', bad.isError === true)

await client.close()
console.log('HOME:', home)
