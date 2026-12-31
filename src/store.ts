import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BOOKS_ROOT, DEFAULT_PAGES, DEFAULT_STYLE, clampPages } from './config.ts'
import type { Book, BookListResult, BookPage, BookStage, BookSummary, CardKind, CardState, IllustrationJob, IllustrationPrompt } from './types.ts'
import { CHARACTER_SIZE, DEFAULT_AGE_RANGE, IMAGE_SIZE, ageWritingGuide, styleDescription } from './config.ts'
import { imageResourceUri } from './preview.ts'

const BOOK_ID_PATTERN = /^bk_[a-z0-9]{6,16}$/

export function assertBookId(id: string): string {
  if (!BOOK_ID_PATTERN.test(id)) throw new Error('无效的 bookId')
  return id
}

export function newBookId(): string {
  return `bk_${randomBytes(6).toString('hex')}`
}

export function bookDir(id: string): string {
  return join(BOOKS_ROOT, assertBookId(id))
}

export function imagesDir(id: string): string {
  return join(bookDir(id), 'images')
}

export function bookFile(id: string): string {
  return join(bookDir(id), 'book.json')
}

export function loadBook(id: string): Book {
  const file = bookFile(id)
  if (!existsSync(file)) throw new Error(`找不到绘本 ${id}`)
  return JSON.parse(readFileSync(file, 'utf8')) as Book
}

export const DEFAULT_HISTORY_PAGE_SIZE = 12

