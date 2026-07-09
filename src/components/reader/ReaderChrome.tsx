'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Preferences } from '@/lib/constants'
import { ThemeControls } from './ThemeControls'

const IDLE_MS = 2500

export function ReaderChrome({
  title,
  page,
  total,
  progressPct,
  prefs,
  onPrefsChange,
}: {
  title: string
  page: number
  total: number
  progressPct: number
  prefs: Preferences
  onPrefsChange: (next: Preferences) => void
}) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const wake = () => {
      setVisible(true)
      clearTimeout(timer)
      timer = setTimeout(() => setVisible(false), IDLE_MS)
    }
    wake()
    window.addEventListener('mousemove', wake)
    window.addEventListener('keydown', wake)
    window.addEventListener('touchstart', wake)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('mousemove', wake)
      window.removeEventListener('keydown', wake)
      window.removeEventListener('touchstart', wake)
    }
  }, [])

  const fade = visible ? 'opacity-100' : 'pointer-events-none opacity-0'

  return (
    <>
      <header
        className={`absolute inset-x-0 top-0 z-40 flex items-center justify-between bg-gradient-to-b from-black/40 to-transparent px-4 py-3 transition-opacity duration-500 ${fade}`}
      >
        <Link
          href="/library"
          className="rounded-full px-3 py-1.5 text-sm text-zinc-100 transition-colors hover:bg-white/10"
        >
          ← Shelf
        </Link>
        <span className="truncate px-4 text-sm text-zinc-200">{title}</span>
        <ThemeControls prefs={prefs} onChange={onPrefsChange} />
      </header>

      <footer
        className={`absolute inset-x-0 bottom-0 z-40 transition-opacity duration-500 ${fade}`}
      >
        <div className="h-0.5 w-full bg-white/20">
          <div
            className="h-full bg-white/70 transition-[width] duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="bg-gradient-to-t from-black/40 to-transparent px-4 py-2 text-center text-xs text-zinc-200">
          {page} / {total}
        </div>
      </footer>
    </>
  )
}
