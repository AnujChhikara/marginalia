import { BookCard, type BookCardData } from './BookCard'

export function LibraryGrid({ books }: { books: BookCardData[] }) {
  return (
    <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4">
      {books.map((book) => (
        <BookCard key={book.id} book={book} />
      ))}
    </div>
  )
}
