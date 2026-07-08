# Marginalia — Phase 0 + 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the core "Sanctuary" loop — sign in with Google, upload a PDF, see it on your shelf, and read it in a distraction-free themed reader that remembers where you left off.

**Architecture:** One full-stack **Next.js (App Router)** app on Vercel. Frontend = React Server Components + a client-side pdf.js reader. Backend = Next.js Route Handlers (`app/api/*`) and Server Actions — **no separate backend service**. Postgres (Neon) via Drizzle ORM holds users/books/preferences; PDF files live in Cloudflare R2, uploaded **directly from the browser via presigned URLs** and read via short-lived signed URLs.

**Tech Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS v4, Auth.js v5 (`next-auth@beta`) + `@auth/drizzle-adapter` (Google), Drizzle ORM + `drizzle-kit` + `@neondatabase/serverless`, Cloudflare R2 via `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, `pdfjs-dist`, `zod`, Vitest, pnpm.

## Global Constraints

- **Full-stack Next.js only** — all backend logic via Route Handlers / Server Actions. No separate server.
- **Calm-first UX** — the reading screen shows nothing but the page; controls auto-hide. Features hide until reached for.
- **Every file is private to its owner.** All book/preference queries filter by the signed-in `user.id`. Never trust a client-supplied user id.
- **Direct-to-R2 uploads** via presigned URLs (never proxy file bytes through a Route Handler — Vercel body limits).
- **Reliability over cleverness** — fixed-layout pdf.js rendering (works on every PDF). No reflow in this plan.
- **Limits:** per-file ≤ 50 MB; per-user storage ≤ 2 GB (enforced server-side at upload-url minting).
- Node 20+, pnpm. Env via `.env.local` (git-ignored); commit `.env.example`.

## File Structure

```
marginalia/
  drizzle.config.ts              # drizzle-kit config (schema path, Neon url)
  vitest.config.ts               # Vitest + path alias @/
  next.config.ts                 # pdfjs worker + serverExternalPackages
  .env.example / .env.local
  src/
    env.ts                       # zod-validated env (throws if missing)
    lib/
      db/schema.ts               # users/accounts/sessions/books/user_preferences tables
      db/index.ts                # drizzle client (Neon http)
      auth.ts                    # Auth.js config (Google + drizzle adapter)
      r2.ts                      # S3 client + presignPut/presignGet/deleteObject
      validation.ts              # zod schemas (createBook, renameBook, progress, prefs)
      progress.ts                # pure progress math (percent, clamp)
      constants.ts               # THEMES, limits
    server/actions.ts            # server actions: createBook, renameBook, deleteBook,
                                 #   saveProgress, savePreferences (all auth-scoped)
    app/
      layout.tsx  globals.css    # root layout, Tailwind, fonts
      page.tsx                   # landing -> redirects to /library if signed in
      api/auth/[...nextauth]/route.ts
      api/upload-url/route.ts    # POST -> presigned R2 PUT (quota-checked)
      library/page.tsx           # the shelf (RSC, protected)
      read/[bookId]/page.tsx     # reader shell (RSC, protected) -> <Reader/>
    components/
      auth/SignInButton.tsx  SignOutButton.tsx
      library/UploadDropzone.tsx  BookCard.tsx  LibraryGrid.tsx
      reader/Reader.tsx          # client: pdf.js canvas, page nav, chrome
      reader/ReaderChrome.tsx    # auto-hiding controls + progress bar
      reader/ThemeControls.tsx   # theme/brightness/margin/zoom popover
      reader/pdf.ts              # pdf.js loader + renderPage + renderThumbnail helpers
    middleware.ts                # protect /library and /read/*
    test/setup.ts
