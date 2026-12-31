export interface BookPage {
  id: number
  text: string
  textEn: string
  image?: string
  imageError?: string
}

export type BookStage = 'setup' | 'story' | 'illustrating' | 'book'
export type CardKind = 'setup' | 'story' | 'plan' | 'book' | 'history'

export interface ImagePlan {
  toolName: string
  supportsReference: boolean
  supportsGroup: boolean
  maxBatch: number
  notes: string
  useCharacterRef: boolean
  mode: 'single' | 'group'
}

export interface Book {
  id: string
  title: string
  idea: string
  character: string
  pagesRequested: number
  style: string
  language: string
  ageRange: string
  characterDescription: string
  characterRef?: string
  characterRefError?: string
  pages: BookPage[]
  stage: BookStage
  imagePlan?: ImagePlan
  cardHint?: CardKind
  createdAt: string
  updatedAt: string
}

export interface BookSummary {
  id: string
  title: string
  idea: string
  character: string
  style: string
  language: string
  ageRange: string
  stage: BookStage
  totalPages: number
  illustratedPages: number
  coverFile?: string
  coverUrl?: string
  coverResourceUri?: string
  createdAt: string
  updatedAt: string
}

export interface BookListResult {
  books: BookSummary[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface CardPage {
  id: number
  text: string
  textEn: string
  imageUrl?: string
  imageResourceUri?: string
  thumbResourceUri?: string
  imageError?: string
}

export interface CardState {
  view: 'storycraft'
  cardKind: CardKind
  bookId: string
  title: string
  idea: string
  character: string
  requestedPages: number
  style: string
  language: string
  ageRange: string
  writingGuide?: string
  characterDescription: string
  hasCharacterRef: boolean
  characterRefUrl?: string
  characterRefError?: string
  pages: CardPage[]
  stage: BookStage
  imagePlan?: ImagePlan
  pdfUrl?: string
  outputDir: string
  updatedAt: string
  notice?: string
  books?: BookSummary[]
  total?: number
  page?: number
  pageSize?: number
  totalPages?: number
  query?: string
}

export interface IllustrationPrompt {
  sceneId: number
  prompt: string
  size: string
}

export interface IllustrationJob {
  bookId: string
  style: string
  plan: ImagePlan
  characterPrompt?: IllustrationPrompt
  characterRefPath?: string
  prompts: IllustrationPrompt[]
  groupPrompt?: string
  hasCharacterRef: boolean
}

export interface ImageInput {
  sceneId?: number
  url?: string
  path?: string
  dataUrl?: string
  error?: string
}
