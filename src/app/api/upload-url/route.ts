import { NextResponse } from 'next/server'
import { eq, sql } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { books } from '@/lib/db/schema'
import { presignPut } from '@/lib/r2'
import { uploadUrlInput } from '@/lib/validation'
import { MAX_FILE_BYTES, MAX_USER_BYTES } from '@/lib/constants'
import { withinQuota } from '@/server/quota'

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const parsed = uploadUrlInput.safeParse(await req.json())
  if (!parsed.success) {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  const { sizeBytes } = parsed.data
  if (sizeBytes > MAX_FILE_BYTES) {
    return NextResponse.json({ error: 'file_too_large' }, { status: 413 })
  }

  const [{ used }] = await db
    .select({ used: sql<number>`coalesce(sum(${books.sizeBytes}), 0)` })
    .from(books)
    .where(eq(books.userId, session.user.id))

  if (!withinQuota(Number(used), sizeBytes, MAX_USER_BYTES)) {
    return NextResponse.json({ error: 'quota_exceeded' }, { status: 413 })
  }

  const id = randomUUID()
  const key = `${session.user.id}/books/${id}.pdf`
  const thumbKey = `${session.user.id}/thumbs/${id}.png`

  const [uploadUrl, thumbUploadUrl] = await Promise.all([
    presignPut(key, 'application/pdf'),
    presignPut(thumbKey, 'image/png'),
  ])

  return NextResponse.json({ key, uploadUrl, thumbKey, thumbUploadUrl })
}
