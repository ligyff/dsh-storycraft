import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { bookDir, imagesDir } from './store.ts'
import type { Book } from './types.ts'

const FONT_CANDIDATES = [
  process.env.STORYCRAFT_FONT?.trim(),
  '/System/Library/Fonts/Supplemental/Arial Unicode.ttf',
  '/Library/Fonts/Arial Unicode.ttf',
  'C:/Windows/Fonts/arialuni.ttf',
  '/usr/share/fonts/truetype/arial/arialuni.ttf',
  '/usr/share/fonts/truetype/noto/NotoSansSC-Regular.ttf',
].filter((value): value is string => Boolean(value))

const PAGE_W = 600
const PAGE_H = 800
const MARGIN = 40

interface Fonts {
  chinese: PDFFont
  english: PDFFont
  unicode: boolean
}

function loadFontBytes(): Buffer | undefined {
  for (const candidate of FONT_CANDIDATES) {
    try {
      if (existsSync(candidate)) return readFileSync(candidate)
    } catch {
      // try next candidate
    }
  }
  return undefined
}

async function setupFonts(doc: PDFDocument): Promise<Fonts> {
  doc.registerFontkit(fontkit)
  const bytes = loadFontBytes()
  if (bytes !== undefined) {
    try {
      const font = await doc.embedFont(bytes, { subset: true })
      return { chinese: font, english: font, unicode: true }
    } catch {
      // fall through to standard font
    }
  }
  const helvetica = await doc.embedFont(StandardFonts.Helvetica)
  return { chinese: helvetica, english: helvetica, unicode: false }
}

function safeText(text: string, unicode: boolean): string {
  if (unicode) return text
  return text.replace(/[^\x20-\x7E\n]/g, '?')
}

function tokenize(text: string): string[] {
  return text.match(/[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]|[A-Za-z0-9'’\-]+|\s+|./gu) ?? []
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number, unicode: boolean): string[] {
  const lines: string[] = []
  for (const paragraph of safeText(text, unicode).split(/\r?\n/)) {
    let line = ''
    for (const token of tokenize(paragraph)) {
      if (token === '\n') {
        lines.push(line.trimEnd())
        line = ''
        continue
      }
      const candidate = line + token
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth || line === '') {
        line = candidate
      } else {
        lines.push(line.trimEnd())
        line = token.trimStart()
      }
    }
    lines.push(line.trimEnd())
  }
  return lines.filter((line, i) => line !== '' || i === 0)
}

async function embedImage(doc: PDFDocument, bookId: string, file: string | undefined): Promise<PDFImage | undefined> {
  if (file === undefined) return undefined
  const full = join(imagesDir(bookId), file)
  if (!existsSync(full)) return undefined
  try {
    const bytes = readFileSync(full)
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return await doc.embedPng(bytes)
    if (bytes[0] === 0xFF && bytes[1] === 0xD8) return await doc.embedJpg(bytes)
  } catch {
    // unsupported image: skip in PDF
  }
  return undefined
}

function drawImage(page: PDFPage, image: PDFImage, boxX: number, boxY: number, boxW: number, boxH: number): { x: number; y: number; w: number; h: number } {
  const scale = Math.min(boxW / image.width, boxH / image.height)
  const w = image.width * scale
  const h = image.height * scale
  const x = boxX + (boxW - w) / 2
  const y = boxY + (boxH - h)
  page.drawImage(image, { x, y, width: w, height: h })
  return { x, y, w, h }
}

export async function generateBookPdf(book: Book): Promise<string> {
  const doc = await PDFDocument.create()
  doc.setTitle(book.title || 'StoryCraft 绘本')
  doc.setAuthor('StoryCraft')
  doc.setCreator('StoryCraft MCP Apps')
  const fonts = await setupFonts(doc)
  const ink = rgb(0.16, 0.2, 0.24)
  const soft = rgb(0.42, 0.46, 0.5)

  // Cover
  const cover = doc.addPage([PAGE_W, PAGE_H])
  let y = 640
  const title = book.title || book.character || '我的绘本'
  for (const line of wrapText(title, fonts.chinese, 30, PAGE_W - MARGIN * 2, fonts.unicode)) {
    const width = fonts.chinese.widthOfTextAtSize(line, 30)
    cover.drawText(line, { x: (PAGE_W - width) / 2, y, size: 30, font: fonts.chinese, color: ink })
    y -= 42
  }
  const ageLine = safeText(`适合 ${book.ageRange || '3-5岁'} 阅读`, fonts.unicode)
  const ageWidth = fonts.chinese.widthOfTextAtSize(ageLine, 14)
  cover.drawText(ageLine, { x: (PAGE_W - ageWidth) / 2, y: Math.max(540, y - 6), size: 14, font: fonts.chinese, color: soft })
  cover.drawText('StoryCraft', { x: MARGIN, y: 70, size: 12, font: fonts.english, color: soft })
  if (book.characterRef !== undefined) {
    const refFile = book.characterRef
    const image = await embedImage(doc, book.id, refFile)
    if (image !== undefined) drawImage(cover, image, 150, 220, 300, 300)
  }

  // Story pages
  for (const [index, pageData] of book.pages.entries()) {
    const page = doc.addPage([PAGE_W, PAGE_H])
    let top = PAGE_H - MARGIN
    const image = await embedImage(doc, book.id, pageData.image)
    if (image !== undefined) {
      const drawn = drawImage(page, image, MARGIN, top - 420, PAGE_W - MARGIN * 2, 420)
      top = drawn.y - 26
    } else {
      top -= 20
    }

    let size = 19
    let leading = 27
    let lines = wrapText(pageData.text, fonts.chinese, size, PAGE_W - MARGIN * 2, fonts.unicode)
    const enLines = book.language === '中文' || pageData.textEn === ''
      ? []
      : wrapText(pageData.textEn, fonts.english, 13, PAGE_W - MARGIN * 2, fonts.unicode)

    const needed = lines.length * leading + 12 + enLines.length * 18
    if (top - needed < 52) {
      size = 16
      leading = 23
      lines = wrapText(pageData.text, fonts.chinese, size, PAGE_W - MARGIN * 2, fonts.unicode)
    }

    for (const line of lines) {
      if (top < 48) break
      page.drawText(line, { x: MARGIN, y: top, size, font: fonts.chinese, color: ink })
      top -= leading
    }
    if (enLines.length > 0) {
      top -= 4
      for (const line of enLines) {
        if (top < 42) break
        page.drawText(line, { x: MARGIN, y: top, size: 13, font: fonts.english, color: soft })
        top -= 18
      }
    }
    const pageNumber = `${index + 1} / ${book.pages.length}`
    const numWidth = fonts.english.widthOfTextAtSize(pageNumber, 11)
    page.drawText(pageNumber, { x: (PAGE_W - numWidth) / 2, y: 24, size: 11, font: fonts.english, color: soft })
  }

  const bytes = await doc.save()
  const filename = `book-${Date.now()}.pdf`
  writeFileSync(join(bookDir(book.id), filename), bytes)
  return filename
}
