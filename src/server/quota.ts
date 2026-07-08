export function withinQuota(existingBytes: number, newBytes: number, cap: number): boolean {
  return existingBytes + newBytes <= cap
}