```

---

### Task 1: Project scaffold + tooling

**Files:**
- Create: whole repo skeleton, `vitest.config.ts`, `src/test/setup.ts`, `src/lib/progress.ts`, `src/lib/progress.test.ts`, `.env.example`
- Modify: `package.json`, `tsconfig.json`

**Interfaces:**
- Produces: `clampPercent(read:number, total:number): number` in `src/lib/progress.ts` — used by reader + shelf.

- [ ] **Step 1: Scaffold Next.js app**

Run (in `~/anuj/projects/marginalia`, which already has `.git`):
```bash
pnpm dlx create-next-app@latest . --ts --tailwind --app --src-dir --import-alias "@/*" --no-eslint --use-pnpm --yes
```
Expected: `src/app/` created, `pnpm dev` works.

- [ ] **Step 2: Add deps**

```bash
pnpm add next-auth@beta @auth/drizzle-adapter drizzle-orm @neondatabase/serverless @aws-sdk/client-s3 @aws-sdk/s3-request-presigner pdfjs-dist zod
pnpm add -D drizzle-kit vitest @vitejs/plugin-react vite-tsconfig-paths dotenv
```

- [ ] **Step 3: Vitest config + setup**

Create `vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: { environment: 'node', setupFiles: ['src/test/setup.ts'], globals: true },
})
```
Create `src/test/setup.ts` with `import 'dotenv/config'`. Add to `package.json` scripts: `"test": "vitest run"`, `"test:watch": "vitest"`, `"db:generate": "drizzle-kit generate"`, `"db:migrate": "drizzle-kit migrate"`.

- [ ] **Step 4: Write the failing test** — `src/lib/progress.test.ts`

```ts
import { clampPercent } from './progress'
test('percent is read/total rounded, clamped 0..100', () => {
  expect(clampPercent(0, 100)).toBe(0)
  expect(clampPercent(50, 100)).toBe(50)
  expect(clampPercent(3, 8)).toBe(38)          // 37.5 -> 38
  expect(clampPercent(200, 100)).toBe(100)     // clamp high
  expect(clampPercent(5, 0)).toBe(0)           // no divide-by-zero
})
```

- [ ] **Step 5: Run it — expect FAIL** (`pnpm test` → "clampPercent is not a function").

- [ ] **Step 6: Implement** — `src/lib/progress.ts`

```ts
export function clampPercent(read: number, total: number): number {
  if (!total || total <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((read / total) * 100)))
}
```

- [ ] **Step 7: Run — expect PASS.**

- [ ] **Step 8: `.env.example` + `.gitignore` check**

Create `.env.example`:
```
DATABASE_URL=postgres://user:pass@ep-xxx.neon.tech/marginalia?sslmode=require
AUTH_SECRET=generate-with-openssl-rand-base64-32
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=marginalia
```
Confirm `.gitignore` includes `.env*` and `!.env.example`.

- [ ] **Step 9: Commit**
```bash
git add -A && git commit -m "chore: scaffold Next.js app + tooling + progress helper"
```

---

### Task 2: Env validation + Database schema + Drizzle client

**Files:**
- Create: `src/env.ts`, `src/lib/db/schema.ts`, `src/lib/db/index.ts`, `drizzle.config.ts`, `src/lib/db/schema.test.ts`

**Interfaces:**
- Produces: `db` (drizzle client) from `src/lib/db/index.ts`; table objects `users, accounts, sessions, verificationTokens, books, userPreferences` from `schema.ts`.
- `books` columns: `id (uuid pk), userId (text→users.id), title (text), author (text?), format (text default 'pdf'), r2Key (text), thumbKey (text?), pageCount (int?), sizeBytes (int), createdAt, lastOpenedAt (timestamp?), lastPage (int default 1), progressPct (int default 0)`.
- `userPreferences`: `userId (pk→users.id), theme (text default 'native'), brightness (int default 100), marginPct (int default 8), zoom (int default 100), pageLayout (text default 'single')`.

- [ ] **Step 1: Env module** — `src/env.ts`

```ts
import { z } from 'zod'
const schema = z.object({
  DATABASE_URL: z.string().url(),
  AUTH_SECRET: z.string().min(1),
  AUTH_GOOGLE_ID: z.string().min(1),
  AUTH_GOOGLE_SECRET: z.string().min(1),
  R2_ACCOUNT_ID: z.string().min(1),
  R2_ACCESS_KEY_ID: z.string().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
  R2_BUCKET: z.string().min(1),
})
export const env = schema.parse(process.env)
```

- [ ] **Step 2: Schema** — `src/lib/db/schema.ts`

Include the four Auth.js tables (users, accounts, sessions, verificationTokens) per `@auth/drizzle-adapter` Postgres reference, plus:
```ts
import { pgTable, text, uuid, integer, timestamp } from 'drizzle-orm/pg-core'
// ...users defined above...
export const books = pgTable('books', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  author: text('author'),
  format: text('format').notNull().default('pdf'),
  r2Key: text('r2_key').notNull(),
  thumbKey: text('thumb_key'),
  pageCount: integer('page_count'),
  sizeBytes: integer('size_bytes').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  lastOpenedAt: timestamp('last_opened_at'),
  lastPage: integer('last_page').notNull().default(1),
  progressPct: integer('progress_pct').notNull().default(0),
})
export const userPreferences = pgTable('user_preferences', {
  userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  theme: text('theme').notNull().default('native'),
  brightness: integer('brightness').notNull().default(100),
  marginPct: integer('margin_pct').notNull().default(8),
  zoom: integer('zoom').notNull().default(100),
  pageLayout: text('page_layout').notNull().default('single'),
})
```

- [ ] **Step 3: Drizzle client** — `src/lib/db/index.ts`
```ts
import { drizzle } from 'drizzle-orm/neon-http'
import { neon } from '@neondatabase/serverless'
import { env } from '@/env'
import * as schema from './schema'
export const db = drizzle(neon(env.DATABASE_URL), { schema })
```

- [ ] **Step 4: `drizzle.config.ts`**
```ts
import { defineConfig } from 'drizzle-kit'
import 'dotenv/config'
export default defineConfig({
  schema: './src/lib/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL! },
})
```

- [ ] **Step 5: Provision Neon + migrate** (manual, one-time): create a Neon project, put its URL in `.env.local`, then:
```bash
pnpm db:generate && pnpm db:migrate
```
Expected: `drizzle/` migration created; tables exist in Neon.

- [ ] **Step 6: Schema smoke test** — `src/lib/db/schema.test.ts`
```ts
import { books, userPreferences } from './schema'
test('books table exposes required columns', () => {
  const cols = Object.keys(books)
  for (const c of ['id','userId','title','r2Key','sizeBytes','lastPage','progressPct']) expect(cols).toContain(c)
  expect(Object.keys(userPreferences)).toContain('theme')
})
```
Run → PASS.

- [ ] **Step 7: Commit**
```bash
git add -A && git commit -m "feat: env validation, Drizzle schema (books, preferences, auth), Neon client"
```

---

### Task 3: Google auth + protected routes

**Files:**
- Create: `src/lib/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/middleware.ts`, `src/components/auth/SignInButton.tsx`, `src/components/auth/SignOutButton.tsx`
- Modify: `src/app/page.tsx`

**Interfaces:**
- Produces: `auth()`, `signIn`, `signOut`, `handlers` from `src/lib/auth.ts`. `auth()` returns a session whose `session.user.id` is the DB user id (via adapter + session callback).

- [ ] **Step 1: Auth config** — `src/lib/auth.ts`
```ts
import NextAuth from 'next-auth'
import Google from 'next-auth/providers/google'
import { DrizzleAdapter } from '@auth/drizzle-adapter'
import { db } from '@/lib/db'
import { users, accounts, sessions, verificationTokens } from '@/lib/db/schema'
import { env } from '@/env'
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, { usersTable: users, accountsTable: accounts, sessionsTable: sessions, verificationTokensTable: verificationTokens }),
  providers: [Google({ clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET })],
  secret: env.AUTH_SECRET,
  session: { strategy: 'database' },
  callbacks: { session({ session, user }) { session.user.id = user.id; return session } },
})
```

- [ ] **Step 2: Route handler** — `src/app/api/auth/[...nextauth]/route.ts`
```ts
import { handlers } from '@/lib/auth'
export const { GET, POST } = handlers
```

- [ ] **Step 3: Middleware** — `src/middleware.ts`
```ts
export { auth as middleware } from '@/lib/auth'
export const config = { matcher: ['/library/:path*', '/read/:path*'] }
```
(Auth.js middleware redirects unauthenticated users to sign-in.)

- [ ] **Step 4: Sign-in / sign-out components** — server-action wrappers calling `signIn('google')` / `signOut()`. Landing `page.tsx`: if `await auth()` has a session → `redirect('/library')`, else render `<SignInButton/>`.

- [ ] **Step 5: Google OAuth creds** (manual): create an OAuth client in Google Cloud Console, authorized redirect `http://localhost:3000/api/auth/callback/google` (+ prod URL later). Put id/secret in `.env.local`. Generate `AUTH_SECRET` via `openssl rand -base64 32`.

