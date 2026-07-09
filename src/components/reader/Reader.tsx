'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { loadPdf, renderPage } from './pdf'

export type ReaderProps = {
  fileUrl: string
  bookId: string
  title: string
  pageCount: number
  initialPage: number
}

export function Reader({ fileUrl, pageCount, initialPage }: ReaderProps) {
  const docRef = useRef<PDFDocumentProxy | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)

  const [total, setTotal] = useState(pageCount || 1)
  const [page, setPage] = useState(Math.max(1, initialPage))
  const [ready, setReady] = useState(false)

  // Load the document once.
  useEffect(() => {
    let cancelled = false
    setReady(false)
    loadPdf(fileUrl).then((doc) => {
      if (cancelled) return
      docRef.current = doc
      setTotal(doc.numPages)
      setPage((p) => Math.min(Math.max(1, p), doc.numPages))
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [fileUrl])

  // Render the current page whenever it (or readiness) changes.
  useEffect(() => {
    const doc = docRef.current
    const canvas = canvasRef.current
    if (!ready || !doc || !canvas) return
    const stageWidth = stageRef.current?.clientWidth ?? 800
    const width = Math.min(stageWidth - 32, 900)
    void renderPage(doc, page, canvas, Math.max(200, width))
  }, [page, ready])

  const go = useCallback(
    (delta: number) => {
      setPage((p) => Math.min(Math.max(1, p + delta), total))
    },
    [total],
  )

  // Keyboard navigation.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1)
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [go])

  return (
    <div className="relative flex h-dvh w-full flex-col bg-zinc-100 dark:bg-zinc-900">
      <div ref={stageRef} className="flex flex-1 items-center justify-center overflow-auto">
        {/* Click zones for page turns. */}
        <button
          type="button"
          aria-label="Previous page"
          onClick={() => go(-1)}
          className="absolute inset-y-0 left-0 z-10 w-1/4 cursor-w-resize focus:outline-none"
        />
        <button
          type="button"
          aria-label="Next page"
          onClick={() => go(1)}
          className="absolute inset-y-0 right-0 z-10 w-1/4 cursor-e-resize focus:outline-none"
        />
        <canvas ref={canvasRef} className="max-h-full shadow-lg" />
        {!ready && (
          <p className="absolute text-sm text-zinc-400">Opening…</p>
        )}
      </div>
    </div>
  )
}
