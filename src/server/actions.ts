'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books } from '@/lib/db/schema'
import { createBookInput } from '@/lib/validation'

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
