export function clampPercent(read: number, total: number): number {
  if (!total || total <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((read / total) * 100)))
}