- [ ] **Step 6: Verify** — `pnpm dev`, open `/library` → redirected to Google sign-in → after login, land on `/library`; a `users` row exists in Neon. Direct-hit `/read/x` while signed out → redirected.

- [ ] **Step 7: Commit**
```bash
git add -A && git commit -m "feat: Google auth (Auth.js + Drizzle adapter) + route protection"
```

---

### Task 4: R2 storage helpers

**Files:**
- Create: `src/lib/r2.ts`, `src/lib/r2.test.ts`, `src/lib/constants.ts`

**Interfaces:**
- Produces:
  - `r2` (S3Client configured for R2)
  - `presignPut(key: string, contentType: string, maxBytes: number): Promise<string>`
  - `presignGet(key: string): Promise<string>`
  - `deleteObjects(keys: string[]): Promise<void>`
  - `constants.ts`: `MAX_FILE_BYTES = 50*1024*1024`, `MAX_USER_BYTES = 2*1024*1024*1024`, `THEMES = ['native','sepia','dark','grayscale'] as const`.

- [ ] **Step 1: Constants** — `src/lib/constants.ts`
```ts
export const MAX_FILE_BYTES = 50 * 1024 * 1024
export const MAX_USER_BYTES = 2 * 1024 * 1024 * 1024
export const THEMES = ['native', 'sepia', 'dark', 'grayscale'] as const
export type Theme = (typeof THEMES)[number]
```

