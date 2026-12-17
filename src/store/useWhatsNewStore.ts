import { create } from 'zustand'
import { CHANGELOG, type ChangelogEntry } from '../data/changelog'
import { entriesUpTo, notesToShow, SEEN_VERSION_KEY } from '../utils/whatsNew'
import { AUTH_SKIPPED_KEY } from '../cloud/config'
import { ASSIGNED_PROGRAMS_KEY } from './useAssignedProgramsStore'

export const APP_VERSION: string = import.meta.env.VITE_APP_VERSION

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeSeenVersion() {
  try {
    localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION)
  } catch {
    // Without storage the notes may show again next launch: harmless
  }
}

/** Not data: the "Salta" of the login screen, tapped on a first install; the account's programs */
const NOT_DATA = new Set([SEEN_VERSION_KEY, AUTH_SKIPPED_KEY, ASSIGNED_PROGRAMS_KEY])

/** Any of the user's data from an earlier version (the persisted stores) */
export function hasAppData(): boolean {
  try {
    return Object.keys(localStorage).some((key) => key.startsWith('LSDita-') && !NOT_DATA.has(key))
  } catch {
    return false
  }
}

/** Decided once per page load, before anything else writes to storage */
function launchNotes(): ChangelogEntry[] {
  const seen = readStorage(SEEN_VERSION_KEY)
  const notes = notesToShow(CHANGELOG, { seen, current: APP_VERSION, hasData: hasAppData() })
  // Nothing to tell (first install, same version): remember this version now
  if (notes.length === 0 && seen !== APP_VERSION) writeSeenVersion()
  return notes
}

/**
 * The "Novità" sheet: the notes of an update just loaded (`pending`, shown on
 * the first safe screen) and the full history opened from Impostazioni.
 */
interface WhatsNewStore {
  /** Notes of the versions since the last launch, not seen yet */
  pending: ChangelogEntry[]
  /** The history asked for from Impostazioni */
  history: ChangelogEntry[] | null
  /** Closes the sheet; the pending notes count as seen */
  close: () => void
  openHistory: () => void
}

export const useWhatsNewStore = create<WhatsNewStore>()((set) => ({
  pending: launchNotes(),
  history: null,
  close: () => {
    writeSeenVersion()
    set({ pending: [], history: null })
  },
  openHistory: () => set({ history: entriesUpTo(CHANGELOG, APP_VERSION) }),
}))
