import { z } from 'zod'
import { THEMES, PAGE_LAYOUTS } from './constants'

export const uploadUrlInput = z.object({
  filename: z.string().min(1).max(300),
  contentType: z.literal('application/pdf'),
  sizeBytes: z.number().int().positive(),
})

export const createBookInput = z.object({
  title: z.string().min(1).max(300),
  author: z.string().max(300).optional(),
  r2Key: z.string().min(1),
  thumbKey: z.string().optional(),
  pageCount: z.number().int().positive().optional(),
  sizeBytes: z.number().int().positive(),
})

export const renameInput = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(300),
})

export const progressInput = z.object({
  id: z.string().uuid(),
  lastPage: z.number().int().positive(),
  progressPct: z.number().int().min(0).max(100),
})

export const preferencesInput = z.object({
  theme: z.enum(THEMES),
  brightness: z.number().int().min(50).max(120),
  marginPct: z.number().int().min(0).max(20),
  zoom: z.number().int().min(60).max(200),
  pageLayout: z.enum(PAGE_LAYOUTS),
})