- [ ] **Step 2: R2 client + helpers** — `src/lib/r2.ts`
```ts
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectsCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { env } from '@/env'
export const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
})
export function presignPut(key: string, contentType: string) {
  return getSignedUrl(r2, new PutObjectCommand({ Bucket: env.R2_BUCKET, Key: key, ContentType: contentType }), { expiresIn: 300 })
}
export function presignGet(key: string) {
  return getSignedUrl(r2, new GetObjectCommand({ Bucket: env.R2_BUCKET, Key: key }), { expiresIn: 3600 })
}
export async function deleteObjects(keys: string[]) {
  if (!keys.length) return
  await r2.send(new DeleteObjectsCommand({ Bucket: env.R2_BUCKET, Delete: { Objects: keys.map(Key => ({ Key })) } }))
}
```

- [ ] **Step 3: Test presign shape** — `src/lib/r2.test.ts` (uses real env from `.env.local`; asserts URL structure, no network):
```ts
import { presignPut, presignGet } from './r2'
test('presignPut returns a signed https URL for the key', async () => {
  const url = await presignPut('u1/books/abc.pdf', 'application/pdf')
  expect(url).toMatch(/^https:\/\/.+r2\.cloudflarestorage\.com\/.*u1%2Fbooks%2Fabc\.pdf/)
  expect(url).toContain('X-Amz-Signature=')
})
test('presignGet is time-limited', async () => {
  const url = await presignGet('u1/books/abc.pdf')
  expect(url).toContain('X-Amz-Expires=3600')
})
```
Run → PASS (requires R2 creds in `.env.local`; create the R2 bucket first in the Cloudflare dashboard).

- [ ] **Step 4: Commit**
```bash
git add -A && git commit -m "feat: R2 storage client + presigned put/get/delete helpers"
```

---

### Task 5: Upload flow (presigned URL route + validation + createBook action + thumbnail)

**Files:**
- Create: `src/lib/validation.ts`, `src/app/api/upload-url/route.ts`, `src/server/actions.ts`, `src/components/reader/pdf.ts`, `src/components/library/UploadDropzone.tsx`
- Modify: `next.config.ts` (pdf.js worker)

**Interfaces:**
- Consumes: `presignPut`, `MAX_FILE_BYTES`, `MAX_USER_BYTES`, `db`, `auth`.
- Produces:
  - `POST /api/upload-url` body `{ filename, contentType, sizeBytes }` → `{ key, uploadUrl }` (401 if unauthed, 413 if over caps).
  - Server action `createBook(input: { title, r2Key, thumbKey?, pageCount, sizeBytes }): Promise<{ id }>`.
  - `pdf.ts`: `loadPdf(url|data): Promise<PDFDocumentProxy>`, `renderThumbnail(doc): Promise<Blob>` (page 1 → 320px-wide PNG), `extractTitle(doc, fallback): Promise<string>`.

