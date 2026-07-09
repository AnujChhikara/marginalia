'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { loadPdf, extractTitle, renderThumbnail } from '@/components/reader/pdf'
import { createBook } from '@/server/actions'

type Status = 'idle' | 'reading' | 'uploading' | 'saving' | 'error'

const FRIENDLY_ERRORS: Record<string, string> = {
  file_too_large: 'That file is over 50 MB. Try a smaller PDF.',
  quota_exceeded: 'Your shelf is full (2 GB). Remove a book to make room.',
  unauthorized: 'Your session expired. Please sign in again.',
}

export function UploadDropzone() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [message, setMessage] = useState('')
  const [dragging, setDragging] = useState(false)

  const busy = status === 'reading' || status === 'uploading' || status === 'saving'

  const handleFile = useCallback(
    async (file: File) => {
      if (file.type !== 'application/pdf') {
        setStatus('error')
        setMessage('Only PDF files are supported for now.')
        return
      }
      try {
        setStatus('reading')
        setMessage('Reading your book…')
        const bytes = await file.arrayBuffer()
        // Give pdf.js its own copy; the original File is reused for upload.
        const doc = await loadPdf(bytes.slice(0))
        const fallback = file.name.replace(/\.pdf$/i, '')
        const [title, thumb] = await Promise.all([
          extractTitle(doc, fallback),
          renderThumbnail(doc),
        ])
        const pageCount = doc.numPages

        setStatus('uploading')
        setMessage('Finding a shelf…')
        const res = await fetch('/api/upload-url', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            contentType: 'application/pdf',
            sizeBytes: file.size,
          }),
        })
        if (!res.ok) {
          const { error } = await res.json().catch(() => ({ error: 'upload_failed' }))
          throw new Error(FRIENDLY_ERRORS[error] ?? 'Upload could not start.')
        }
        const { key, uploadUrl, thumbKey, thumbUploadUrl } = await res.json()

        setMessage('Uploading…')
        await Promise.all([
          fetch(uploadUrl, {
            method: 'PUT',
            headers: { 'content-type': 'application/pdf' },
            body: file,
          }),
          fetch(thumbUploadUrl, {
            method: 'PUT',
            headers: { 'content-type': 'image/png' },
            body: thumb,
          }),
        ])

        setStatus('saving')
        setMessage('Placing it on your shelf…')
        await createBook({
          title,
          r2Key: key,
          thumbKey,
          pageCount,
          sizeBytes: file.size,
        })

        setStatus('idle')
        setMessage('')
        router.refresh()
      } catch (err) {
        setStatus('error')
        setMessage(err instanceof Error ? err.message : 'Something went wrong.')
      }
    },
    [router],
  )

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        if (!busy) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        if (busy) return
        const file = e.dataTransfer.files?.[0]
        if (file) void handleFile(file)
      }}
      onClick={() => !busy && inputRef.current?.click()}
      role="button"
      tabIndex={0}
      aria-busy={busy}
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-8 py-12 text-center transition-colors ${
        dragging
          ? 'border-zinc-400 bg-zinc-100 dark:border-zinc-500 dark:bg-zinc-800/50'
          : 'border-zinc-300 bg-white/50 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/40 dark:hover:bg-zinc-900'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void handleFile(file)
          e.target.value = ''
        }}
      />
      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
        {busy ? message : 'Drop a PDF, or click to choose'}
      </p>
      {status === 'error' && (
        <p className="text-sm text-red-600 dark:text-red-400">{message}</p>
      )}
      {!busy && status !== 'error' && (
        <p className="text-xs text-zinc-400">Up to 50 MB per file</p>
      )}
    </div>
  )
}