export function listBooks(input: { query?: string; page?: number; pageSize?: number } = {}): BookListResult {
  const summaries: BookSummary[] = []
  if (existsSync(BOOKS_ROOT)) {
    for (const entry of readdirSync(BOOKS_ROOT, { withFileTypes: true })) {
      if (!entry.isDirectory() || !BOOK_ID_PATTERN.test(entry.name)) continue
      try {
        const raw = JSON.parse(readFileSync(join(BOOKS_ROOT, entry.name, 'book.json'), 'utf8')) as Partial<Book>
        const pages = Array.isArray(raw.pages) ? raw.pages : []
        const illustratedPages = pages.filter(p => typeof p?.image === 'string' && p.image !== '').length
        const firstPageImage = pages.find(p => typeof p?.image === 'string' && p.image !== '')?.image
        const coverFile = firstPageImage || (typeof raw.characterRef === 'string' && raw.characterRef !== '' ? raw.characterRef : undefined)
        const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : ''
        summaries.push({
          id: entry.name,
          title: typeof raw.title === 'string' ? raw.title : '',
          idea: typeof raw.idea === 'string' ? raw.idea : '',
          character: typeof raw.character === 'string' ? raw.character : '',
          style: typeof raw.style === 'string' ? raw.style : '',
          language: typeof raw.language === 'string' ? raw.language : '双语',
          ageRange: typeof raw.ageRange === 'string' ? raw.ageRange : '',
          stage: raw.stage ?? 'setup',
          totalPages: pages.length,
          illustratedPages,
          ...(coverFile === undefined ? {} : { coverFile }),
          createdAt,
          updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : createdAt,
        })
      } catch {
        // 跳过损坏或不完整的绘本目录，不影响其余历史记录展示。
      }
    }
  }

  const q = (input.query ?? '').trim().toLowerCase()
  const filtered = summaries
    .filter(b => q === '' || [b.title, b.idea, b.character].some(v => v.toLowerCase().includes(q)))
    .sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0) || a.id.localeCompare(b.id))

  const rawSize = Math.round(Number(input.pageSize) || DEFAULT_HISTORY_PAGE_SIZE)
  const pageSize = Math.max(1, Math.min(50, rawSize))
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(Math.max(1, Math.round(Number(input.page) || 1)), totalPages)
  const start = (page - 1) * pageSize

  return { books: filtered.slice(start, start + pageSize), total, page, pageSize, totalPages }
}
export function saveBook(book: Book): void {
  const dir = bookDir(book.id)
  mkdirSync(imagesDir(book.id), { recursive: true })
  book.updatedAt = new Date().toISOString()
  const tmp = `${bookFile(book.id)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  writeFileSync(tmp, JSON.stringify(book, null, 2), 'utf8')
  renameSync(tmp, bookFile(book.id))
}

export function createBook(input: {
  idea?: string
  character?: string
  pages?: number
  style?: string
  language?: string
  ageRange?: string
}): Book {
  const now = new Date().toISOString()
  const book: Book = {
    id: newBookId(),
    title: '',
    idea: input.idea?.trim() ?? '',
    character: input.character?.trim() ?? '',
    pagesRequested: clampPages(input.pages, DEFAULT_PAGES),
    style: input.style?.trim() || DEFAULT_STYLE,
    language: input.language === '中文' ? '中文' : '双语',
    ageRange: input.ageRange?.trim() || DEFAULT_AGE_RANGE,
    characterDescription: '',
    pages: [],
    stage: 'setup',
    createdAt: now,
    updatedAt: now,
  }
  saveBook(book)
  return book
}

export function updateBookParams(book: Book, patch: {
  idea?: string
  character?: string
  pages?: number
  style?: string
  language?: string
  ageRange?: string
  title?: string
}): Book {
  if (patch.idea !== undefined) book.idea = patch.idea.trim()
  if (patch.character !== undefined) book.character = patch.character.trim()
  if (patch.pages !== undefined) book.pagesRequested = clampPages(patch.pages, book.pagesRequested)
  if (patch.style !== undefined && patch.style.trim() !== '') book.style = patch.style.trim()
  if (patch.language !== undefined) book.language = patch.language === '中文' ? '中文' : '双语'
  if (patch.ageRange !== undefined && patch.ageRange.trim() !== '') book.ageRange = patch.ageRange.trim()
  if (patch.title !== undefined) book.title = patch.title.trim()
  if (book.pages.length === 0) book.stage = 'setup'
  saveBook(book)
  return book
}

export function applyStory(book: Book, input: {
  title?: string
  characterDescription: string
  pages: { text: string; textEn?: string }[]
}): Book {
  const cleaned = input.pages.map((p, i) => ({
    id: i + 1,
    text: String(p.text ?? '').trim(),
    textEn: String(p.textEn ?? '').trim(),
  }))
  if (cleaned.length === 0) throw new Error('故事至少需要 1 页')
  if (cleaned.length !== book.pagesRequested) {
    throw new Error(`页数不一致：设定为 ${book.pagesRequested} 页，实际收到 ${cleaned.length} 页`)
  }
  for (const [i, page] of cleaned.entries()) {
    if (page.text === '') throw new Error(`第 ${i + 1} 页缺少中文正文`)
    if (page.text.length > 400) throw new Error(`第 ${i + 1} 页中文正文过长（上限 400 字）`)
    if (page.textEn.length > 800) throw new Error(`第 ${i + 1} 页英文正文过长（上限 800 字符）`)
  }
  if (book.language === '中文') {
    for (const page of cleaned) page.textEn = ''
  } else {
    for (const [i, page] of cleaned.entries()) {
      if (page.textEn === '') throw new Error(`第 ${i + 1} 页缺少英文正文；如果只需要中文，请在卡片里把语言改成“仅中文”后重新生成`)
    }
  }
  const previous = new Map(book.pages.map(p => [p.id, p]))
  book.pages = cleaned.map((p) => {
    const old = previous.get(p.id)
    return {
      ...p,
      ...(old?.image !== undefined ? { image: old.image } : {}),
    }
  })
  book.characterDescription = String(input.characterDescription ?? '').trim()
  if (input.title !== undefined) book.title = input.title.trim()
  book.stage = book.pages.every(p => p.image !== undefined) && book.characterRef !== undefined ? 'book' : 'story'
  book.cardHint = 'story'
  saveBook(book)
  return book
}

export function updatePage(book: Book, sceneId: number, patch: { text?: string; textEn?: string }): Book {
  const page = book.pages.find(p => p.id === sceneId)
  if (page === undefined) throw new Error(`找不到第 ${sceneId} 页`)
  if (patch.text !== undefined) {
    const text = patch.text.trim()
    if (text === '') throw new Error('正文不能为空')
    if (text.length > 400) throw new Error('中文正文过长（上限 400 字）')
    page.text = text
  }
  if (patch.textEn !== undefined) {
    const textEn = patch.textEn.trim()
    if (textEn.length > 800) throw new Error('英文正文过长（上限 800 字符）')
    page.textEn = textEn
  }
  saveBook(book)
  return book
}

export function addPage(book: Book, input: { text: string; textEn?: string; allowEmpty?: boolean }): Book {
  const text = String(input.text ?? '').trim()
  if (text === '' && input.allowEmpty !== true) throw new Error('新增页面缺少中文正文')
  if (text.length > 400) throw new Error('中文正文过长（上限 400 字）')
  let textEn = String(input.textEn ?? '').trim()
  if (book.language === '中文') textEn = ''
  else if (textEn === '' && input.allowEmpty !== true) throw new Error('双语模式下新增页面需要英文正文')
  if (textEn.length > 800) throw new Error('英文正文过长（上限 800 字符）')
  const nextId = book.pages.reduce((max, p) => Math.max(max, p.id), 0) + 1
  book.pages.push({ id: nextId, text, textEn })
  book.pagesRequested = book.pages.length
  if (book.pages.length > 0 && book.stage === 'setup') book.stage = 'story'
  book.cardHint = 'story'
  saveBook(book)
  return book
}

export function deletePage(book: Book, sceneId: number): Book {
  if (book.pages.length <= 1) throw new Error('至少保留 1 页，不能删除最后一页')
  const index = book.pages.findIndex(p => p.id === sceneId)
  if (index < 0) throw new Error(`找不到第 ${sceneId} 页`)
  const remaining = book.pages.filter(p => p.id !== sceneId)
  book.pages = remaining.map((p, i) => ({ ...p, id: i + 1 }))
  book.pagesRequested = book.pages.length
  book.cardHint = 'story'
  saveBook(book)
  return book
}

export function defaultImagePlan(): NonNullable<Book['imagePlan']> {
  return { toolName: '', supportsReference: false, supportsGroup: false, maxBatch: 1, notes: '', useCharacterRef: false, mode: 'single' }
}

export function setImagePlan(book: Book, input: {
  toolName?: string
  supportsReference?: boolean
  supportsGroup?: boolean
  maxBatch?: number
  notes?: string
  mode?: string
}): Book {
  const supportsReference = input.supportsReference === true
  const supportsGroup = input.supportsGroup === true
  // 不支持组图时直接走逐页；角色一致性靠参考图保障，不需要用户勾选或确认。
  const mode: 'single' | 'group' = supportsGroup && input.mode !== 'single' ? 'group' : 'single'
  const useCharacterRef = supportsReference && mode === 'single'
  book.imagePlan = {
    toolName: String(input.toolName ?? '').trim(),
    supportsReference,
    supportsGroup,
    maxBatch: Math.max(1, Math.min(10, Math.round(Number(input.maxBatch) || 1))),
    notes: String(input.notes ?? '').trim(),
    useCharacterRef,
    mode,
  }
  if (book.pages.length > 0 && book.stage !== 'book') book.stage = 'story'
  saveBook(book)
  return book
}

export function buildIllustrationJob(book: Book, sceneIds?: number[]): IllustrationJob {
  if (book.pages.length === 0) throw new Error('请先生成故事')
  const plan = book.imagePlan ?? defaultImagePlan()
  const style = styleDescription(book.style)
  const character = book.characterDescription || `a cute ${book.character || 'character'} from a children's picture book`
  const chosen = sceneIds && sceneIds.length > 0 ? sceneIds : book.pages.map(p => p.id)
  const wanted = book.pages.filter(p => chosen.includes(p.id))
  if (wanted.length === 0) throw new Error('指定的页码不存在')
  const prompts: IllustrationPrompt[] = wanted.map(page => ({
    sceneId: page.id,
    size: IMAGE_SIZE,
    prompt: [
      "children's picture book illustration",
      `Character: ${character}`,
      `Story context (understand the scene from this, do NOT write this sentence into the image): ${page.textEn || page.text}`,
      `Text in image: include ONLY a tiny amount of core text — ${book.language === '中文' ? 'one short phrase of 2 to 6 Chinese characters or a short Chinese sound effect (e.g. 不要不要, 哗啦啦)' : 'one short core phrase of 1 to 4 words or a short sound effect'} from the story, small and naturally blended into the picture; never render the full story sentence or any paragraph, no large title banner, no big caption box at the top or bottom`,
      `Style: ${style}`,
      `target reader age: ${book.ageRange || DEFAULT_AGE_RANGE}, simple and clear composition, warm and bright, consistent character appearance across pages`,
    ].join('. '),
  }))
  const useCharacterRef = plan.useCharacterRef && plan.supportsReference
  let characterPrompt: IllustrationPrompt | undefined
  if (useCharacterRef && book.characterRef === undefined) {
    characterPrompt = {
      sceneId: 0,
      size: CHARACTER_SIZE,
      prompt: [
        "children's picture book character reference sheet",
        `Character: ${character}`,
        `Style: ${style}`,
        `full body, front view, neutral simple background, consistent character design, children's book character for age ${book.ageRange || DEFAULT_AGE_RANGE}`,
      ].join('. '),
    }
  }
  let characterRefPath: string | undefined
  if (book.characterRef !== undefined) {
    characterRefPath = join(imagesDir(book.id), book.characterRef)
  }
  return {
    bookId: book.id,
    style: book.style,
    plan,
    hasCharacterRef: book.characterRef !== undefined,
    ...(characterPrompt === undefined ? {} : { characterPrompt }),
    ...(characterRefPath === undefined ? {} : { characterRefPath }),
    prompts,
    ...(plan.mode === 'group' && plan.supportsGroup ? { groupPrompt: prompts.map(p => `[Scene ${p.sceneId}] ${p.prompt}`).join('\n') } : {}),
  }
}