- [ ] **Step 1: Validation schemas** — `src/lib/validation.ts`
```ts
import { z } from 'zod'
export const uploadUrlInput = z.object({
  filename: z.string().min(1).max(300),
  contentType: z.literal('application/pdf'),
  sizeBytes: z.number().int().positive(),
})
export const createBookInput = z.object({
  title: z.string().min(1).max(300),
  r2Key: z.string().min(1),
  thumbKey: z.string().optional(),
  pageCount: z.number().int().positive().optional(),
  sizeBytes: z.number().int().positive(),
})
export const renameInput = z.object({ id: z.string().uuid(), title: z.string().min(1).max(300) })
export const progressInput = z.object({ id: z.string().uuid(), lastPage: z.number().int().positive(), progressPct: z.number().int().min(0).max(100) })
```

- [ ] **Step 2: Write failing test for the quota guard** — `src/server/quota.test.ts`
```ts
import { withinQuota } from './quota'
test('rejects when existing + new exceeds cap', () => {
  expect(withinQuota(0, 10, 100)).toBe(true)
  expect(withinQuota(95, 10, 100)).toBe(false)
})
```

- [ ] **Step 3: Implement quota helper** — `src/server/quota.ts`
```ts
export function withinQuota(existingBytes: number, newBytes: number, cap: number): boolean {
  return existingBytes + newBytes <= cap
}
```
Run test → PASS.

- [ ] **Step 4: Upload-url route** — `src/app/api/upload-url/route.ts`
```ts
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books } from '@/lib/db/schema'
import { eq, sql } from 'drizzle-orm'
import { presignPut } from '@/lib/r2'
import { uploadUrlInput } from '@/lib/validation'
import { MAX_FILE_BYTES, MAX_USER_BYTES } from '@/lib/constants'
import { withinQuota } from '@/server/quota'
import { randomUUID } from 'crypto'
export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const parsed = uploadUrlInput.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  const { sizeBytes } = parsed.data
  if (sizeBytes > MAX_FILE_BYTES) return NextResponse.json({ error: 'file_too_large' }, { status: 413 })
  const [{ used }] = await db.select({ used: sql<number>`coalesce(sum(${books.sizeBytes}),0)` }).from(books).where(eq(books.userId, session.user.id))
  if (!withinQuota(Number(used), sizeBytes, MAX_USER_BYTES)) return NextResponse.json({ error: 'quota_exceeded' }, { status: 413 })
  const key = `${session.user.id}/books/${randomUUID()}.pdf`
  const uploadUrl = await presignPut(key, 'application/pdf')
  return NextResponse.json({ key, uploadUrl })
}
```

- [ ] **Step 5: pdf.js helpers** — `src/components/reader/pdf.ts` (client). Configure worker via `pdfjs-dist`; `renderThumbnail` renders page 1 to a canvas at 320px width and `canvas.toBlob('image/png')`; `extractTitle` reads `doc.getMetadata()` `info.Title`, falling back to the filename (sans `.pdf`). In `next.config.ts` add `serverExternalPackages: ['pdfjs-dist']` and copy/point the worker (`pdfjs-dist/build/pdf.worker.min.mjs`).

- [ ] **Step 6: createBook server action** — in `src/server/actions.ts`
```ts
'use server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books } from '@/lib/db/schema'
import { createBookInput } from '@/lib/validation'
export async function createBook(raw: unknown) {
  const session = await auth(); if (!session?.user?.id) throw new Error('unauthorized')
  const input = createBookInput.parse(raw)
  const [row] = await db.insert(books).values({ ...input, userId: session.user.id }).returning({ id: books.id })
  return row
}
```

- [ ] **Step 7: UploadDropzone (client)** — `src/components/library/UploadDropzone.tsx`. Flow: user drops a `.pdf` → read as ArrayBuffer → `loadPdf` → `extractTitle` + `pageCount` + `renderThumbnail` → `POST /api/upload-url` → `PUT` the file bytes to `uploadUrl` → `PUT` the thumbnail to its own presigned key (request a second upload-url with a `.png` variant, or upload the thumbnail via a `thumb` key derived from the book key) → call `createBook`. Show a calm progress state; on success `router.refresh()`.

