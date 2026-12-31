import { homedir } from 'node:os'
import { existsSync, renameSync } from 'node:fs'
import { join } from 'node:path'

function resolveDataRoot(): string {
  const envRoot = process.env.STORYCRAFT_HOME?.trim()
  if (envRoot) return envRoot

  const home = homedir()
  const current = join(home, '.storycraft')
  const legacy = join(home, '.dsh', 'storycraft')
  if (existsSync(legacy)) {
    try { renameSync(legacy, current) } catch {
      // 已被其他进程迁移，或目标目录已有新数据时保留现状。
    }
  }
  return !existsSync(current) && existsSync(legacy) ? legacy : current
}

export const DATA_ROOT = resolveDataRoot()

export const BOOKS_ROOT = join(DATA_ROOT, 'books')

export const STYLES: Record<string, string> = {
  漫画风: 'manga style, black and white, ink drawing, outlines, monochrome, suitable for kindle e-reader',
  动漫: 'anime style, colorful, vibrant, cel shading, Japanese animation style',
  中国风: 'Chinese style painting, traditional Chinese art, ink wash, elegant, oriental aesthetics',
  水墨画: 'ink wash painting, watercolor style, soft brush strokes, minimalist, artistic',
  古典: 'classical painting style, renaissance art, oil painting texture, museum quality',
  油画: 'oil painting, thick brush strokes, textured canvas, rich colors, classical art',
  水彩画: 'watercolor painting, soft colors, gentle brush strokes, light and airy',
  卡通: 'cartoon style, cute, colorful, simple shapes, child-friendly illustration',
}

export const DEFAULT_STYLE = '卡通'
export const DEFAULT_PAGES = 8
export const MIN_PAGES = 1
export const MAX_PAGES = 30
export const IMAGE_SIZE = '1024x1536'
export const CHARACTER_SIZE = '1024x1024'

export function styleDescription(style: string): string {
  return STYLES[style] ?? STYLES[DEFAULT_STYLE]!
}

export function clampPages(value: unknown, fallback = DEFAULT_PAGES): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(MIN_PAGES, Math.min(MAX_PAGES, Math.round(n)))
}

export const DEFAULT_AGE_RANGE = '3-5岁'

export const AGE_PRESETS = ['0-2岁', '3-5岁', '5-7岁', '7-10岁']

export function ageWritingGuide(ageRange: string): string {
  const a = ageRange.trim() || DEFAULT_AGE_RANGE
  if (/^(0-2|1-3|0–2|1–3|0~3|1-2)/.test(a)) {
    return `读者年龄 ${a}：每页 1 个极短句（约 10–20 字），多用拟声词和重复词，主题贴近吃饭、睡觉、动物叫声等日常认知；英文用 3–8 个单词的极短句。`
  }
  if (/^(3-5|2-4|3-4|3–5|3~5)/.test(a)) {
    return `读者年龄 ${a}：每页 1–2 句短句（约 20–40 字），语言简单易懂、有重复性元素、情节温馨连贯；英文用简单句，方便跟读。`
  }
  if (/^(5-7|5-6|6-8|5–7|5~7)/.test(a)) {
    return `读者年龄 ${a}：每页约 2 句（约 30–60 字），可有简单对话和明确的因果关系，情节有趣有起伏；英文句子自然完整，避免生僻词。`
  }
  if (/^(7-10|7-9|8-12|6-10|7–10|7~10)/.test(a)) {
    return `读者年龄 ${a}：每页 2–3 句（约 50–90 字），情节可有小转折和小寓意，角色性格更鲜明；英文句式可稍丰富但仍适合对应年龄段。`
  }
  return `读者年龄 ${a}：请严格按这个年龄段的词汇量、句子长度、注意力和理解能力来写，英文难度也同步匹配该年龄段。`
}
