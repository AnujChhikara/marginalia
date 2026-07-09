export const MAX_FILE_BYTES = 50 * 1024 * 1024 // 50 MB per file
export const MAX_USER_BYTES = 2 * 1024 * 1024 * 1024 // 2 GB per user

export const THEMES = ['native', 'sepia', 'dark', 'grayscale'] as const
export type Theme = (typeof THEMES)[number]

export const PAGE_LAYOUTS = ['single', 'continuous'] as const
export type PageLayout = (typeof PAGE_LAYOUTS)[number]

export type Preferences = {
  theme: Theme
  brightness: number
  marginPct: number
  zoom: number
  pageLayout: PageLayout
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'native',
  brightness: 100,
  marginPct: 8,
  zoom: 100,
  pageLayout: 'single',
}
