import { desc, eq, sql } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books } from '@/lib/db/schema'
import { presignGet } from '@/lib/r2'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { UploadDropzone } from '@/components/library/UploadDropzone'
import { LibraryGrid } from '@/components/library/LibraryGrid'

export default async function LibraryPage() {
  const session = await auth()
  const userId = session!.user.id

  const rows = await db
    .select()
    .from(books)
    .where(eq(books.userId, userId))
    .orderBy(sql`${books.lastOpenedAt} desc nulls last`, desc(books.createdAt))

  const items = await Promise.all(
    rows.map(async (b) => ({
      id: b.id,
      title: b.title,
      progressPct: b.progressPct,
      coverUrl: b.thumbKey ? await presignGet(b.thumbKey) : null,
    })),
  )

  return (
    <div className="min-h-full bg-zinc-50 dark:bg-black">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <h1 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Marginalia
        </h1>
        <div className="flex items-center gap-4">
          {session?.user?.name && (
            <span className="hidden text-sm text-zinc-500 sm:inline dark:text-zinc-400">
              {session.user.name}
            </span>
          )}
          <SignOutButton />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24">
        {items.length === 0 ? (
          <div className="mx-auto mt-16 max-w-lg">
            <p className="mb-6 text-center text-lg text-zinc-500 dark:text-zinc-400">
              Your shelf is quiet. Drop a PDF to begin.
            </p>
            <UploadDropzone />
          </div>
        ) : (
          <div className="mt-4 space-y-10">
            <UploadDropzone />
            <LibraryGrid books={items} />
          </div>
        )}
      </main>
    </div>
  )
}
