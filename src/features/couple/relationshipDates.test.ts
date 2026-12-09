import { describe, expect, it } from 'vitest'
import { daysTogether, nextAnniversary } from './relationshipDates'

describe('couple relationship date calculations', () => {
  it('uses local calendar day boundaries and avoids negative duration', () => {
    expect(daysTogether('2024-02-29', new Date(2024, 2, 1, 0, 5))).toBe(1)
    expect(daysTogether('2025-01-02', new Date(2025, 0, 1))).toBe(0)
    expect(daysTogether(null)).toBeNull()
    expect(daysTogether('2025-02-30')).toBeNull()
  })

  it('handles leap anniversaries and already-passed dates', () => {
    expect(nextAnniversary('2000-02-29', new Date(2025, 0, 1))).toEqual({
      date: '2025-02-28',
      days: 58,
    })
    expect(nextAnniversary('2000-01-01', new Date(2025, 0, 2))).toEqual({
      date: '2026-01-01',
      days: 364,
    })
    expect(nextAnniversary(null)).toBeNull()
    expect(nextAnniversary('bad')).toBeNull()
  })
})
