import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import { CARD_HTML } from './card.ts'
import { generateBookPdf } from './pdf.ts'
import { generateBookVideo } from './video.ts'
import { imageResourceUri, loadPreview, parseImageResourceUri } from './preview.ts'
import {
  addPage,
  applyStory,
  assertBookId,
  deletePage,
  bookDir,
  buildIllustrationJob,
  cardState,
  createBook,
  DEFAULT_HISTORY_PAGE_SIZE,
  imagesDir,
  listBooks,
  loadBook,
  saveBook,
  setImagePlan,
  updateBookParams,
  updatePage,
} from './store.ts'
import type { Book, BookListResult, BookSummary, CardKind, CardState, ImageInput } from './types.ts'

const UI_RESOURCE = 'ui://storycraft/card.html'
const RESOURCE_MIME = 'text/html;profile=mcp-app'
const TOKEN = randomBytes(16).toString('hex')
let baseUrl = ''

const UI_META = { ui: { resourceUri: UI_RESOURCE } }

const TOOLS = [
  {
    name: 'open_storycraft',
    description: '打开 StoryCraft 儿童绘本创作卡片或历史绘本列表卡片。用户口头问“我有哪些绘本 / 我都有哪些绘本 / 看看历史绘本 / 我的绘本列表”且当前宿主支持卡片时，传 view="history" 弹历史列表卡片，不要用 list_books 罗列文字清单代替。可以预先带上故事创意、主角、页数和画风；不传 bookId 且未指定 view="history" 时会新建一本绘本。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string', description: '已有绘本 id，可选；不传则新建' },
        view: { type: 'string', enum: ['history'], description: '传 history 时打开历史绘本列表卡片（第 1 页，不创建新绘本）；卡片宿主下用户查有哪些绘本时优先用此参数' },
        idea: { type: 'string', description: '故事创意' },
        character: { type: 'string', description: '主角名字' },
        pages: { type: 'number', description: '页数 1-30，默认 8' },
        style: { type: 'string', description: '画风：卡通、水彩画、动漫、中国风、漫画风、油画、古典、水墨画' },
        language: { type: 'string', enum: ['双语', '中文'], description: '语言' },
        ageRange: { type: 'string', description: '适合阅读的年龄段，例如 3-5岁、0-2岁、5-7岁，默认 3-5岁' },
      },
      additionalProperties: false,
    },
    _meta: UI_META,
  },
  {
    name: 'list_books',
    description: '分页查询历史绘本数据（不渲染卡片，只返回文本与 JSON）。仅用于纯文本宿主（如 Codex CLI）列历史清单、用户明确要求文字清单/按关键词筛选/对话内翻页时调用；支持卡片的宿主中，用户首次说“我有哪些绘本/看看历史绘本”应改用 open_storycraft({ view: "history" }) 弹列表卡片。选定某本后再用 open_storycraft(bookId) 或 show_book(bookId) 打开。',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '可选关键词，匹配标题、故事创意或主角名字' },
        page: { type: 'number', description: '页码，从 1 开始，默认 1；超出总页数时自动取最后一页' },
        pageSize: { type: 'number', description: '每页本数，默认 12，范围 1-50' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_book',
    description: '读取一本 StoryCraft 绘本的当前数据（JSON），不渲染卡片。用于读取设定、页面文字、插画状态或同步数据。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        cardKind: { type: 'string', enum: ['setup', 'story', 'book'], description: '卡片内部使用：保持该卡片原有的阶段视图' },
      },
      required: ['bookId'],
      additionalProperties: false,
    },
  },
  {
    name: 'save_story',
    description: '保存宿主模型写好的故事（不渲染卡片）。必须严格按绘本设定页数提交，每页包含中文 text 和英文 textEn；characterDescription 是固定的英文角色外貌描述，用于后续插画保持角色一致。保存后请调用 show_book(bookId) 一次来展示故事卡片。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        title: { type: 'string', description: '绘本标题' },
        characterDescription: { type: 'string', description: '主角固定外貌特征（英文），所有插画共用' },
        pages: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              text: { type: 'string', description: '中文正文，句子长度与难度需匹配绘本设定的 ageRange' },
              textEn: { type: 'string', description: '简单英文翻译；中文模式可为空' },
            },
            required: ['text', 'textEn'],
            additionalProperties: false,
          },
        },
      },
      required: ['bookId', 'characterDescription', 'pages'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_illustration_job',
    description: '获取插画任务：返回角色设定图 prompt（若尚未生成）和每页插画 prompt、推荐尺寸。宿主必须使用这里返回的 prompt 调用宿主生图工具，不要自行改写。传 sceneIds 可只取指定页。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        sceneIds: { type: 'array', items: { type: 'number' }, description: '只生成这些页码；不传表示全部' },
      },
      required: ['bookId'],
      additionalProperties: false,
    },
  },
  {
    name: 'attach_illustrations',
    description: '把宿主生图工具返回的图片交给 StoryCraft 保存（不渲染卡片）。图片可以是 http(s) URL、本地文件路径或 dataURL；服务端会立即下载/复制到绘本目录。每批最多 4 张。kind="character" 时用 character 字段回填角色设定图；其余用 images 数组按 sceneId 回填。失败的页传 { sceneId, error } 即可标记。所有批次完成后调用 show_book(bookId) 一次展示绘本卡片。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        kind: { type: 'string', enum: ['scene', 'character'], description: '默认 scene' },
        character: {
          type: 'object',
          properties: {
            url: { type: 'string' },
            path: { type: 'string' },
            dataUrl: { type: 'string' },
            error: { type: 'string' },
          },
          additionalProperties: false,
        },
        images: {
          type: 'array',
          maxItems: 4,
          items: {
            type: 'object',
            properties: {
              sceneId: { type: 'number' },
              url: { type: 'string' },
              path: { type: 'string' },
              dataUrl: { type: 'string' },
              error: { type: 'string' },
            },
            additionalProperties: false,
          },
        },
      },
      required: ['bookId'],
      additionalProperties: false,
    },
  },
  {
    name: 'set_image_plan',
    description: '保存宿主生图工具的能力探测结果（不渲染卡片、不弹确认框）。宿主先查看当前生图工具的名称、说明与参数（是否支持参考图、是否支持组图/多张、单次上限），再调用本工具。服务端会自动决定生成方式与角色设定图：不支持组图时 mode 固定为 single，若支持参考图则 useCharacterRef 自动为 true。返回该方案 JSON 供宿主直接使用。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        toolName: { type: 'string', description: '探测到的宿主生图工具名称' },
        supportsReference: { type: 'boolean', description: '该工具是否支持传入参考图（image 参数）' },
        supportsGroup: { type: 'boolean', description: '该工具是否支持一次调用生成多张/组图' },
        maxBatch: { type: 'number', description: '单次调用最多生成几张，默认 1' },
        notes: { type: 'string', description: '能力说明（如单次 1 张、按张计费、可用尺寸）' },
        mode: { type: 'string', enum: ['single', 'group'], description: '仅当 supportsGroup 为 true 时有效；不支持组图时服务端强制 single' },
      },
      required: ['bookId', 'supportsReference', 'supportsGroup'],
      additionalProperties: false,
    },
  },
  {
    name: 'show_book',
    description: '把 StoryCraft 绘本的当前阶段渲染成卡片（setup / story / book）。每次用户请求结束时只调用一次；不要为读取数据调用本工具（读取用 get_book，不出卡片），也不要在同一轮重复调用。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        cardKind: { type: 'string', enum: ['setup', 'story', 'book'], description: '可选：指定卡片阶段；不传则按绘本当前进度自动选择' },
      },
      required: ['bookId'],
      additionalProperties: false,
    },
    _meta: UI_META,
  },
  {
    name: 'add_page',
    description: '给绘本追加一页故事（不渲染卡片）。卡片手动添加新页（allowEmpty=true）或助手续写新页时调用；中文模式下 textEn 强制为空。助手续写完成后调用 show_book(bookId, cardKind="story") 展示。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        text: { type: 'string', description: '中文正文' },
        textEn: { type: 'string', description: '英文正文；中文模式留空' },
        allowEmpty: { type: 'boolean', description: '卡片手动添加空白新页时传 true；助手续写时不要传' },
        cardKind: { type: 'string', enum: ['setup', 'story', 'book'] },
      },
      required: ['bookId', 'text'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_page',
    description: '删除绘本的某一页（至少保留 1 页）。卡片删除按钮或对话中按用户要求删页时调用。',
    inputSchema: {
      type: 'object',
      properties: { bookId: { type: 'string' }, sceneId: { type: 'number' } },
      required: ['bookId', 'sceneId'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_params',
    description: '保存创作设定（创意、主角、页数、画风、语言、年龄段）。卡片自动保存或纯文本对话确认/修改设定时调用。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        idea: { type: 'string' },
        character: { type: 'string' },
        pages: { type: 'number' },
        style: { type: 'string' },
        language: { type: 'string', enum: ['双语', '中文'] },
        ageRange: { type: 'string', description: '年龄段，如 3-5岁' },
        cardKind: { type: 'string', enum: ['setup', 'story', 'book'] },
      },
      required: ['bookId'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_page',
    description: '保存某一页的中英文文字修改。卡片编辑或纯文本对话中按用户要求修改某一页时调用。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        sceneId: { type: 'number' },
        text: { type: 'string' },
        textEn: { type: 'string' },
        cardKind: { type: 'string', enum: ['setup', 'story', 'book'] },
      },
      required: ['bookId', 'sceneId'],
      additionalProperties: false,
    },
  },
  {
    name: 'export_book',
    description: '把当前绘本排版为 PDF 并保存到本地，返回本地文件路径 pdfPath 和可直接展示给用户的 Markdown 链接（[打开 PDF](本地绝对路径)）。卡片“导出 PDF”或用户在对话中要求导出 PDF 时调用；用户在宿主聊天正文点击该链接即可在右侧栏或文件预览中打开 PDF。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        cardKind: { type: 'string', enum: ['setup', 'story', 'book'] },
      },
      required: ['bookId'],
      additionalProperties: false,
    },
  },
  {
    name: 'export_video',
    description: '把已配齐插画的绘本合成为带中文配音的 MP4 视频（1920×1080，Pillow 排版画面 + 本地 TTS + FFmpeg 合成），返回本地文件路径 videoPath 和 Markdown 链接（[打开视频](本地绝对路径)）。engine 支持 edge（默认免费微软晓晓，需联网）、say（macOS 离线兜底）、cosyvoice（本机 CosyVoice3 克隆配音）。选 cosyvoice 时若用户尚未提供参考语音，必须先用提问工具询问是否需要克隆并让用户提供语音文件路径（.m4a/.wav/.mp3，5–20 秒干净人声），给用户一句可照读的示范句并确认其逐字原话，再把 refAudio 和 refText 传入本工具；本工具内部会自动启停 CosyVoice3 服务并严格验证关闭。有页面缺插画时会报错并列出缺图页码。',
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string' },
        engine: { type: 'string', enum: ['edge', 'cosyvoice', 'say'], description: '配音引擎，默认 edge' },
        voice: { type: 'string', description: '可选音色：edge 音色名（如 zh-CN-XiaoxiaoNeural、zh-CN-YunxiNeural）或 say 音色名' },
        bilingual: { type: 'boolean', description: '是否中文后接着朗读英文（默认 false 只读中文）' },
        refAudio: { type: 'string', description: 'engine=cosyvoice 必填：用户提供的参考语音文件本地路径' },
        refText: { type: 'string', description: 'engine=cosyvoice 必填：参考录音里说的原话（不带前缀）' },
      },
      required: ['bookId'],
      additionalProperties: false,
    },
  },
]