- [ ] **Step 8: Verify** — sign in, drop a PDF; confirm the object appears in R2, a `books` row is created with `pageCount` and `thumbKey`, and a 60 MB file is rejected with a gentle message.

- [ ] **Step 9: Commit**
```bash
git add -A && git commit -m "feat: direct-to-R2 upload flow (presigned url, quota, thumbnail, createBook)"
```

---

### Task 6: Library shelf

**Files:**
- Create: `src/app/library/page.tsx`, `src/components/library/LibraryGrid.tsx`, `src/components/library/BookCard.tsx`

**Interfaces:**
- Consumes: `db`, `auth`, `presignGet` (for thumbnails), `clampPercent`.
- Produces: shelf UI listing the signed-in user's books, sorted by `lastOpenedAt` desc nulls last, then `createdAt` desc. Each `BookCard` links to `/read/[id]`.

- [ ] **Step 1: Shelf page (RSC)** — query `books` where `userId = session.user.id`, order as above; for each, `presignGet(thumbKey)` for the cover. Render `<UploadDropzone/>` + `<LibraryGrid books={...}/>`.
- [ ] **Step 2: BookCard** — cover image (or a generated placeholder using the title initial), title, and a thin progress bar (`progressPct`). Calm styling: generous spacing, soft shadow, hover lift.
- [ ] **Step 3: Empty state** — when no books, a warm "Your shelf is quiet. Drop a PDF to begin." with the dropzone front and center.
- [ ] **Step 4: Verify** — uploaded books show with covers + progress; sort updates after reading (Task 9).
- [ ] **Step 5: Commit**
```bash
git add -A && git commit -m "feat: library shelf (grid, book cards, progress, empty state)"
```

---

### Task 7: Reader core (pdf.js render + navigation + resume)

**Files:**
- Create: `src/app/read/[bookId]/page.tsx`, `src/components/reader/Reader.tsx`

**Interfaces:**
- Consumes: `db`, `auth`, `presignGet`, `loadPdf`, `renderPage`, `clampPercent`, `saveProgress` (Task 9).
- Produces: `<Reader fileUrl book pageCount initialPage />` — renders the current page to a canvas, supports next/prev (buttons + ← → keys + click zones), starts at `book.lastPage`.

- [ ] **Step 1: Reader page (RSC)** — load the book (auth-scoped by `userId`); 404 if not owned. `presignGet(r2Key)` → pass `fileUrl` + `book` to `<Reader/>`. Set `lastOpenedAt = now()`.
- [ ] **Step 2: `renderPage(doc, pageNo, canvas, scale)`** in `pdf.ts` — render at devicePixelRatio-aware scale for crisp text.
- [ ] **Step 3: Reader client** — `useEffect` loads the doc once; render current page to a `<canvas>`; state `page`; next/prev handlers clamp to `[1, pageCount]`; keyboard `ArrowLeft/Right`, and left/right click zones. Center the page with calm margins.
- [ ] **Step 4: Verify** — open a book, page through with keys and clicks; reopen and confirm it starts on the last page read.
- [ ] **Step 5: Commit**
```bash
git add -A && git commit -m "feat: pdf.js reader — render, navigation, resume last page"
```

---

### Task 8: Reading themes + saved preferences

**Files:**
- Create: `src/components/reader/ThemeControls.tsx`, `src/app/api/... ` (or reuse action) `savePreferences`
- Modify: `src/server/actions.ts` (add `savePreferences`), `src/components/reader/Reader.tsx` (apply theme), `src/app/globals.css` (theme filters)

**Interfaces:**
- Consumes: `THEMES`, `userPreferences`, `auth`, `db`.
- Produces: `savePreferences(raw): Promise<void>` (upsert on `userId`); Reader applies theme via a CSS filter class on the canvas wrapper.

