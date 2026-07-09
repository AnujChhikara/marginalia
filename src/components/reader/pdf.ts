import * as pdfjs from 'pdfjs-dist'
import type { PDFDocumentProxy } from 'pdfjs-dist'

// Point pdf.js at its worker. Bundled via the URL so it resolves in dev + prod.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

/** Load a PDF from a signed URL or raw bytes. */
export function loadPdf(source: string | ArrayBuffer): Promise<PDFDocumentProxy> {
  const params =
    typeof source === 'string' ? { url: source } : { data: source }
  return pdfjs.getDocument(params).promise
}

/** Read the embedded document title, falling back to a provided name. */
export async function extractTitle(
  doc: PDFDocumentProxy,
  fallback: string,
): Promise<string> {
  try {
    const meta = await doc.getMetadata()
    const info = meta.info as { Title?: string } | undefined
    const title = info?.Title?.trim()
    if (title) return title
  } catch {
    // metadata is optional; fall through to the filename
  }
  return fallback
}

/** Render page 1 to a ~320px-wide PNG blob for the shelf cover. */
export async function renderThumbnail(
  doc: PDFDocumentProxy,
  width = 320,
): Promise<Blob> {
  const page = await doc.getPage(1)
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: width / base.width })

  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas 2d context unavailable')

  await page.render({ canvasContext: ctx, viewport, canvas }).promise

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('toBlob failed'))),
      'image/png',
    )
  })
}

/** Render a page into a canvas at a device-pixel-ratio-aware scale. */
export async function renderPage(
  doc: PDFDocumentProxy,
  pageNo: number,
  canvas: HTMLCanvasElement,
  cssWidth: number,
): Promise<void> {
  const page = await doc.getPage(pageNo)
  const base = page.getViewport({ scale: 1 })
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  const scale = (cssWidth / base.width) * dpr
  const viewport = page.getViewport({ scale })

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas 2d context unavailable')

  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  canvas.style.width = `${Math.round(viewport.width / dpr)}px`
  canvas.style.height = `${Math.round(viewport.height / dpr)}px`

  await page.render({ canvasContext: ctx, viewport, canvas }).promise
}
