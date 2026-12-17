import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const ASSIGNED_PROGRAMS_KEY = 'LSDita-assigned-programs'

/**
 * The programs the signed-in account is given (Supabase `user_programs`),
 * kept on the phone so the choice holds offline. An empty list means no
 * limit: every program, as without an account. Not in the backup: it's the
 * account's, not the user's data.
 */
interface AssignedProgramsStore {
  programs: string[]
  setPrograms: (programs: string[]) => void
  clear: () => void
}

export const useAssignedProgramsStore = create<AssignedProgramsStore>()(
  persist(
    (set) => ({
      programs: [],
      setPrograms: (programs) => set({ programs: [...new Set(programs)].sort() }),
      clear: () => set({ programs: [] }),
    }),
    { name: ASSIGNED_PROGRAMS_KEY }
  )
)
