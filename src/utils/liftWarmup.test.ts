import { describe, expect, it } from 'vitest'
import type { Exercise, TrainingProgram } from '../types'
import chiurazzi from '../data/training-program-chiurazzi-ottobre.json'
import home from '../data/training-program.json'
import lead from '../data/training-program-lead-autumn-2026.json'
import girlfriend from '../data/training-program-girlfriend.json'
import hypertrophy from '../data/training-program-hypertrophy.json'
import margherita from '../data/training-program-margherita.json'
import travel from '../data/training-program-travel.json'
import {
  formatWarmup,
  muscleGroup,
  pairWarmups,
  warmedUpBy,
  warmupCue,
  warmupKind,
  warmupSets,
  WARMUP_REST,
  WARMUP_REST_HEAVY,
} from './liftWarmup'
import { repsForSet } from './setLog'

/** Every lift of a program by track, alternatives included, first week it appears */
function lifts(program: TrainingProgram): Map<string, Exercise> {
  const out = new Map<string, Exercise>()
  const visit = (e: Exercise) => {
    if (e.track && !out.has(e.track)) out.set(e.track, e)
    if (e.alternative) visit(e.alternative)
  }
  for (const week of program.weeks) for (const day of week.days) for (const e of day.exercises ?? []) visit(e)
  return out
}

const gc = lifts(chiurazzi as unknown as TrainingProgram)

function lift(track: string): Exercise {
  const e = gc.get(track)
  if (!e) throw new Error(`no ${track}`)
  return e
}

/** The warm-up of a lift of the card at the card's load, as written on screen */
function plan(track: string): string {
  const e = lift(track)
  return formatWarmup(e, warmupSets(e, e.targetKg ?? 0, repsForSet(e, 1)))
}

describe('warmupKind', () => {
  it('ramps the big barbell lifts the longest, one-joint lifts the least', () => {
    expect(warmupKind(lift('gc-panca'))).toBe('heavy')
    expect(warmupKind(lift('gc-stacchi-rumeni'))).toBe('heavy')
    for (const t of ['gc-lat-machine', 'gc-spinte', 'gc-pulley', 'gc-multipower-inclinata', 'gc-affondi', 'gc-squat-bulgaro']) {
      expect(warmupKind(lift(t)), t).toBe('standard')
    }
    for (const t of [
      'gc-alzate-laterali',
      'gc-alzate-cavo',
      'gc-alzate-muro',
      'gc-deltoidi-post',
      'gc-curl-lat',
      'gc-curl-corda',
      'gc-push-down',
      'gc-push-down-singolo',
      'gc-pullover',
      'gc-hyperextension',
    ]) {
      expect(warmupKind(lift(t)), t).toBe('light')
    }
    expect(warmupKind(lift('gc-trazioni'))).toBe('ballast')
  })

  it('has none for bodyweight and backpack exercises, timed ones and those without a log', () => {
    const base = { type: 'reps', track: 't', name: 'Goblet squat con zaino', illustration: 'default' } as const
    expect(warmupKind({ ...base, equipment: 'bodyweight' })).toBeNull()
    expect(warmupKind({ ...base, equipment: 'yoga_mat' })).toBeNull()
    expect(warmupKind({ ...base, equipment: 'hangboard' })).toBeNull()
    expect(warmupKind({ ...base, equipment: 'barbell', type: 'timed_hold' })).toBeNull()
    expect(warmupKind({ ...base, equipment: 'barbell', track: undefined })).toBeNull()
  })
})

