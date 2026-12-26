import { describe, expect, it } from 'vitest'
import type { TrainingDay } from '../types'
import type { DayStatus } from './dayStatus'
import { isWeekDone, nextPtSession } from './ptWeek'

const day = (dayOfWeek: string, over: Partial<TrainingDay> = {}) =>
  ({ dayOfWeek, type: 'weights', title: dayOfWeek, icon: 'barbell', description: '', exercises: [], ...over }) as TrainingDay
const WEEK = [day('monday'), day('tuesday'), day('thursday'), day('friday'), day('saturday', { optional: true })]
const done = (...keys: string[]) => (d: TrainingDay): DayStatus => (keys.includes(d.dayOfWeek) ? 'done' : 'todo')
// 2026-12-28 is a Monday
const MON = '2026-12-28', WED = '2026-12-30', THU = '2026-12-31', SAT = '2027-01-02', SUN = '2027-01-03'

/** "thursday today" */
function next(today: string, start: string | null, ...keys: string[]) {
  const n = nextPtSession(WEEK, done(...keys), today, start)
  return n && `${WEEK[n.index].dayOfWeek} ${n.when}`
}

describe('nextPtSession', () => {
  it('A, B, C whenever: the first not done, today', () => {
    const abc = [day('a', { anytime: true }), day('b', { anytime: true })]
    expect(nextPtSession(abc, done('a'), WED, MON)).toEqual({ index: 1, when: 'today' })
    expect(nextPtSession(abc, done('a', 'b'), WED, MON)).toBeNull()
  })

  it('by weekday: today’s session, else the next to come', () => {
    expect(next(MON, MON)).toBe('monday today')
    expect(next(MON, MON, 'monday')).toBe('tuesday ahead')
    expect(next(WED, MON, 'monday', 'tuesday')).toBe('thursday ahead')
    // Tuesday was missed: today's comes first
    expect(next(THU, MON, 'monday')).toBe('thursday today')
  })

  it('at the end of the week one missed, never the optional one', () => {
    expect(next(SUN, MON, 'monday', 'thursday', 'friday')).toBe('tuesday missed')
    expect(next(SAT, MON, 'monday', 'tuesday', 'thursday', 'friday')).toBe('saturday today')
    expect(next(SUN, MON, 'monday', 'tuesday', 'thursday', 'friday')).toBeNull()
  })

  it('a program begun on Thursday: Monday is still to come in its week', () => {
    expect(next(SUN, THU, 'thursday', 'friday')).toBe('monday ahead')
    expect(next('2027-01-06', THU, 'thursday', 'friday', 'monday', 'tuesday')).toBeNull()
  })

  it('without a start date the week is Monday to Sunday', () => {
    expect(next(SUN, null, 'thursday', 'friday')).toBe('monday missed')
  })
})

describe('isWeekDone', () => {
  it('leaves the optional sessions aside', () => {
    expect(isWeekDone(WEEK, done('monday', 'tuesday', 'thursday', 'friday'))).toBe(true)
    expect(isWeekDone(WEEK, done('monday', 'tuesday', 'thursday', 'saturday'))).toBe(false)
    expect(isWeekDone([], done())).toBe(false)
  })
})