export function cardState(book: Book, imageBaseUrl: string, cardKind: CardKind, notice?: string): CardState {
  const version = encodeURIComponent(book.updatedAt)
  const imageUrl = (file: string | undefined): string | undefined =>
    file === undefined ? undefined : `${imageBaseUrl}/${book.id}/${encodeURIComponent(file)}?v=${version}`
  const state: CardState = {
    view: 'storycraft',
    writingGuide: ageWritingGuide(book.ageRange || DEFAULT_AGE_RANGE),
    cardKind,
    bookId: book.id,
    title: book.title,
    idea: book.idea,
    character: book.character,
    requestedPages: book.pagesRequested,
    style: book.style,
    language: book.language,
    ageRange: book.ageRange || DEFAULT_AGE_RANGE,
    characterDescription: book.characterDescription,
    hasCharacterRef: book.characterRef !== undefined,
    pages: book.pages.map(p => ({
      id: p.id,
      text: p.text,
      textEn: p.textEn,
      ...(p.image === undefined ? {} : {
        imageUrl: imageUrl(p.image),
        imageResourceUri: imageResourceUri(book.id, 'preview', p.image),
        thumbResourceUri: imageResourceUri(book.id, 'thumb', p.image),
      }),
      ...(p.imageError === undefined ? {} : { imageError: p.imageError }),
    })),
    stage: book.stage,
    ...(book.imagePlan === undefined ? {} : { imagePlan: book.imagePlan }),
    outputDir: bookDir(book.id),
    updatedAt: book.updatedAt,
    ...(book.characterRef === undefined ? {} : { characterRefUrl: imageUrl(book.characterRef) }),
    ...(book.characterRefError === undefined ? {} : { characterRefError: book.characterRefError }),
    ...(notice === undefined ? {} : { notice }),
  }
  return state
}
