import { books, userPreferences } from './schema'

test('books table exposes required columns', () => {
  const cols = Object.keys(books)
  for (const c of ['id', 'userId', 'title', 'r2Key', 'sizeBytes', 'lastPage', 'progressPct']) {
    expect(cols).toContain(c)
  }
})

test('user_preferences table exposes theme', () => {
  expect(Object.keys(userPreferences)).toContain('theme')
})
