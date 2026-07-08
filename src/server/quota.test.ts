import { withinQuota } from './quota'

test('rejects when existing + new exceeds cap', () => {
  expect(withinQuota(0, 10, 100)).toBe(true)
  expect(withinQuota(90, 10, 100)).toBe(true) // exactly at cap is allowed
  expect(withinQuota(95, 10, 100)).toBe(false)
})
