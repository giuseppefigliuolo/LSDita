import type { Climb } from '../types'
import { newMaxAfterSave, type NewMax } from './climbGrades'

/**
 * "Progetti in corso": only the climbs the user pinned from the climb's sheet,
 * and only while they are still projects. A pinned climb that is already a send
 * stays out. Oldest first, so the longest siege sits on top.
 */
export function pinnedProjects(climbs: Climb[]): Climb[] {
  return climbs
    .filter((c) => c.pinned === true && c.ascentType === 'project')
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** One more go on the project. Old data may have no count yet: it starts at 1 */
export function addAttempt(climb: Climb): Partial<Climb> {
  return { attempts: (climb.attempts ?? 0) + 1 }
}

/**
 * "Chiusa!": the project becomes a redpoint on `today`, the day of the send,
 * which puts it on top of the logbook. The attempts already counted stay as
 * they are, and the pin goes: a send is no longer followed.
 */
export function closeProject(climb: Climb, today: string): Climb {
  return {
    ...climb,
    ascentType: 'redpoint',
    attempts: Math.max(1, climb.attempts ?? 1),
    date: today,
    pinned: undefined,
  }
}

/** The closed project and the new max it brings, if it beats the hardest send */
export function closeProjectInLogbook(
  climbs: Climb[],
  id: string,
  today: string,
): { closed: Climb; newMax: NewMax | null } | null {
  const climb = climbs.find((c) => c.id === id)
  if (!climb || climb.ascentType !== 'project') return null
  const closed = closeProject(climb, today)
  return { closed, newMax: newMaxAfterSave(climbs, closed) }
}
