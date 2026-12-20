import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  calendarDaysBetween,
  daysSince,
  formatDate,
  formatDateShort,
  formatHoursMinutes,
  formatPrimes,
  formatRestPrimes,
  formatSeconds,
  formatWeekdayDateIT,
  getDayNameIT,
  getDayOfWeekIndex,
  getMonthNameIT,
  getTodayString,
  getWeekNumber,
  isInWeekOf,
  parseLocalDate,
  shortDateLabel,
  toLocalISODate,
} from './dateUtils'

afterEach(() => {
  vi.useRealTimers()
})

describe('timezone', () => {
  it('runs in Europe/Rome, where local midnight is not UTC midnight', () => {
    expect(new Date(2026, 10, 24).getTimezoneOffset()).toBe(-60)
  })
})

describe('toLocalISODate', () => {
  it('keeps the local day for a date built at local midnight (calendar cells)', () => {
    expect(toLocalISODate(new Date(2026, 10, 24))).toBe('2026-11-24')
  })

  it('keeps the local day just after midnight', () => {
    expect(toLocalISODate(new Date(2026, 6, 1, 0, 30))).toBe('2026-07-01')
  })

  it('pads month and day', () => {
    expect(toLocalISODate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('round-trips with parseLocalDate', () => {
    expect(toLocalISODate(parseLocalDate('2026-03-29'))).toBe('2026-03-29')
  })
})

describe('getTodayString', () => {
  it('returns the local day at 00:30, when UTC is still on the previous day', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 24, 0, 30))
    expect(getTodayString()).toBe('2026-11-24')
  })
})

describe('calendarDaysBetween', () => {
  it('counts calendar days across the spring DST change (23-hour day)', () => {
    expect(calendarDaysBetween(new Date(2026, 2, 28), new Date(2026, 2, 30))).toBe(2)
  })

  it('counts calendar days across the autumn DST change (25-hour day)', () => {
    expect(calendarDaysBetween(new Date(2026, 9, 24), new Date(2026, 9, 26))).toBe(2)
  })

  it('ignores the time of day', () => {
    expect(calendarDaysBetween(new Date(2026, 10, 1, 23, 59), new Date(2026, 10, 2, 0, 1))).toBe(1)
  })

  it('is negative when b comes first', () => {
    expect(calendarDaysBetween(new Date(2026, 10, 5), new Date(2026, 10, 1))).toBe(-4)
  })
})

describe('getWeekNumber', () => {
  const start = '2026-10-12' // a Monday

  it('is week 1 on the start day, from local midnight', () => {
    expect(getWeekNumber(start, 11, new Date(2026, 9, 12, 0, 15))).toBe(1)
  })

  it('is still week 1 on the first Sunday', () => {
    expect(getWeekNumber(start, 11, new Date(2026, 9, 18, 23, 0))).toBe(1)
  })

  it('turns to week 2 on the next Monday', () => {
    expect(getWeekNumber(start, 11, new Date(2026, 9, 19, 0, 15))).toBe(2)
  })

  it('stays on the right week after the October DST change', () => {
    expect(getWeekNumber(start, 11, new Date(2026, 10, 2, 0, 15))).toBe(4)
  })

  it('is capped at the program length', () => {
    expect(getWeekNumber(start, 4, new Date(2027, 0, 1))).toBe(4)
  })

  it('is below 1 before the start (callers clamp it)', () => {
    expect(getWeekNumber(start, 11, new Date(2026, 9, 11))).toBeLessThan(1)
  })
})

describe('formatSeconds', () => {
  it.each([
    [0, '0s'],
    [45, '45s'],
    [60, '1:00'],
    [125, '2:05'],
  ])('%i → %s', (secs, label) => {
    expect(formatSeconds(secs)).toBe(label)
  })
})

