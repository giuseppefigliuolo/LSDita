import { create } from 'zustand'
import {
  browserStorageApi,
  requestStorageProtection,
  type StorageProtection,
} from '../utils/persistentStorage'
import { useLogbookStore } from './useLogbookStore'
import { useWorkoutStore } from './useWorkoutStore'

/** What Impostazioni › Dati shows; null until the browser has answered */
export const useStorageProtectionStore = create<{ status: StorageProtection | null }>(() => ({
  status: null,
}))

function hasData(): boolean {
  return (
    useWorkoutStore.getState().completedWorkouts.length > 0 ||
    useLogbookStore.getState().climbs.length > 0
  )
}

function localMemory() {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

let started = false

/**
 * Checks the storage on app start (asking for it if there is already data)
 * and again the moment the first workout or climb is saved.
 */
export function watchStorageProtection(): void {
  if (started) return
  started = true

  const check = () =>
    requestStorageProtection({ api: browserStorageApi(), hasData: hasData(), memory: localMemory() })
      .then((status) => useStorageProtectionStore.setState({ status }))

  void check()
  let had = hasData()
  const onChange = () => {
    const now = hasData()
    if (now && !had) void check()
    had = now
  }
  useWorkoutStore.subscribe(onChange)
  useLogbookStore.subscribe(onChange)
}