describe('warmupSets on the coach card', () => {
  it('bench press 80 kg: three ramps, the last one 90" before the first set', () => {
    const e = lift('gc-panca')
    expect(warmupSets(e, 80, 6)).toEqual([
      { kg: 40, reps: 8, restAfter: WARMUP_REST },
      { kg: 55, reps: 4, restAfter: WARMUP_REST },
      { kg: 70, reps: 2, restAfter: WARMUP_REST_HEAVY },
    ])
  })

  it('lat machine 90 kg: 50 × 6 then 70 × 3, like the tester asked', () => {
    expect(plan('gc-lat-machine')).toBe('50 kg × 6 · 70 kg × 3')
    expect(warmupSets(lift('gc-lat-machine'), 90, 5).map((s) => s.restAfter)).toEqual([WARMUP_REST, WARMUP_REST])
  })

  it('one light set on the one-joint lifts', () => {
    expect(plan('gc-alzate-laterali')).toBe('8 kg × 10')
    expect(plan('gc-alzate-cavo')).toBe('5 kg × 10')
    expect(plan('gc-push-down')).toBe('17,5 kg × 8')
    expect(plan('gc-curl-lat')).toBe('7,5 kg × 6')
    expect(plan('gc-pullover')).toBe('12 kg × 10')
  })

  it('bench press warms up longer than lateral raises', () => {
    expect(warmupSets(lift('gc-panca'), 80, 6).length).toBeGreaterThan(
      warmupSets(lift('gc-alzate-laterali'), 14, 10).length,
    )
  })

  it('weighted pull-ups: bodyweight first, then half the ballast', () => {
    expect(plan('gc-trazioni')).toBe('corpo libero × 5 · +5 kg × 3')
    // Half of 2 kg is no step worth a set
    expect(formatWarmup(lift('gc-trazioni'), warmupSets({ ...lift('gc-trazioni'), kgStep: 1 }, 2, 4))).toBe('corpo libero × 4')
  })

  it('a light multi-joint lift gets one set, a loaded one two', () => {
    expect(plan('gc-affondi')).toBe('10 kg × 8')
    expect(plan('gc-spinte')).toBe('14 kg × 6 · 18 kg × 3')
    expect(plan('gc-pulley')).toBe('25 kg × 6 · 35 kg × 3')
  })

  it('every lift of the card gets a warm-up, each set lighter than the next and than the real set', () => {
    for (const [track, e] of gc) {
      const work = e.targetKg ?? 0
      const sets = warmupSets(e, work, repsForSet(e, 1))
      expect(sets.length, track).toBeGreaterThan(0)
      expect(sets.length, track).toBeLessThanOrEqual(3)
      sets.forEach((s, i) => {
        expect(s.kg, track).toBeLessThan(work)
        if (i > 0) expect(s.kg, track).toBeGreaterThan(sets[i - 1].kg)
      })
    }
  })
})

describe('warmupSets', () => {
  const bench = { type: 'reps', track: 'b', equipment: 'barbell', name: 'Panca piana', illustration: 'bench-press', kgStep: 2.5 } as const

  it('follows the kilos of the first set, not the card', () => {
    expect(formatWarmup(bench, warmupSets(bench, 100, 5))).toBe('50 kg × 8 · 70 kg × 4 · 85 kg × 2')
  })

  it('never goes under the empty bar, and drops a ramp that would repeat it', () => {
    expect(formatWarmup(bench, warmupSets(bench, 30, 8))).toBe('20 kg × 8 · 22,5 kg × 3')
    expect(formatWarmup(bench, warmupSets(bench, 30, 8, 15))).toBe('15 kg × 8 · 22,5 kg × 3')
    // 50% and 75% of 25 both round to the bar
    expect(formatWarmup(bench, warmupSets(bench, 25, 8))).toBe('20 kg × 8')
  })

  it('nothing with no kilos, or too few to go lighter', () => {
    expect(warmupSets(bench, 0, 8)).toEqual([])
    expect(warmupSets(bench, 20, 8)).toEqual([])
    const raise = { type: 'reps', track: 'r', equipment: 'dumbbells', name: 'Alzate laterali', illustration: 'lateral-raise', kgStep: 2 } as const
    expect(warmupSets(raise, 2, 12)).toEqual([])
    const pullUps = { type: 'reps', track: 'p', equipment: 'pull_up_bar', name: 'Trazioni', illustration: 'weighted-pullup', kgStep: 1 } as const
    expect(warmupSets(pullUps, 0, 6)).toEqual([])
  })

  it('a warm-up changed by hand comes back as it was, with the same kilos on the first set', () => {
    const saved = { workKg: 80, sets: [{ kg: 45, reps: 10 }, { kg: 60, reps: 3 }] }
    expect(formatWarmup(bench, warmupSets(bench, 80, 6, undefined, saved))).toBe('45 kg × 10 · 60 kg × 3')
    // A heavy lift: the longer rest before the real set
    expect(warmupSets(bench, 80, 6, undefined, saved).map((s) => s.restAfter)).toEqual([WARMUP_REST, WARMUP_REST_HEAVY])
  })

  it('a warm-up changed by hand moves with the first set, on the ramp\'s steps', () => {
    const saved = { workKg: 80, sets: [{ kg: 45, reps: 10 }, { kg: 60, reps: 3 }] }
    // 45 and 60 of 80 → 50,6 and 67,5 of 90, on 5 kg from 40 up
    expect(formatWarmup(bench, warmupSets(bench, 90, 6, undefined, saved))).toBe('50 kg × 10 · 70 kg × 3')
    // Never under the bar, never as heavy as the set
    expect(formatWarmup(bench, warmupSets(bench, 30, 6, undefined, { workKg: 80, sets: [{ kg: 20, reps: 10 }, { kg: 79, reps: 1 }] }))).toBe(
      '20 kg × 10',
    )
  })

  it('pull-ups: bodyweight stays bodyweight, the ballast moves', () => {
    const pullUps = { type: 'reps', track: 'p', equipment: 'pull_up_bar', name: 'Trazioni', illustration: 'weighted-pullup', kgStep: 1 } as const
    const saved = { workKg: 10, sets: [{ kg: 0, reps: 6 }, { kg: 6, reps: 2 }] }
    expect(formatWarmup(pullUps, warmupSets(pullUps, 15, 5, undefined, saved))).toBe('corpo libero × 6 · +9 kg × 2')
  })

  it('back to the ramp when nothing of the saved warm-up is left', () => {
    const saved = { workKg: 100, sets: [{ kg: 95, reps: 1 }] }
    expect(formatWarmup(bench, warmupSets(bench, 50, 5, undefined, saved))).toBe(formatWarmup(bench, warmupSets(bench, 50, 5)))
  })
})

