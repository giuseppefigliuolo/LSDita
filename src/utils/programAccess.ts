/**
 * Which programs an account may use (assigned in Supabase `user_programs`).
 * No assignment (or no account) is no limit: every program, as before. The
 * uploaded "custom" program is always allowed. Only the coach's programs →
 * the app is in PT mode for good; only climbing ones → never in PT mode.
 */
import { isPtProgram } from '../store/useSettingsStore'
import { isBuiltInProgram, type BuiltInProgramId } from './programLoader'
import type { ProgramId } from '../types'

export interface ProgramAccess {
  /** null: no limit */
  allowed: BuiltInProgramId[] | null
  /** The climbing programs may be used (PT mode off) */
  climbing: boolean
  /** The coach's programs may be used (PT mode on) */
  pt: boolean
}

/** Unknown ids (a typo in the dashboard, a program of a newer version) are left out */
export function programAccess(assigned: readonly string[]): ProgramAccess {
  const allowed = assigned.filter(isBuiltInProgram)
  if (allowed.length === 0) return { allowed: null, climbing: true, pt: true }
  return {
    allowed,
    climbing: allowed.some((id) => !isPtProgram(id)),
    pt: allowed.some((id) => isPtProgram(id)),
  }
}

export function isProgramAllowed(access: ProgramAccess, id: ProgramId): boolean {
  return id === 'custom' || access.allowed == null || (access.allowed as ProgramId[]).includes(id)
}

/** Both modes allowed: Impostazioni keeps the PT switch */
export function canSwitchMode(access: ProgramAccess): boolean {
  return access.climbing && access.pt
}

interface CurrentSettings {
  ptMode: boolean
  selectedProgram: ProgramId
  hasCustom: boolean
  /** What setPtMode would select (ptModeProgram) for the other mode */
  programForMode: (on: boolean) => ProgramId
}

/**
 * What to change so the app uses only what the account may: the mode and
 * program to switch to, or null when the current ones are fine. The program
 * the switch would pick comes first, then the first assigned one in the list.
 */
export function programFix(
  access: ProgramAccess,
  s: CurrentSettings,
  order: readonly ProgramId[]
): { ptMode: boolean; program: ProgramId } | null {
  if (access.allowed == null) return null
  const ptMode = access.pt && !access.climbing ? true : access.climbing && !access.pt ? false : s.ptMode
  const fits = (id: ProgramId) =>
    id === 'custom' ? s.hasCustom : isProgramAllowed(access, id) && isPtProgram(id) === ptMode

  if (ptMode === s.ptMode && fits(s.selectedProgram)) return null
  const candidates = [
    ptMode === s.ptMode ? null : s.programForMode(ptMode),
    ...order,
  ].filter((id): id is ProgramId => id != null && id !== 'custom')
  const program = candidates.find(fits)
  // Nothing assigned fits the mode: can't happen (the mode comes from the assignment)
  if (!program) return null
  return { ptMode, program }
}