function imageUrlPrefix(): string {
  return `${baseUrl}/i/${TOKEN}`
}

function pdfUrl(bookId: string, filename: string): string {
  return `${baseUrl}/d/${TOKEN}/${bookId}/${encodeURIComponent(filename)}`
}

function kindFromBook(book: Book): CardKind {
  if (book.pages.length === 0) return 'setup'
  if (book.pages.every(p => typeof p.image === 'string' && p.image !== '')) return 'book'
  return 'story'
}

function kindArg(value: unknown, fallback: CardKind): CardKind {
  return value === 'setup' || value === 'story' || value === 'book' ? value : fallback
}

function stateResult(book: Book, cardKind: CardKind, notice?: string) {
  const state = cardState(book, imageUrlPrefix(), cardKind, notice)
  return {
    content: [{ type: 'text', text: `StoryCraft 绘本 ${book.id}：${book.pages.length} 页，${book.pages.filter(p => p.image !== undefined).length} 页有插画。` }],
    structuredContent: state as unknown as Record<string, unknown>,
  }
}

function bookStageLabel(b: BookSummary): string {
  if (b.totalPages === 0) return '设定中'
  return b.illustratedPages >= b.totalPages ? '已成书' : '故事编辑中'
}

function historyState(result: BookListResult, query: string): CardState {
  const books = result.books.map(b => ({
    ...b,
    ...(b.coverFile === undefined
      ? {}
      : {
          coverUrl: `${imageUrlPrefix()}/${b.id}/${encodeURIComponent(b.coverFile)}?v=${encodeURIComponent(b.updatedAt)}`,
          coverResourceUri: imageResourceUri(b.id, 'cover', b.coverFile),
        }),
  }))
  return {
    view: 'storycraft',
    cardKind: 'history',
    bookId: '',
    title: '',
    idea: '',
    character: '',
    requestedPages: 0,
    style: '',
    language: '双语',
    ageRange: '',
    characterDescription: '',
    hasCharacterRef: false,
    pages: [],
    stage: 'setup',
    outputDir: '',
    updatedAt: new Date().toISOString(),
    books,
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
    totalPages: result.totalPages,
    ...(query === '' ? {} : { query }),
  }
}