describe('formatHoursMinutes', () => {
  it.each([
    [0, '0′'],
    [45, '45′'],
    [60, '1h'],
    [65, '1h 05′'],
    [1880, '31h 20′'],
  ])('%i minutes → %s', (minutes, text) => {
    expect(formatHoursMinutes(minutes)).toBe(text)
  })
})

describe('formatRestPrimes', () => {
  it.each([
    [45, '45″'],
    [60, '1′'],
    [120, '2′'],
    [210, '3′30″'],
  ])('%i s → %s', (seconds, text) => {
    expect(formatRestPrimes(seconds)).toBe(text)
  })
})

describe('formatPrimes', () => {
  it.each([
    [0, '0″'],
    [7, '7″'],
    [59, '59″'],
    [60, '1′00″'],
    [250, '4′10″'],
    [1510, '25′10″'],
    [3599, '59′59″'],
    [3600, '1h 00′'],
    [3900, '1h 05′'],
  ])('%i → %s', (secs, label) => {
    expect(formatPrimes(secs)).toBe(label)
  })

  it('rounds to the second and never goes negative', () => {
    expect(formatPrimes(30.4)).toBe('30″')
    expect(formatPrimes(59.6)).toBe('1′00″')
    expect(formatPrimes(-3)).toBe('0″')
  })
})

describe('formatWeekdayDateIT', () => {
  it('names the weekday and month in Italian', () => {
    expect(formatWeekdayDateIT(new Date(2026, 11, 1))).toBe('martedì 1 dicembre 2026')
    expect(formatWeekdayDateIT(new Date(2027, 0, 3))).toBe('domenica 3 gennaio 2027')
  })
})

describe('Italian labels & formatting helpers', () => {
  it('translates weekdays and months and falls back safely', () => {
    expect(getDayNameIT('monday')).toBe('Lunedì')
    expect(getDayNameIT('custom')).toBe('custom')
    expect(getMonthNameIT(0)).toBe('Gennaio')
    expect(getMonthNameIT(12)).toBe('')
  })

  it('formats full and short Italian dates', () => {
    const d = new Date(2026, 9, 12)
    expect(formatDate(d)).toBe('12 Ottobre 2026')
    expect(formatDateShort(d)).toBe('12 Ott')
  })

  it('returns Monday-first weekday index and -1 for unknown keys', () => {
    expect(getDayOfWeekIndex('monday')).toBe(0)
    expect(getDayOfWeekIndex('sunday')).toBe(6)
    expect(getDayOfWeekIndex('casa-a')).toBe(-1)
  })

  it('computes whole days elapsed since an ISO timestamp', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-10T12:00:00.000Z'))
    expect(daysSince('2026-12-10T01:00:00.000Z')).toBe(0)
    expect(daysSince('2026-12-07T12:00:00.000Z')).toBe(3)
  })
})

describe('shortDateLabel', () => {
  const today = new Date(2026, 11, 4)
  it('drops the year for this year, keeps it before', () => {
    expect(shortDateLabel('2026-11-22', today)).toBe('22 nov')
    expect(shortDateLabel('2025-11-22', today)).toBe('22 nov 2025')
  })
  it('is empty for a broken date', () => {
    expect(shortDateLabel('', today)).toBe('')
  })
})

describe('isInWeekOf', () => {
  it('runs Monday to Sunday, also on the Sunday the clocks go back', () => {
    // Sunday 25 October 2026 has 25 hours in Italy: its week began on Monday 19
    const sunday = new Date(2026, 9, 25, 23, 30)
    expect(isInWeekOf('2026-10-19', sunday)).toBe(true)
    expect(isInWeekOf('2026-10-25', sunday)).toBe(true)
    expect(isInWeekOf('2026-10-18', sunday)).toBe(false)
    expect(isInWeekOf('2026-10-26', sunday)).toBe(false)
  })

  it('is false for a broken date', () => {
    expect(isInWeekOf('', new Date(2026, 11, 8))).toBe(false)
    expect(isInWeekOf('non una data', new Date(2026, 11, 8))).toBe(false)
  })
})
