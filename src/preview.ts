import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { BOOKS_ROOT } from './config.ts'

export type PreviewVariant = 'cover' | 'preview' | 'thumb'

const VARIANT_SPEC: Record<PreviewVariant, { width: number; quality: number }> = {
  cover: { width: 480, quality: 90 },
  preview: { width: 1200, quality: 90 },
  thumb: { width: 160, quality: 85 },
}

const BOOK_ID_RE = /^bk_[a-z0-9]{6,16}$/
const IMAGE_FILE_RE = /^(scene-\d+-\d+-\d+\.(png|jpg|jpeg|webp|gif)|character-\d+-\d+\.(png|jpg|jpeg|webp|gif))$/
const RESOURCE_PREFIX = 'storycraft-image://'

export function imageResourceUri(bookId: string, variant: PreviewVariant, file: string): string {
  return `${RESOURCE_PREFIX}${bookId}/${variant}/${encodeURIComponent(file)}`
}

export function parseImageResourceUri(uri: string): { bookId: string; variant: PreviewVariant; file: string } | undefined {
  if (!uri.startsWith(RESOURCE_PREFIX)) return undefined
  const parts = uri.slice(RESOURCE_PREFIX.length).split('/')
  if (parts.length !== 3) return undefined
  const [bookId, variant, rawFile] = parts as [string, string, string]
  if (!BOOK_ID_RE.test(bookId) || !(variant in VARIANT_SPEC)) return undefined
  let file = ''
  try { file = decodeURIComponent(rawFile) } catch { return undefined }
  if (!IMAGE_FILE_RE.test(file) || file.includes('..')) return undefined
  return { bookId, variant: variant as PreviewVariant, file }
}

export interface PreviewFile {
  path: string
  mimeType: string
}

const inflight = new Map<string, Promise<PreviewFile>>()
let cwebpBin: string | null | undefined

function resolveCwebp(): string | null {
  if (cwebpBin !== undefined) return cwebpBin
  cwebpBin = null
  for (const cmd of ['cwebp', '/opt/homebrew/bin/cwebp', '/usr/local/bin/cwebp']) {
    if (cmd.startsWith('/') && !existsSync(cmd)) continue
    const r = spawnSync(cmd, ['-version'], { stdio: 'ignore', timeout: 5_000 })
    if (!r.error && r.status === 0) { cwebpBin = cmd; break }
  }
  return cwebpBin
}

function sourceMime(file: string): string {
  const ext = file.split('.').pop()!.toLowerCase()
  if (ext === 'webp') return 'image/webp'
  if (ext === 'gif') return 'image/gif'
  if (ext === 'png') return 'image/png'
  return 'image/jpeg'
}

export function loadPreview(bookId: string, variant: PreviewVariant, file: string): Promise<PreviewFile> {
  const dir = join(BOOKS_ROOT, bookId)
  const src = join(dir, 'images', file)
  if (!BOOK_ID_RE.test(bookId) || !IMAGE_FILE_RE.test(file) || !existsSync(src) || !statSync(src).isFile()) {
    throw new Error(`插画不存在: ${bookId}/${file}`)
  }
  const key = `${bookId}/${variant}/${file}`
  const pending = inflight.get(key)
  if (pending) return pending
  const task = Promise.resolve().then(() => buildPreview(src, join(dir, 'previews'), variant, file))
    .finally(() => inflight.delete(key))
  inflight.set(key, task)
  return task
}

function buildPreview(src: string, previewDir: string, variant: PreviewVariant, file: string): PreviewFile {
  mkdirSync(previewDir, { recursive: true })
  const webpCache = join(previewDir, `${variant}-${file}.webp`)
  const jpgCache = join(previewDir, `${variant}-${file}.jpg`)
  const srcMtime = statSync(src).mtimeMs
  const fresh = (p: string) => existsSync(p) && statSync(p).size > 0 && statSync(p).mtimeMs >= srcMtime

  if (fresh(webpCache)) return { path: webpCache, mimeType: 'image/webp' }
  if (fresh(jpgCache)) return { path: jpgCache, mimeType: 'image/jpeg' }

  const spec = VARIANT_SPEC[variant]
  const cwebp = resolveCwebp()
  if (cwebp) {
    const tmp = `${webpCache}.tmp-${process.pid}-${Date.now()}.webp`
    try {
      const r = spawnSync(cwebp, ['-quiet', '-q', String(spec.quality), '-mt', '-resize', String(spec.width), '0', src, '-o', tmp], { timeout: 30_000 })
      if (!r.error && r.status === 0 && fresh(tmp)) {
        renameSync(tmp, webpCache)
        return { path: webpCache, mimeType: 'image/webp' }
      }
    } catch {
      // 落入 sips / 原图兜底
    } finally {
      rmSync(tmp, { force: true })
    }
  }

  if (existsSync('/usr/bin/sips')) {
    const tmp = `${jpgCache}.tmp-${process.pid}-${Date.now()}.jpg`
    try {
      const r = spawnSync('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '88', '--resampleWidth', String(spec.width), src, '--out', tmp], { timeout: 30_000 })
      if (!r.error && r.status === 0 && fresh(tmp)) {
        renameSync(tmp, jpgCache)
        return { path: jpgCache, mimeType: 'image/jpeg' }
      }
    } catch {
      // 落入原图兜底
    } finally {
      rmSync(tmp, { force: true })
    }
  }

  return { path: src, mimeType: sourceMime(file) }
}