function historyToolResult(result: BookListResult, query: string, fromCardTool = false) {
  const hint = fromCardTool
    ? '提示：已返回历史列表卡片数据，请简短提示用户在卡片内搜索、翻页或打开绘本，不要再调用 open_storycraft 重复弹卡。'
    : '提示：若当前宿主支持卡片且用户只是想浏览有哪些绘本（而非关键词检索或对话内翻页），应改调一次 open_storycraft({ view: "history" }) 弹历史列表卡片并停止，不要只输出文字清单；纯文本宿主或检索翻页时继续用 list_books（上一页/下一页传对应 page）；打开某本用 open_storycraft(bookId)（纯文本对话选定后直接继续创作流程）。'
  const summary = result.total === 0
    ? [query.trim() === '' ? '还没有保存过绘本。' : `没有找到匹配“${query}”的绘本。`]
    : [
        `共 ${result.total} 本绘本，第 ${result.page}/${result.totalPages} 页（每页 ${result.pageSize} 本）：`,
        ...result.books.map((b, i) => {
          const num = (result.page - 1) * result.pageSize + i + 1
          const name = b.title || b.idea || b.character || '未命名绘本'
          return `${num}. 《${name}》(${b.id}) — ${bookStageLabel(b)}，配图 ${b.illustratedPages}/${b.totalPages} 页，${b.style}，更新于 ${b.updatedAt}`
        }),
      ]
  const lines = [...summary, hint]
  return {
    content: [{ type: 'text' as const, text: lines.join('\n') }],
    structuredContent: historyState(result, query) as unknown as Record<string, unknown>,
  }
}

