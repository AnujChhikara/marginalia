import Link from 'next/link'
import { BookMenu } from './BookMenu'

export type BookCardData = {
  id: string
  title: string
  progressPct: number
  coverUrl: string | null
}

export function BookCard({ book }: { book: BookCardData }) {
  return (
    <div className="group relative flex flex-col gap-2">
      <BookMenu id={book.id} title={book.title} />
      <Link
        href={`/read/${book.id}`}
        className="flex flex-col gap-2 focus:outline-none"
      >
        <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-zinc-200 shadow-sm ring-1 ring-black/5 transition-transform duration-200 group-hover:-translate-y-1 group-hover:shadow-md dark:bg-zinc-800">
        {book.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={book.coverUrl}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="text-4xl font-semibold text-zinc-400 dark:text-zinc-500">
              {book.title.charAt(0).toUpperCase()}
            </span>
          </div>
        )}
        {book.progressPct > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/10">
            <div
              className="h-full bg-zinc-900/70 dark:bg-zinc-100/70"
              style={{ width: `${book.progressPct}%` }}
            />
          </div>
        )}
      </div>
        <span className="line-clamp-2 text-sm text-zinc-700 dark:text-zinc-300">
          {book.title}
        </span>
      </Link>
    </div>
  )
}
