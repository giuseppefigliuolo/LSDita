import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { formatDayMonthLongIT, isInMonthOf, isInWeekOf } from './dateUtils'

// West of Greenwich new Date('2026-12-01') is the evening of 30 November: the
// Logbook's date headers and "this month" count must read the day as written.
describe('Logbook dates in a negative UTC offset (New York)', () => {
  beforeAll(() => {
    vi.stubEnv('TZ', 'America/New_York')
  })
  afterAll(() => {
    vi.unstubAllEnvs()
  })

  it('runs where reading the date as UTC slips a day', () => {
    expect(new Date('2026-12-01').getDate()).toBe(30)
    expect(new Date(2026, 11, 1).getTimezoneOffset()).toBeGreaterThan(0)
  })

  it('date header: the day written in the logbook', () => {
    expect(formatDayMonthLongIT('2026-12-01')).toBe('1 dicembre')
    expect(formatDayMonthLongIT('2026-11-22')).toBe('22 novembre')
    expect(formatDayMonthLongIT('2027-01-01')).toBe('1 gennaio')
    expect(formatDayMonthLongIT('non una data')).toBe('')
  })

  it('month count: the 1st counts in its own month, the next month\'s 1st does not', () => {
    const now = new Date(2026, 11, 8, 12) // 8 December, local noon
    const days = ['2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01', '2025-12-15']
    expect(days.filter((d) => isInMonthOf(d, now))).toEqual(['2026-12-01', '2026-12-31'])
  })

  it('week count: Monday to Sunday as written, not a day early', () => {
    const now = new Date(2026, 11, 8, 12) // Tuesday 8 December, local noon
    const days = ['2026-12-06', '2026-12-07', '2026-12-13', '2026-12-14']
    expect(days.filter((d) => isInWeekOf(d, now))).toEqual(['2026-12-07', '2026-12-13'])
  })
})