function errorResult(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return { isError: true, content: [{ type: 'text' as const, text: message }] }
}

function detectImage(bytes: Buffer): { ext: string; mime: string } | undefined {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' }
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' }
  }
  if (bytes.length >= 6 && bytes.subarray(0, 4).toString('ascii') === 'GIF8') {
    return { ext: 'gif', mime: 'image/gif' }
  }
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' }
  }
  return undefined
}

const MAX_IMAGE_BYTES = 25 * 1024 * 1024

async function readImageSource(src: { url?: string; path?: string; dataUrl?: string }): Promise<{ bytes: Buffer; ext: string }> {
  if (typeof src.dataUrl === 'string' && src.dataUrl !== '') {
    const match = /^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/s.exec(src.dataUrl)
    if (!match) throw new Error('dataUrl 不是受支持的图片 data URL')
    const bytes = Buffer.from(match[1]!, 'base64')
    if (bytes.length > MAX_IMAGE_BYTES) throw new Error('图片超过 25MB 上限')
    const kind = detectImage(bytes)
    if (!kind) throw new Error('dataUrl 内容不是 PNG/JPEG/GIF/WebP 图片')
    return { bytes, ext: kind.ext }
  }
  if (typeof src.path === 'string' && src.path !== '') {
    if (!existsSync(src.path)) throw new Error(`本地图片不存在: ${src.path}`)
    const stat = statSync(src.path)
    if (!stat.isFile()) throw new Error('本地路径不是文件')
    if (stat.size > MAX_IMAGE_BYTES) throw new Error('图片超过 25MB 上限')
    const bytes = readFileSync(src.path)
    const kind = detectImage(bytes)
    if (!kind) throw new Error('本地文件不是 PNG/JPEG/GIF/WebP 图片')
    return { bytes, ext: kind.ext }
  }
  if (typeof src.url === 'string' && src.url !== '') {
    let parsed: URL
    try { parsed = new URL(src.url) } catch { throw new Error('图片 URL 无效') }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('只接受 http/https 图片 URL')
    const response = await fetch(parsed, { signal: AbortSignal.timeout(90_000) })
    if (!response.ok) throw new Error(`下载图片失败: HTTP ${response.status}`)
    const contentType = response.headers.get('content-type') ?? ''
    if (contentType !== '' && !contentType.toLowerCase().startsWith('image/')) {
      throw new Error(`图片地址返回的不是图片: ${contentType}`)
    }
    const array = await response.arrayBuffer()
    const bytes = Buffer.from(array)
    if (bytes.length > MAX_IMAGE_BYTES) throw new Error('图片超过 25MB 上限')
    const kind = detectImage(bytes)
    if (!kind) throw new Error('下载内容不是 PNG/JPEG/GIF/WebP 图片')
    return { bytes, ext: kind.ext }
  }
  throw new Error('缺少图片来源（url / path / dataUrl）')
}

