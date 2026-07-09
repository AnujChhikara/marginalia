'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books, userPreferences } from '@/lib/db/schema'
import { deleteObjects } from '@/lib/r2'
import {
  createBookInput,
  preferencesInput,
  progressInput,
  renameInput,
} from '@/lib/validation'

async function requireUserId() {
  const session = await auth()
  if (!session?.user?.id) throw new Error('unauthorized')
  return session.user.id
}

export async function createBook(raw: unknown) {
  const userId = await requireUserId()
  const input = createBookInput.parse(raw)
  const [row] = await db
    .insert(books)
    .values({ ...input, userId })
    .returning({ id: books.id })
  return row
}

export async function saveProgress(raw: unknown) {
  const userId = await requireUserId()
  const { id, lastPage, progressPct } = progressInput.parse(raw)
  await db
    .update(books)
    .set({ lastPage, progressPct, lastOpenedAt: new Date() })
    .where(and(eq(books.id, id), eq(books.userId, userId)))
}

export async function savePreferences(raw: unknown) {
  const userId = await requireUserId()
  const input = preferencesInput.parse(raw)
  await db
    .insert(userPreferences)
    .values({ userId, ...input })
    .onConflictDoUpdate({ target: userPreferences.userId, set: input })
}

export async function renameBook(raw: unknown) {
  const userId = await requireUserId()
  const { id, title } = renameInput.parse(raw)
  await db
    .update(books)
    .set({ title })
    .where(and(eq(books.id, id), eq(books.userId, userId)))
  revalidatePath('/library')
}

export async function deleteBook(raw: unknown) {
  const userId = await requireUserId()
  const { id } = z.object({ id: z.string().uuid() }).parse(raw)

  const [book] = await db
    .select({ r2Key: books.r2Key, thumbKey: books.thumbKey })
    .from(books)
    .where(and(eq(books.id, id), eq(books.userId, userId)))
  if (!book) throw new Error('not_found')

  await deleteObjects([book.r2Key, book.thumbKey].filter((k): k is string => !!k))
  await db.delete(books).where(and(eq(books.id, id), eq(books.userId, userId)))
  revalidatePath('/library')
}
