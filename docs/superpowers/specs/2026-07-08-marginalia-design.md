# Marginalia — Design Spec

**Status:** Draft for review
**Date:** 2026-07-08
**Working name:** Marginalia (easily changed)

---

## 1. The vision (the soul of the product)

> **A calm reading sanctuary that helps you fall back in love with books.** You sit down, everything else disappears, you read in peace, capture what matters, and a gentle streak keeps you coming back. Open on any device.

The emotional goal is not "manage PDFs" — it is **pleasure and focus**. In a world of fractured attention, Marginalia is a *chill-out zone* for reading. Every decision is judged against one question: *does this make reading more peaceful and more enjoyable?*

## 2. Pillars

1. **The Sanctuary** — the reading screen is sacred: calm, minimal, distraction-free. Just you and the page. This is the heart of the product, not a feature.
2. **Capture & Revisit** — highlight/bookmark the parts that move you; they gather into *your collection*, organized so you can rediscover them later. Your reading becomes something you keep.
3. **The Habit** — a gentle daily streak that pulls you back and makes progress feel good, *without pressure*.
4. **Everywhere** — a synced web app (PC-first, responsive) you can open on any device and pick up where you left off.

## 3. Design principles (non-negotiable)

- **Sanctuary first — features hide until you reach for them.** The product is feature-rich *and* distraction-free, which are in tension. Resolution: while reading, the screen is bare; power (highlights, notes, search, settings) lives one gentle gesture away and then fades. Nothing appears on screen unless it earns its place.
- **Motivate without pressure.** Streaks are a warm ember, never a taskmaster — quiet, encouraging, never guilt-tripping. Calm is the constraint everything else respects.
- **Calm by craft.** Quiet palette, generous whitespace, restful serif reading type, gentle motion. The UI should feel like a well-made physical book, not a dashboard.
- **Reliable over clever.** It must work on *any* PDF the user throws at it. Fidelity beats fragile magic (see reflow tradeoff, §7).

## 4. Target user & primary use

One person (initially the author, then others like them): downloads book PDFs from the web, wants one calm place to keep and read them, capture insights, and build a reading habit — accessible from any device. Account required (sync is the point). Not a social/public library; not a store.

## 5. Scope — full product, built in phases

Nothing is cut. Phasing is *sequencing*, so each phase is usable and testable on its own.

- **Phase 0 — Foundation:** Next.js app, Google auth, Postgres + Drizzle, R2 storage, deploy skeleton on Vercel, empty shelf shell.
- **Phase 1 — The Sanctuary (core loop):** upload a PDF → it appears on your shelf → open into a distraction-free themed reader (Native / Sepia / Dark / Grayscale, brightness, margins, zoom) with auto-hiding chrome; saved per-user preferences; resume where you left off + progress on the shelf.
- **Phase 2 — Capture & Revisit:** **Marks** (unified highlight/bookmark) = selected text + color + optional note + optional category; user-level **Categories** (e.g., "Motivational"); a cross-book **Collection** browser (browse by category → books → jump to the exact passage).
- **Phase 3 — Reading utility:** in-book full-text search, chapter outline/table-of-contents navigation, dedicated full-screen focus mode.
- **Phase 4 — The Habit:** daily reading streak (gentle), reading history, quiet "welcome back" nudges.
- **Phase 5 — Reflow reader:** Kindle-style text reflow (best-effort, where extraction is clean) with typography controls (font, size, line-height, width).
- **Phase 6 — Delighters:** export highlights/notes → Markdown; read-aloud (TTS); tap-to-define dictionary.
- **Phase 7 — Library management:** collections/folders for books, reading stats.
- **Later — Multi-format:** EPUB and beyond (the model is format-agnostic from day one).

## 6. Architecture & stack

- **Full-stack Next.js (App Router) on Vercel — one app, both frontend AND backend.** SSR shelf/library + client-side reader on the front; **Route Handlers (`app/api/*`) and Server Actions** for all backend logic (auth callbacks, presigned-URL minting, book/mark/category CRUD, streak updates). No separate backend service.
- **Auth:** Auth.js (NextAuth v5) with **Google** provider; sessions in Postgres.
- **Database:** **Neon** serverless Postgres + **Drizzle ORM** (chosen for the author's familiarity from prior projects and clean Vercel/serverless fit).
- **File storage:** **Cloudflare R2** (S3-compatible). PDFs are private, uploaded **directly from the browser via presigned URLs** (bypasses serverless request-size limits), served via short-lived signed URLs.
- **PDF rendering:** **pdf.js** — fixed-layout page rendering + the text layer that makes sentence selection (and thus Marks) possible. Cover thumbnails generated client-side from page 1 on upload.
- **Format-agnostic seam:** files carry a `format` field; v1 handles `pdf` only.

Rationale for cloud-hosted (vs the author's homelab): the core requirement is "read anywhere, anytime" + sync. The homelab is powered off most of the time, so it cannot serve an always-on app. Free tiers (Vercel/Neon/R2) cover personal scale at ~$0.

## 7. The reflow tradeoff (stated honestly)

True Kindle-style *reflow* (adjustable font, text re-wrapping) requires text extraction, which is unreliable on many real PDFs (scanned books, multi-column layouts, math, tables). Therefore:

- **v1 (Phase 1) = a beautiful fixed-layout reader with themes + all utility** — reliable on *every* PDF.
- **Reflow (Phase 5) is best-effort**, offered where extraction is clean, never the only path.

This delivers "feels great" without breaking on half the user's library.

## 8. Data model (Postgres)

- `users` — Auth.js managed (id, email, name, image).
- `user_preferences` — user_id, theme, brightness, margins, zoom, page_layout (single/continuous), reader typography (font, size, line_height, width), default_mark_color.
- `books` — id, user_id, title, author (nullable), format, r2_key, thumb_key, page_count, size_bytes, created_at, last_opened_at, last_page, progress_pct.
- `categories` — id, user_id, name, color, created_at. (Global to the user, cross-book.)
- `marks` — id, user_id, book_id, page, quote_text, color, note (nullable), category_id (nullable), position_anchor (for re-locating the passage), created_at.
- `reading_sessions` — id, user_id, book_id, date, duration_seconds, pages_read. (Feeds streak + stats.)

Streak is derived from distinct reading-session dates (with a cached `current_streak` / `last_read_date` on the user for cheap reads).

## 9. Key flows

- **Upload:** browser requests a presigned R2 PUT URL → uploads the PDF directly to R2 → renders page 1 to a thumbnail and uploads it → `POST /api/books` creates the row (title from PDF metadata, fallback filename). Enforce per-file (~50MB) and per-user storage caps.
- **Read:** open book → signed R2 GET URL → pdf.js loads → restore last page + apply saved theme/prefs → chrome auto-hides.
- **Mark:** select text in the reader → choose color / category / note → saved → appears in the book's Marks panel and in the global Collection.
- **Revisit:** Collection → pick a category → see books containing those marks → click a mark → jump to the exact page/passage.
- **Streak:** meaningful reading activity records a `reading_session` for the day → streak updates → shown gently on the shelf/home.

## 10. Non-goals (for now)

Social features / sharing / public shelves; a bookstore or content catalog; DRM; collaborative annotation; native mobile apps (responsive web instead); offline-first/PWA (candidate for later).

## 11. Open questions (to resolve during planning)

- Exact per-user storage cap and per-file size limit for the free tiers.
- Whether Phase 1 ships continuous-scroll, single-page, or both layouts first.
- Reflow (Phase 5): which extraction library, and how to detect "clean enough" PDFs.
- Streak definition: what counts as "read today" (time-based vs pages-advanced)?