describe('the climbing programs', () => {
  it('warm up the weighted pull-ups with the ballast, and leave the push-ups alone', () => {
    const h = lifts(home as unknown as TrainingProgram)
    const l = lifts(lead as unknown as TrainingProgram)
    const homePullUps = h.get('home-trazioni-zavorrate')!
    expect(formatWarmup(homePullUps, warmupSets(homePullUps, 12, 4))).toBe('corpo libero × 4 · +6 kg × 3')
    const leadPullUps = l.get('lead_autumn_2026-trazioni-zavorrate')!
    expect(formatWarmup(leadPullUps, warmupSets(leadPullUps, 8, 5))).toBe('corpo libero × 5 · +4 kg × 3')
    expect(warmupKind(l.get('lead_autumn_2026-piegamenti')!)).toBeNull()
    expect(warmupKind(l.get('lead_autumn_2026-hammer-curl-con-manubri')!)).toBe('light')
  })
})

describe('muscleGroup', () => {
  it('sorts the coach card by muscle group', () => {
    const groups = Object.fromEntries([...gc.keys()].map((t) => [t, muscleGroup(lift(t))]))
    expect(groups).toEqual({
      'gc-trazioni': 'dorso',
      'gc-lat-machine': 'dorso',
      'gc-pullover': 'dorso',
      'gc-pulley': 'dorso',
      'gc-spinte': 'petto',
      'gc-panca': 'petto',
      'gc-multipower-inclinata': 'petto',
      'gc-deltoidi-post': 'spalle',
      'gc-alzate-laterali': 'spalle',
      'gc-alzate-cavo': 'spalle',
      'gc-alzate-muro': 'spalle',
      'gc-curl-lat': 'bicipiti',
      'gc-curl-corda': 'bicipiti',
      'gc-push-down': 'tricipiti',
      'gc-push-down-singolo': 'tricipiti',
      'gc-affondi': 'gambe',
      'gc-stacchi-rumeni': 'gambe',
      'gc-hyperextension': 'gambe',
      'gc-squat-bulgaro': 'gambe',
    })
  })

  it('knows every lift of the other programs', () => {
    for (const program of [home, lead, girlfriend, hypertrophy, margherita, travel]) {
      for (const e of lifts(program as unknown as TrainingProgram).values()) {
        expect(muscleGroup(e), e.name).not.toBeNull()
      }
    }
  })

  it('tells look-alike names apart', () => {
    const g = (name: string) => muscleGroup({ name, illustration: 'default' })
    expect(g('Ring Row (Tempo Lento)')).toBe('dorso')
    expect(g('Hanging Leg Raises')).toBe('core')
    expect(g('Ginocchia al petto appeso')).toBe('core')
    expect(g('Calf Raise Monopodalico')).toBe('gambe')
    expect(g('Reverse Wrist Curl')).toBe('avambracci')
    expect(g('DB Seated Shoulder Press')).toBe('spalle')
    expect(g('Estensione tricipiti sopra la testa con manubrio a un braccio')).toBe('tricipiti')
    expect(g('Piegamenti con piedi rialzati')).toBe('petto')
    expect(g('Piegamenti a mani strette con piedi rialzati')).toBe('petto')
    expect(g('Alzate laterali con manubri')).toBe('spalle')
  })
})