function saveImageFile(bookId: string, prefix: string, bytes: Buffer, ext: string): string {
  const dir = imagesDir(bookId)
  mkdirSync(dir, { recursive: true })
  const filename = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}.${ext}`
  writeFileSync(join(dir, filename), bytes)
  return filename
}

async function attachIllustrations(book: Book, args: Record<string, unknown>) {
  const kind = args.kind === 'character' ? 'character' : 'scene'
  const character = args.character as { url?: string; path?: string; dataUrl?: string; error?: string } | undefined
  const images = Array.isArray(args.images) ? args.images as ImageInput[] : []

  if (kind === 'character' || character !== undefined) {
    const source = character ?? images[0]
    if (source !== undefined) {
      if (typeof source.error === 'string' && source.error !== '') {
        book.characterRefError = source.error
      } else {
        try {
          const { bytes, ext } = await readImageSource(source)
          book.characterRef = saveImageFile(book.id, 'character', bytes, ext)
          book.characterRefError = undefined
        } catch (error) {
          book.characterRefError = error instanceof Error ? error.message : String(error)
        }
      }
    }
  }

  if (kind !== 'character') {
    for (const image of images) {
      const sceneId = Number(image.sceneId)
      const page = book.pages.find(p => p.id === sceneId)
      if (page === undefined) continue
      if (typeof image.error === 'string' && image.error !== '') {
        page.imageError = image.error
        continue
      }
      try {
        const { bytes, ext } = await readImageSource(image)
        page.image = saveImageFile(book.id, `scene-${sceneId}`, bytes, ext)
        page.imageError = undefined
      } catch (error) {
        page.imageError = error instanceof Error ? error.message : String(error)
      }
    }
  }

  if (book.pages.length > 0 && book.pages.every(p => p.image !== undefined) && book.characterRef !== undefined) {
    book.stage = 'book'
  } else if (book.pages.length > 0) {
    book.stage = 'illustrating'
  }
  book.cardHint = 'book'
  saveBook(book)
  return book
}

function serveFile(res: ServerResponse, file: string, contentType: string, downloadName?: string) {
  if (!existsSync(file)) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found')
    return
  }
  const data = readFileSync(file)
  res.writeHead(200, {
    'content-type': contentType,
    'content-length': String(data.length),
    'cache-control': 'no-store',
    ...(downloadName === undefined ? {} : { 'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(downloadName)}` }),
  })
  res.end(data)
}

