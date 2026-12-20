import { describe, expect, it } from 'vitest'
import type { CompletedWorkout, TrainingDay } from '../types'
import leadProgram from '../data/training-program-lead-autumn-2026.json'
import homeProgram from '../data/training-program.json'
import travelProgram from '../data/training-program-travel.json'
import hypertrophyProgram from '../data/training-program-hypertrophy.json'
import girlProgram from '../data/training-program-girlfriend.json'
import margheritaProgram from '../data/training-program-margherita.json'
import { getDayRuns, getDayStatus, isRunOfDay, lastFullRun } from './dayStatus'

const TODAY = '2026-11-10'

const monday: Pick<TrainingDay, 'dayOfWeek' | 'type' | 'title'> = {
  dayOfWeek: 'monday',
  type: 'finger_strength',
  title: 'Forza · pausa pranzo',
}
const dita: Pick<TrainingDay, 'dayOfWeek' | 'type' | 'title' | 'daily'> = {
  dayOfWeek: 'dita',
  type: 'finger_strength',
  title: 'Abrahangs · dita ogni giorno',
  daily: true,
}

function run(
  week: number,
  dayOfWeek: string,
  date: string,
  extra: Partial<CompletedWorkout> & { startedAt?: number } = {},
): CompletedWorkout {
  const { startedAt, ...rest } = extra
  return {
    id: startedAt ? `${week}-${dayOfWeek}-${date}-${startedAt}` : `${week}-${dayOfWeek}-${date}`,
    date,
    weekNumber: week,
    dayType: 'finger_strength',
    dayTitle: 'Forza · pausa pranzo',
    completedAt: `${date}T12:00:00.000Z`,
    durationSeconds: 1200,
    exercisesCompleted: 2,
    exercisesTotal: 2,
    skippedExercises: [],
    ...rest,
  }
}

describe('getDayStatus', () => {
  it('is todo without runs', () => {
    expect(getDayStatus([], 7, monday, TODAY)).toBe('todo')
  })

  it('is done with a finished run, timed or marked by hand', () => {
    expect(getDayStatus([run(7, 'monday', '2026-11-09', { startedAt: 1762682400000 })], 7, monday, TODAY)).toBe('done')
    expect(getDayStatus([run(7, 'monday', '2026-11-09')], 7, monday, TODAY)).toBe('done')
  })

  it('is partial with interrupted runs only', () => {
    const runs = [run(7, 'monday', '2026-11-09', { startedAt: 1, partial: true })]
    expect(getDayStatus(runs, 7, monday, TODAY)).toBe('partial')
  })

  it('is done once a finished run joins an interrupted one', () => {
    const runs = [
      run(7, 'monday', '2026-11-09', { startedAt: 1, partial: true }),
      run(7, 'monday', '2026-11-09', { startedAt: 2 }),
    ]
    expect(getDayStatus(runs, 7, monday, TODAY)).toBe('done')
  })

  it('stays done after the day is renamed', () => {
    const runs = [run(7, 'monday', '2026-11-09', { dayTitle: 'Vecchio titolo' })]
    const renamed = { ...monday, title: 'Nuovo titolo' }
    expect(getDayStatus(runs, 7, renamed, TODAY)).toBe('done')
  })

  it('ignores the same day of other weeks', () => {
    expect(getDayStatus([run(6, 'monday', '2026-11-02')], 7, monday, TODAY)).toBe('todo')
  })

  it('ignores other days of the week', () => {
    expect(getDayStatus([run(7, 'tuesday', '2026-11-10')], 7, monday, TODAY)).toBe('todo')
  })

  it('counts a daily day only today', () => {
    const yesterday = [run(7, 'dita', '2026-11-09', { startedAt: 1 })]
    expect(getDayStatus(yesterday, 7, dita, TODAY)).toBe('todo')
    expect(getDayStatus([...yesterday, run(7, 'dita', TODAY, { startedAt: 2 })], 7, dita, TODAY)).toBe('done')
    expect(getDayStatus([run(7, 'dita', TODAY, { startedAt: 3, partial: true })], 7, dita, TODAY)).toBe('partial')
  })

  it('does not mistake a key that starts like another for it', () => {
    const casaA = { dayOfWeek: 'casa-a', type: 'antagonists' as const }
    const casa = { dayOfWeek: 'casa', type: 'antagonists' as const }
    const runs = [run(7, 'casa-a', '2026-11-09', { startedAt: 1, dayType: 'antagonists' })]
    expect(getDayStatus(runs, 7, casaA, TODAY)).toBe('done')
    expect(getDayStatus(runs, 7, casa, TODAY)).toBe('todo')
  })

  it('does not count a session of another kind on the same weekday (another program)', () => {
    const runs = [run(7, 'monday', '2026-11-09', { dayType: 'mobility', dayTitle: 'Mobilità' })]
    expect(getDayStatus(runs, 7, monday, TODAY)).toBe('todo')
  })
})

