import { useEffect, type ReactNode } from 'react'
import Button from '../ui/Button'
import { PageLoad, PageStatus } from './PageLoad'
import { useSettingsStore } from '../../store/useSettingsStore'
import { programSource } from '../../utils/getProgram'
import { loadProgram, useProgramDataStore } from '../../utils/programLoader'

/**
 * Renders a page that reads the program once the program in use is loaded
 * (each program is its own chunk). main.tsx waits for it before the first
 * paint and Impostazioni loads a program before switching to it, so this
 * only shows when the program changes some other way (a restored backup): a
 * short "Carico il programma…", faded in late so a quick load doesn't flash.
 */
export default function ProgramGate({ children }: { children: ReactNode }) {
  const selected = useSettingsStore((s) => s.selectedProgram)
  const hasCustom = useSettingsStore((s) => s.customProgram != null)
  const source = programSource(selected, hasCustom)
  const ready = useProgramDataStore((s) => source == null || s.programs[source] != null)
  const failed = useProgramDataStore((s) => source != null && s.failed[source] === true)

  useEffect(() => {
    // The error screen offers a retry instead of looping
    if (source && !ready && !failed) loadProgram(source).catch(() => {})
  }, [source, ready, failed])

  if (ready) return children
  if (!failed) return <PageLoad label="Carico il programma…" />

  return (
    <PageStatus>
      <p className="font-poster text-2xl leading-tight">Programma non disponibile</p>
      <p className="text-[15px] text-brown">Non riesco a caricarlo: controlla la connessione e riprova.</p>
      <Button variant="ghost" onClick={() => source && loadProgram(source).catch(() => {})}>
        Riprova
      </Button>
    </PageStatus>
  )
}
