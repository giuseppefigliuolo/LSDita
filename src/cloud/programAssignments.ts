/**
 * The account's programs: read from Supabase `user_programs` after each
 * check, kept in useAssignedProgramsStore, and applied to the settings (PT
 * mode, selected program) when the screen allows it.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { ptModeProgram, useSettingsStore } from '../store/useSettingsStore'
import { useAssignedProgramsStore } from '../store/useAssignedProgramsStore'
import { prepareProgram, programOptions } from '../utils/getProgram'
import { programAccess, programFix } from '../utils/programAccess'

const TABLE = 'user_programs'

/**
 * Reads the account's assignments. A failed read (offline, table not made
 * yet) keeps the ones known: returns false.
 */
export async function fetchAssignments(client: SupabaseClient, userId: string): Promise<boolean> {
  try {
    const { data, error } = await client.from(TABLE).select('program_id').eq('user_id', userId)
    if (error || !Array.isArray(data)) return false
    const ids = (data as { program_id: unknown }[])
      .map((r) => r.program_id)
      .filter((id): id is string => typeof id === 'string')
    useAssignedProgramsStore.getState().setPrograms(ids)
    return true
  } catch {
    return false
  }
}

/**
 * Switches mode and program to assigned ones, if the current ones aren't;
 * without assignments, away from a personal card
 */
export async function enforceProgramAccess(): Promise<void> {
  const access = programAccess(useAssignedProgramsStore.getState().programs)
  const s = useSettingsStore.getState()
  const hasCustom = s.customProgram != null
  const fix = programFix(
    access,
    {
      ptMode: s.ptMode,
      selectedProgram: s.selectedProgram,
      hasCustom,
      programForMode: (on) => ptModeProgram({ ...s, hasCustom }, on),
    },
    programOptions.map((o) => o.id)
  )
  if (!fix) return
  // Loaded first, so the screen never shows a program that isn't there
  await prepareProgram(fix.program).catch(() => {})
  const store = useSettingsStore.getState()
  if (store.ptMode !== fix.ptMode) store.setPtMode(fix.ptMode)
  if (useSettingsStore.getState().selectedProgram !== fix.program) {
    useSettingsStore.getState().setSelectedProgram(fix.program)
  }
}
