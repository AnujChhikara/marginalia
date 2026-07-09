'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Preferences } from '@/lib/constants'
import { clampPercent } from '@/lib/progress'
import { savePreferences, saveProgress } from '@/server/actions'
import { loadPdf, renderPage } from './pdf'
import { ReaderChrome } from './ReaderChrome'

export type ReaderProps = {
  fileUrl: string
  bookId: string
  title: string
  pageCount: number
  initialPage: number
  preferences: Preferences
}

export function Reader({
  fileUrl,
  bookId,
  title,
  pageCount,
  initialPage,
  preferences,
}: ReaderProps) {
  const docRef = useRef<PDFDocumentProxy | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)

  const [total, setTotal] = useState(pageCount || 1)
  const [page, setPage] = useState(Math.max(1, initialPage))
  const [ready, setReady] = useState(false)
  const [prefs, setPrefs] = useState<Preferences>(preferences)

  const progressPct = clampPercent(page, total)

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

  // Render the current page whenever page, readiness, zoom, or margin changes.
  useEffect(() => {
    const doc = docRef.current
    const canvas = canvasRef.current
    if (!ready || !doc || !canvas) return
    const stageWidth = stageRef.current?.clientWidth ?? 800
    const marginPx = (stageWidth * prefs.marginPct) / 100
    const base = Math.min(stageWidth - marginPx * 2, 900)
    const width = (base * prefs.zoom) / 100
    void renderPage(doc, page, canvas, Math.max(200, width))
  }, [page, ready, prefs.zoom, prefs.marginPct])

  const go = useCallback(
    (delta: number) => setPage((p) => Math.min(Math.max(1, p + delta), total)),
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

  // Debounced progress persistence, with a flush on hide/unmount.
  const progressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latest = useRef({ page, progressPct })
  latest.current = { page, progressPct }

  const flushProgress = useCallback(() => {
    if (!ready) return
    void saveProgress({
      id: bookId,
      lastPage: latest.current.page,
      progressPct: latest.current.progressPct,
    }).catch(() => {})
  }, [bookId, ready])

  useEffect(() => {
    if (!ready) return
    if (progressTimer.current) clearTimeout(progressTimer.current)
    progressTimer.current = setTimeout(flushProgress, 800)
  }, [page, ready, flushProgress])

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushProgress()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      flushProgress()
    }
  }, [flushProgress])

  // Debounced preference persistence.
  const prefsTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const updatePrefs = useCallback((next: Preferences) => {
    setPrefs(next)
    if (prefsTimer.current) clearTimeout(prefsTimer.current)
    prefsTimer.current = setTimeout(() => {
      void savePreferences(next).catch(() => {})
    }, 600)
  }, [])

  return (
    <div
      className="relative flex h-dvh w-full flex-col overflow-hidden"
      style={{ background: BG[prefs.theme] }}
    >
      <ReaderChrome
        title={title}
        page={page}
        total={total}
        progressPct={progressPct}
        prefs={prefs}
        onPrefsChange={updatePrefs}
      />

      <div ref={stageRef} className="flex flex-1 items-center justify-center overflow-auto">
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
        <div
          className={`theme-${prefs.theme}`}
          style={{ ['--b' as string]: String(prefs.brightness / 100) }}
        >
          <canvas ref={canvasRef} className="max-h-full shadow-lg" />
        </div>
        {!ready && <p className="absolute text-sm text-zinc-400">Opening…</p>}
      </div>
    </div>
  )
}

const BG: Record<Preferences['theme'], string> = {
  native: '#e4e4e7',
  sepia: '#efe6d3',
  dark: '#18181b',
  grayscale: '#e5e5e5',
}
