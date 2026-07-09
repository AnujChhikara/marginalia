'use client'

import { useState } from 'react'
import { THEMES, type Preferences, type Theme } from '@/lib/constants'

const THEME_LABELS: Record<Theme, string> = {
  native: 'Native',
  sepia: 'Sepia',
  dark: 'Dark',
  grayscale: 'Gray',
}

export function ThemeControls({
  prefs,
  onChange,
}: {
  prefs: Preferences
  onChange: (next: Preferences) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="rounded-full px-3 py-1.5 text-sm text-zinc-200 transition-colors hover:bg-white/10"
      >
        Aa
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl border border-black/10 bg-white p-4 shadow-xl dark:border-white/10 dark:bg-zinc-800">
          <div className="mb-4 grid grid-cols-4 gap-2">
            {THEMES.map((theme) => (
              <button
                key={theme}
                type="button"
                onClick={() => onChange({ ...prefs, theme })}
                className={`rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                  prefs.theme === theme
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-700 dark:text-zinc-300'
                }`}
              >
                {THEME_LABELS[theme]}
              </button>
            ))}
          </div>

          <Slider
            label="Brightness"
            min={50}
            max={120}
            value={prefs.brightness}
            onChange={(brightness) => onChange({ ...prefs, brightness })}
          />
          <Slider
            label="Margins"
            min={0}
            max={20}
            value={prefs.marginPct}
            onChange={(marginPct) => onChange({ ...prefs, marginPct })}
          />
          <Slider
            label="Zoom"
            min={60}
            max={200}
            value={prefs.zoom}
            onChange={(zoom) => onChange({ ...prefs, zoom })}
          />
        </div>
      )}
    </div>
  )
}

function Slider({
  label,
  min,
  max,
  value,
  onChange,
}: {
  label: string
  min: number
  max: number
  value: number
  onChange: (v: number) => void
}) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
        <span>{label}</span>
        <span>{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-zinc-800 dark:accent-zinc-200"
      />
    </label>
  )
}