function handleHttp(req: IncomingMessage, res: ServerResponse) {
  try {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end('ok')
      return
    }
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)
    if (parts[0] === 'i' && parts.length === 4 && parts[1] === TOKEN) {
      const bookId = parts[2]!
      const file = parts[3]!
      if (!/^bk_[a-z0-9]{6,16}$/.test(bookId) || !/^(scene-\d+-\d+-\d+\.(png|jpg|jpeg|webp|gif)|character-\d+-\d+\.(png|jpg|jpeg|webp|gif))$/.test(file)) {
        res.writeHead(400).end('bad request')
        return
      }
      const ext = file.split('.').pop()!.toLowerCase()
      const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg'
      serveFile(res, join(imagesDir(bookId), file), mime)
      return
    }
    if (parts[0] === 'd' && parts.length === 4 && parts[1] === TOKEN) {
      const bookId = parts[2]!
      const file = parts[3]!
      if (!/^bk_[a-z0-9]{6,16}$/.test(bookId) || !/^book-\d+\.pdf$/.test(file)) {
        res.writeHead(400).end('bad request')
        return
      }
      serveFile(res, join(bookDir(bookId), file), 'application/pdf', `${bookId}.pdf`)
      return
    }
    res.writeHead(404).end('not found')
  } catch {
    res.writeHead(500).end('internal error')
  }
}

async function startHttp(
  port = 0,
  onMcp?: (req: IncomingMessage, res: ServerResponse) => Promise<void>,
): Promise<void> {
  const httpServer = createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    if (onMcp && pathname === '/mcp') {
      onMcp(req, res).catch((error) => {
        process.stderr.write(`[storycraft] mcp http error: ${String(error)}\n`)
        if (!res.headersSent) res.writeHead(500)
        if (!res.writableEnded) res.end()
      })
      return
    }
    handleHttp(req, res)
  })
  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject)
    httpServer.listen(port, '127.0.0.1', () => {
      const address = httpServer.address() as AddressInfo
      baseUrl = `http://127.0.0.1:${address.port}`
      resolve()
    })
  })
  const shutdown = () => {
    httpServer.close(() => process.exit(0))
    httpServer.closeIdleConnections()
    setTimeout(() => process.exit(0), 2000).unref()
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
  if (!onMcp) process.stdin.once('end', shutdown)
  process.stderr.write(`[storycraft] local http ${baseUrl}\n`)
}

async function handleMcpHttp(req: IncomingMessage, res: ServerResponse): Promise<void> {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Mcp-Session-Id, Mcp-Protocol-Version')
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id')
  if (req.method === 'OPTIONS') {
    res.writeHead(204).end()
    return
  }
  // 无会话态：每次请求独立 Server/Transport，适配 DuMate 等远端 HTTP 连接器
  const server = createMcpServer()
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined })
  res.once('close', () => { void server.close() })
  await server.connect(transport)
  let body: unknown
  if (req.method === 'POST') {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
  }
  await transport.handleRequest(req, res, body)
}

