import { notFound } from 'next/navigation'
import { and, eq } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books } from '@/lib/db/schema'
import { presignGet } from '@/lib/r2'
import { Reader } from '@/components/reader/Reader'

export default async function ReadPage({
  params,
}: {
  params: Promise<{ bookId: string }>
}) {
  const { bookId } = await params
  const session = await auth()
  const userId = session!.user.id

  const [book] = await db
    .select()
    .from(books)
    .where(and(eq(books.id, bookId), eq(books.userId, userId)))

  if (!book) notFound()

  await db
    .update(books)
    .set({ lastOpenedAt: new Date() })
    .where(and(eq(books.id, book.id), eq(books.userId, userId)))

  const fileUrl = await presignGet(book.r2Key)

  return (
    <Reader
      fileUrl={fileUrl}
      bookId={book.id}
      title={book.title}
      pageCount={book.pageCount ?? 0}
      initialPage={book.lastPage}
    />
  )
}