- [ ] **Step 1: Theme filters** — in `globals.css`, define wrapper classes: `.theme-native{filter:none}`, `.theme-sepia{filter:sepia(.35) brightness(var(--b))}`, `.theme-dark{filter:invert(1) hue-rotate(180deg) brightness(var(--b))}`, `.theme-grayscale{filter:grayscale(1) brightness(var(--b))}`, where `--b = brightness/100`. Page bg tints to match each theme for calm.
- [ ] **Step 2: `savePreferences` action** — zod-validate (`theme ∈ THEMES`, brightness 50–120, marginPct 0–20, zoom 60–200, pageLayout ∈ single|continuous); `insert ... onConflictDoUpdate` keyed on `userId`.
- [ ] **Step 3: Load prefs** — Reader page fetches the user's `userPreferences` (create defaults if none) and passes to `<Reader/>`; ThemeControls popover changes them live and debounce-saves.
- [ ] **Step 4: Verify** — switch to Dark/Sepia/Grayscale, adjust brightness/margins/zoom; reload → preferences persist and reapply on the next book too.
- [ ] **Step 5: Commit**
```bash
git add -A && git commit -m "feat: reading themes + persisted user preferences"
```

---

### Task 9: Distraction-free chrome + progress saving

**Files:**
- Create: `src/components/reader/ReaderChrome.tsx`
- Modify: `src/components/reader/Reader.tsx`, `src/server/actions.ts` (`saveProgress`)

**Interfaces:**
- Produces: `saveProgress(raw): Promise<void>` (auth-scoped update of `lastPage`, `progressPct`, `lastOpenedAt` for owned book); auto-hiding chrome (top bar with back + title + ThemeControls; bottom thin progress bar + page counter) that fades after ~2.5s idle and reappears on mouse move / tap / key.
- Consumes: `clampPercent`.

- [ ] **Step 1: `saveProgress` action** — validate with `progressInput`; `update books set lastPage, progressPct, lastOpenedAt=now() where id and userId`.
- [ ] **Step 2: Wire progress** — on page change, compute `clampPercent(page, pageCount)` and debounce-call `saveProgress` (e.g., 800ms). Also flush on `visibilitychange`/unmount.
- [ ] **Step 3: Auto-hiding chrome** — `ReaderChrome` with an `idle` timer; `opacity`/`pointer-events` transition; the page itself never shifts (chrome overlays). This is the Sanctuary — only the page is visible while reading.
- [ ] **Step 4: Verify** — read several pages; chrome fades while idle, returns on movement; shelf shows updated progress %; reopening resumes correctly.
- [ ] **Step 5: Commit**
```bash
git add -A && git commit -m "feat: distraction-free auto-hiding chrome + debounced progress saving"
```

---

### Task 10: Manage — rename & delete

**Files:**
- Modify: `src/server/actions.ts` (`renameBook`, `deleteBook`), `src/components/library/BookCard.tsx` (menu)

**Interfaces:**
- Produces: `renameBook(raw)` (auth-scoped update); `deleteBook(id)` — deletes R2 objects (`r2Key` + `thumbKey`) then the row, auth-scoped.

- [ ] **Step 1: `renameBook`** — validate `renameInput`; `update books set title where id and userId`.
- [ ] **Step 2: `deleteBook`** — load owned book; `deleteObjects([r2Key, thumbKey].filter(Boolean))`; `delete from books where id and userId`; `revalidatePath('/library')`.
- [ ] **Step 3: BookCard menu** — a quiet "⋯" menu (rename inline, delete with a soft confirm). Hidden until hover/focus (calm).
- [ ] **Step 4: Verify** — rename updates the shelf; delete removes the row AND the R2 objects (confirm in the R2 dashboard) and frees quota.
- [ ] **Step 5: Commit**
```bash
git add -A && git commit -m "feat: rename + delete book (R2 cleanup, quota release)"
```

---

## Deferred to later phases (not in this plan)
Marks/highlights + categories + collection browser (Phase 2); in-book search, outline, full-screen focus (Phase 3); streaks (Phase 4); reflow reader (Phase 5); export/TTS/dictionary (Phase 6). The schema here intentionally leaves room (e.g., `format` field) without building them.

## Self-Review notes
- **Spec coverage:** auth (T3), upload/private storage (T4–5), shelf+progress (T6,9), themed distraction-free reader (T7–9), preferences (T8), manage (T10), quotas/limits (T5). Marks/categories/streak/reflow are correctly out of scope for Phase 0+1.
- **Type consistency:** `clampPercent(read,total)`, `presignPut/presignGet/deleteObjects`, `createBook/saveProgress/savePreferences/renameBook/deleteBook`, and the `books`/`userPreferences` columns are referenced consistently across tasks.
- **Manual/one-time steps** (Neon project, R2 bucket, Google OAuth creds, Vercel deploy) are called out explicitly and are the only non-code prerequisites.