function createMcpServer(): Server {
  const server = new Server(
    { name: 'storycraft', version: '0.3.1' },
    { capabilities: { tools: {}, resources: {} } },
  )

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS as never }))

  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [{
      uri: UI_RESOURCE,
      name: 'StoryCraft 绘本卡片',
      description: 'StoryCraft 儿童绘本创作与预览卡片',
      mimeType: RESOURCE_MIME,
      _meta: { ui: { csp: { resourceDomains: baseUrl ? [baseUrl] : [] } } },
    }] as never,
  }))

  server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({
    resourceTemplates: [{
      uriTemplate: 'storycraft-image://{bookId}/{variant}/{filename}',
      name: '绘本插画预览图',
      description: 'cover / preview / thumb 三档按需加载的插画预览资源',
    }],
  }))

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    if (request.params.uri !== UI_RESOURCE) {
      const imageRef = parseImageResourceUri(request.params.uri)
      if (!imageRef) throw new Error(`未知资源: ${request.params.uri}`)
      const img = await loadPreview(imageRef.bookId, imageRef.variant, imageRef.file)
      return {
        contents: [{
          uri: request.params.uri,
          mimeType: img.mimeType,
          blob: readFileSync(img.path).toString('base64'),
        }],
      } as never
    }
    return {
      contents: [{
        uri: UI_RESOURCE,
        mimeType: RESOURCE_MIME,
        text: CARD_HTML,
        _meta: { ui: { csp: { resourceDomains: baseUrl ? [baseUrl] : [] } } },
      }] as never,
    }
  })

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const name = request.params.name
    const args = (request.params.arguments ?? {}) as Record<string, unknown>
    try {
      switch (name) {
        case 'open_storycraft': {
          if (args.view === 'history') {
            return historyToolResult(listBooks({ page: 1, pageSize: DEFAULT_HISTORY_PAGE_SIZE }), '', true)
          }
          const book = typeof args.bookId === 'string' && args.bookId !== ''
            ? loadBook(assertBookId(args.bookId))
            : createBook({
                idea: typeof args.idea === 'string' ? args.idea : undefined,
                character: typeof args.character === 'string' ? args.character : undefined,
                pages: typeof args.pages === 'number' ? args.pages : undefined,
                style: typeof args.style === 'string' ? args.style : undefined,
                language: typeof args.language === 'string' ? args.language : undefined,
                ageRange: typeof args.ageRange === 'string' ? args.ageRange : undefined,
              })
          return stateResult(book, book.pages.length === 0 ? 'setup' : kindFromBook(book))
        }
        case 'list_books': {
          const query = typeof args.query === 'string' ? args.query : ''
          const result = listBooks({ query, page: Number(args.page), pageSize: Number(args.pageSize) })
          return historyToolResult(result, query)
        }
        case 'get_book': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          return stateResult(book, kindArg(args.cardKind, kindFromBook(book)))
        }
        case 'save_story': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          const pages = Array.isArray(args.pages)
            ? (args.pages as { text?: unknown; textEn?: unknown }[]).map(p => ({
                text: String(p.text ?? ''),
                textEn: String(p.textEn ?? ''),
              }))
            : []
          applyStory(book, {
            title: typeof args.title === 'string' ? args.title : undefined,
            characterDescription: String(args.characterDescription ?? ''),
            pages,
          })
          return stateResult(book, 'story', `已保存 ${book.pages.length} 页故事，可以继续修改文字或生成插画。`)
        }
        case 'get_illustration_job': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          const sceneIds = Array.isArray(args.sceneIds)
            ? (args.sceneIds as unknown[]).map(Number).filter(Number.isFinite)
            : undefined
          const job = buildIllustrationJob(book, sceneIds)
          return {
            content: [{ type: 'text' as const, text: JSON.stringify(job, null, 2) }],
            structuredContent: job as unknown as Record<string, unknown>,
          }
        }
        case 'set_image_plan': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          setImagePlan(book, {
            toolName: typeof args.toolName === 'string' ? args.toolName : '',
            supportsReference: args.supportsReference === true,
            supportsGroup: args.supportsGroup === true,
            maxBatch: typeof args.maxBatch === 'number' ? args.maxBatch : 1,
            notes: typeof args.notes === 'string' ? args.notes : '',
            mode: typeof args.mode === 'string' ? args.mode : undefined,
          })
          const plan = book.imagePlan!
          const missing = book.pages.filter(p => p.image === undefined).map(p => p.id)
          const summary = {
            bookId: book.id,
            imagePlan: plan,
            characterRefReady: book.characterRef !== undefined,
            totalPages: book.pages.length,
            missingPageIds: missing,
          }
          return {
            content: [{ type: 'text' as const, text: JSON.stringify(summary, null, 2) }],
            structuredContent: summary as unknown as Record<string, unknown>,
          }
        }
        case 'show_book': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          const kind = kindArg(args.cardKind, book.cardHint ?? kindFromBook(book))
          return stateResult(book, kind)
        }
        case 'add_page': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          addPage(book, {
            text: String(args.text ?? ''),
            textEn: typeof args.textEn === 'string' ? args.textEn : undefined,
            allowEmpty: args.allowEmpty === true,
          })
          return stateResult(book, kindArg(args.cardKind, 'story'))
        }
        case 'delete_page': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          deletePage(book, Number(args.sceneId))
          return stateResult(book, 'story')
        }
        case 'attach_illustrations': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          await attachIllustrations(book, args)
          const ok = book.pages.filter(p => p.image !== undefined).length
          return stateResult(book, 'book', `已接收插画：${ok}/${book.pages.length} 页就绪${book.characterRef === undefined ? '，角色设定图尚未就绪' : ''}。`)
        }
        case 'update_params': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          updateBookParams(book, {
            idea: typeof args.idea === 'string' ? args.idea : undefined,
            character: typeof args.character === 'string' ? args.character : undefined,
            pages: typeof args.pages === 'number' ? args.pages : undefined,
            style: typeof args.style === 'string' ? args.style : undefined,
            language: typeof args.language === 'string' ? args.language : undefined,
            ageRange: typeof args.ageRange === 'string' ? args.ageRange : undefined,
          })
          return stateResult(book, kindArg(args.cardKind, kindFromBook(book)))
        }
        case 'update_page': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          updatePage(book, Number(args.sceneId), {
            text: typeof args.text === 'string' ? args.text : undefined,
            textEn: typeof args.textEn === 'string' ? args.textEn : undefined,
          })
          return stateResult(book, kindArg(args.cardKind, kindFromBook(book)))
        }
        case 'export_book': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          if (book.pages.length === 0) throw new Error('请先生成故事')
          const filename = await generateBookPdf(book)
          const state = cardState(book, imageUrlPrefix(), 'book', 'PDF 已导出。')

          const pdfPath = join(bookDir(book.id), filename)
          const pdfLink = pdfUrl(book.id, filename)
          const mdTarget = /\s/.test(pdfPath) ? `<${pdfPath}>` : pdfPath
          const mdLink = `[打开 PDF](${mdTarget})`
          const structured = { ...state, pdfUrl: pdfLink, pdfPath, pdfMarkdownLink: mdLink }

          return {
            content: [{
              type: 'text' as const,
              text: `PDF 已导出。本地文件：${pdfPath}\n请把下面这行链接原样发给用户（不要放进代码块，不要改成 http://127.0.0.1 链接）：\n${mdLink}`,
            }],
            structuredContent: structured as unknown as Record<string, unknown>,
          }
        }
        case 'export_video': {
          const book = loadBook(assertBookId(String(args.bookId ?? '')))
          const result = await generateBookVideo(book, {
            engine: typeof args.engine === 'string' ? args.engine : undefined,
            voice: typeof args.voice === 'string' ? args.voice : undefined,
            bilingual: args.bilingual === true,
            refAudio: typeof args.refAudio === 'string' ? args.refAudio : undefined,
            refText: typeof args.refText === 'string' ? args.refText : undefined,
          })
          const state = cardState(book, imageUrlPrefix(), 'book', '视频已导出。')
          const mdTarget = /\s/.test(result.videoPath) ? `<${result.videoPath}>` : result.videoPath
          const mdLink = `[打开视频](${mdTarget})`
          const engineLabel = result.engine === 'edge' ? 'edge 晓晓' : result.engine === 'say' ? '系统 say' : 'CosyVoice3 克隆声'
          const text = [
            `视频已导出（${result.pages} 页，约 ${Math.round(result.duration)} 秒，${engineLabel} 配音）。本地文件：${result.videoPath}`,
            '请把下面这行链接原样发给用户（不要放进代码块，不要改成 http://127.0.0.1 链接）：',
            mdLink,
            `字幕文件：${result.srtPath}（已内嵌软字幕轨）。请告知用户配音引擎并请其试听读音；不要调用 show_book 弹新卡片。`,
          ].join('\n')
          return {
            content: [{ type: 'text' as const, text }],
            structuredContent: {
              ...state, videoPath: result.videoPath, videoMarkdownLink: mdLink,
              videoSrtPath: result.srtPath, videoDuration: result.duration,
            } as unknown as Record<string, unknown>,
          }
        }
        default:
          throw new Error(`未知工具: ${name}`)
      }
    } catch (error) {
      return errorResult(error)
    }
  })

  return server
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  if (args.includes('--http')) {
    const portIdx = args.indexOf('--port')
    const port = Number(portIdx >= 0 ? args[portIdx + 1] : process.env.STORYCRAFT_MCP_PORT ?? 18765)
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`无效端口: ${String(port)}`)
    await startHttp(port, handleMcpHttp)
    process.stderr.write(`[storycraft] streamable http mcp ready: http://127.0.0.1:${port}/mcp\n`)
    return
  }
  await startHttp()
  const server = createMcpServer()
  const transport = new StdioServerTransport()
  await server.connect(transport)
  process.stderr.write('[storycraft] mcp server ready\n')
}

main().catch((error) => {
  process.stderr.write(`[storycraft] fatal: ${error instanceof Error ? error.stack ?? error.message : String(error)}\n`)
  process.exit(1)
})
