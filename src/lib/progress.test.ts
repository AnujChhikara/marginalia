import { clampPercent } from './progress'

test('percent is read/total rounded, clamped 0..100', () => {
  expect(clampPercent(0, 100)).toBe(0)
  expect(clampPercent(50, 100)).toBe(50)
  expect(clampPercent(3, 8)).toBe(38) // 37.5 -> 38
  expect(clampPercent(200, 100)).toBe(100) // clamp high
  expect(clampPercent(5, 0)).toBe(0) // no divide-by-zero
})