describe('warmedUpBy', () => {
  it('skips the lat machine and the rows after the pull-ups', () => {
    const pullUps = lift('gc-trazioni')
    expect(warmedUpBy(lift('gc-lat-machine'), [pullUps])).toBe(pullUps)
    expect(warmedUpBy(lift('gc-pulley'), [lift('gc-curl-corda'), pullUps])).toBe(pullUps)
    expect(warmedUpBy(lift('gc-pullover'), [lift('gc-lat-machine')])).toBe(lift('gc-lat-machine'))
  })

  it('still warms up a lift after another muscle group (the lat machine after the bench)', () => {
    expect(warmedUpBy(lift('gc-lat-machine'), [lift('gc-panca')])).toBeNull()
    expect(warmedUpBy(lift('gc-push-down'), [lift('gc-curl-lat')])).toBeNull()
    expect(warmedUpBy(lift('gc-lat-machine'), [])).toBeNull()
  })

  it('still warms up the lateral raises after raised-feet push-ups', () => {
    const leadLifts = lifts(lead as unknown as TrainingProgram)
    const push = leadLifts.get('lead_autumn_2026-piegamenti-con-piedi-rialzati')!
    const raises = leadLifts.get('lead_autumn_2026-alzate-laterali-con-manubri')!
    expect(muscleGroup(push)).toBe('petto')
    expect(warmedUpBy(raises, [push])).toBeNull()
  })

  it('still warms up a heavier lift after a lighter one of the same group', () => {
    expect(warmedUpBy(lift('gc-lat-machine'), [lift('gc-pullover')])).toBeNull()
    expect(warmedUpBy(lift('gc-stacchi-rumeni'), [lift('gc-affondi')])).toBeNull()
    expect(warmedUpBy(lift('gc-panca'), [lift('gc-multipower-inclinata')])).toBeNull()
  })

  it('counts a lift that has no warm-up of its own (bodyweight pull-ups) as warming up', () => {
    const bodyweight = { type: 'reps', equipment: 'pull_up_bar', name: 'Trazioni', illustration: 'weighted-pullup' } as const
    expect(warmedUpBy(lift('gc-lat-machine'), [bodyweight])).toBe(bodyweight)
    // A hang on the board warms nothing up
    const hang = { type: 'timed_hold', equipment: 'hangboard', name: 'Trazioni sul trave', illustration: 'default' } as const
    expect(warmedUpBy(lift('gc-lat-machine'), [hang])).toBeNull()
  })
})

describe('warmupCue', () => {
  it('names the lift on the first set only', () => {
    const e = lift('gc-panca')
    expect(warmupCue(e, { kg: 40, reps: 8 }, 0, 3)).toBe('Panca piana. Riscaldamento 1 di 3: 40 kg per 8')
    expect(warmupCue(e, { kg: 55, reps: 4 }, 1, 3)).toBe('Riscaldamento 2 di 3: 55 kg per 4')
    expect(warmupCue(lift('gc-trazioni'), { kg: 0, reps: 5 }, 0, 2)).toBe(
      'Trazioni zavorrate. Riscaldamento 1 di 2: corpo libero per 5',
    )
  })
})

describe('pairWarmups', () => {
  const set = (kg: number, reps: number, restAfter: number) => ({ kg, reps, restAfter })
  const partner = { name: 'Spinte con manubri', equipment: 'dumbbells' as const }

  it('alternates the two lifts, resting only after each pair, the longer rest', () => {
    const paired = pairWarmups([set(0, 5, 60), set(5, 3, 90)], [set(14, 6, 60), set(18, 3, 60)], partner)
    expect(paired.map((s) => [s.kg, s.restAfter, s.lift?.name ?? null])).toEqual([
      [0, 0, null],
      [14, 60, 'Spinte con manubri'],
      [5, 0, null],
      [18, 90, 'Spinte con manubri'],
    ])
  })

  it('keeps the extra sets of the longer warm-up, with their own rest', () => {
    const paired = pairWarmups([set(40, 8, 60), set(55, 4, 60), set(70, 2, 90)], [set(8, 10, 60)], partner)
    expect(paired.map((s) => [s.kg, s.restAfter])).toEqual([
      [40, 0],
      [8, 60],
      [55, 60],
      [70, 90],
    ])
  })
})
