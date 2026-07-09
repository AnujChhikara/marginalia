'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { deleteBook, renameBook } from '@/server/actions'

type Mode = 'closed' | 'menu' | 'rename' | 'confirm-delete'

export function BookMenu({ id, title }: { id: string; title: string }) {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('closed')
  const [draft, setDraft] = useState(title)
  const [pending, startTransition] = useTransition()

  // Stop the surrounding card link from navigating.
  const swallow = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const submitRename = () => {
    const next = draft.trim()
    if (!next || next === title) return setMode('closed')
    startTransition(async () => {
      await renameBook({ id, title: next })
      setMode('closed')
      router.refresh()
    })
  }

  const confirmDelete = () => {
    startTransition(async () => {
      await deleteBook({ id })
      setMode('closed')
      router.refresh()
    })
  }

  return (
    <div className="absolute right-1.5 top-1.5 z-20" onClick={swallow}>
      {mode === 'closed' && (
        <button
          type="button"
          aria-label="Book options"
          onClick={(e) => {
            swallow(e)
            setMode('menu')
          }}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity hover:bg-black/60 group-hover:opacity-100 focus:opacity-100"
        >
          ⋯
        </button>
      )}

      {mode === 'menu' && (
        <div className="flex flex-col overflow-hidden rounded-lg bg-white text-sm shadow-lg ring-1 ring-black/10 dark:bg-zinc-800">
          <button
            type="button"
            onClick={(e) => {
              swallow(e)
              setDraft(title)
              setMode('rename')
            }}
            className="px-4 py-2 text-left text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Rename
          </button>
          <button
            type="button"
            onClick={(e) => {
              swallow(e)
              setMode('confirm-delete')
            }}
            className="px-4 py-2 text-left text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={(e) => {
              swallow(e)
              setMode('closed')
            }}
            className="px-4 py-2 text-left text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-700"
          >
            Cancel
          </button>
        </div>
      )}

      {mode === 'rename' && (
        <div className="w-44 rounded-lg bg-white p-2 shadow-lg ring-1 ring-black/10 dark:bg-zinc-800">
          <input
            autoFocus
            value={draft}
            disabled={pending}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitRename()
              if (e.key === 'Escape') setMode('closed')
            }}
            className="w-full rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-900"
          />
          <div className="mt-2 flex justify-end gap-2 text-xs">
            <button
              type="button"
              onClick={(e) => {
                swallow(e)
                setMode('closed')
              }}
              className="text-zinc-400"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={(e) => {
                swallow(e)
                submitRename()
              }}
              disabled={pending}
              className="font-medium text-zinc-900 dark:text-zinc-100"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {mode === 'confirm-delete' && (
        <div className="w-44 rounded-lg bg-white p-3 text-sm shadow-lg ring-1 ring-black/10 dark:bg-zinc-800">
          <p className="mb-2 text-zinc-600 dark:text-zinc-300">Remove this book?</p>
          <div className="flex justify-end gap-2 text-xs">
            <button
              type="button"
              onClick={(e) => {
                swallow(e)
                setMode('closed')
              }}
              className="text-zinc-400"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={(e) => {
                swallow(e)
                confirmDelete()
              }}
              disabled={pending}
              className="font-medium text-red-600"
            >
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