describe('getDayRuns', () => {
  it('returns every run of the day in the week, any date, finished or not', () => {
    const runs = [
      run(7, 'dita', '2026-11-09', { startedAt: 1 }),
      run(7, 'dita', '2026-11-10', { startedAt: 2, partial: true }),
      run(7, 'monday', '2026-11-09'),
      run(6, 'dita', '2026-11-03', { startedAt: 3 }),
    ]
    expect(getDayRuns(runs, 7, dita).map((w) => w.date)).toEqual(['2026-11-09', '2026-11-10'])
  })
})

describe('isRunOfDay', () => {
  it('needs the date in the id to be the run date', () => {
    const odd = { ...run(7, 'monday', '2026-11-09'), date: '2026-11-10' }
    expect(isRunOfDay(odd, 7, monday)).toBe(false)
  })
})

describe('day keys', () => {
  // The rule identifies a day by week + dayOfWeek: it relies on no two days of a week sharing the key
  it.each([
    ['lead_autumn_2026', leadProgram],
    ['home', homeProgram],
    ['travel', travelProgram],
    ['hypertrophy', hypertrophyProgram],
    ['girl_workout', girlProgram],
    ['margherita', margheritaProgram],
  ])('are unique within every week of %s', (_, program) => {
    for (const week of program.weeks) {
      const keys = week.days.map((d) => d.dayOfWeek)
      expect(new Set(keys).size, `week ${week.weekNumber}`).toBe(keys.length)
    }
  })
})

describe('lastFullRun', () => {
  const lead = (w: CompletedWorkout) => ({ ...w, programId: 'lead_autumn_2026' as const })

  it('is the latest run of the session done to the end with the timer, in any week', () => {
    const older = lead(run(5, 'monday', '2026-11-02', { startedAt: 1, durationSeconds: 1500 }))
    const newer = lead(run(7, 'monday', '2026-11-16', { startedAt: 2, durationSeconds: 1300, completedAt: '2026-11-16T12:30:00.000Z' }))
    expect(lastFullRun([newer, older], monday, 'lead_autumn_2026')).toBe(newer)
  })

  it('leaves out interrupted runs, runs with an exercise skipped, runs marked by hand and other programs', () => {
    const runs = [
      lead(run(7, 'monday', '2026-11-16', { startedAt: 1, partial: true })),
      lead(run(7, 'monday', '2026-11-17', { startedAt: 2, skippedExercises: ['hang'] })),
      lead(run(7, 'monday', '2026-11-18', { durationSeconds: 0 })),
      // "Registra a mano" ids look like the timer's: its time is an estimate
      lead(run(7, 'monday', '2026-11-18', { startedAt: 5, durationSeconds: 1400, manual: true })),
      { ...run(7, 'monday', '2026-11-19', { startedAt: 3 }), programId: 'home' as const },
      lead(run(7, 'casa-a', '2026-11-20', { startedAt: 4 })),
    ]
    expect(lastFullRun(runs, monday, 'lead_autumn_2026')).toBeUndefined()
  })
})
