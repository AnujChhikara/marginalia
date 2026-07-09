'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books, userPreferences } from '@/lib/db/schema'
import { createBookInput, preferencesInput } from '@/lib/validation'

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

export async function savePreferences(raw: unknown) {
  const userId = await requireUserId()
  const input = preferencesInput.parse(raw)
  await db
    .insert(userPreferences)
    .values({ userId, ...input })
    .onConflictDoUpdate({ target: userPreferences.userId, set: input })
}
