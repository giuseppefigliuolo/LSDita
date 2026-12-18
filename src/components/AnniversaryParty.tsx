import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useToday } from '../hooks/useToday'
import { useWorkoutStore } from '../store/useWorkoutStore'
import { useLogbookStore } from '../store/useLogbookStore'
import { useSettingsStore } from '../store/useSettingsStore'
import { useUpdateHoldStore } from '../store/useUpdateHoldStore'
import { useWhatsNewStore } from '../store/useWhatsNewStore'
import { useCloudStore } from '../cloud/useCloudStore'
import { isSessionRoute } from '../utils/updateGate'
import { anniversaryDue, readCelebratedYears, saveCelebratedYears, type Anniversary } from '../utils/anniversary'

type Poster = typeof import('./AnniversaryCelebration').default

/** Lets the screen the app opened on show itself before the party starts */
const SHOW_DELAY_MS = 900

/**
 * "Un anno di LSDita": on an anniversary of the first finished session, the
 * party, once. Like the "Novità" sheet it waits for a screen where it can't
 * get in the way: never during a session (workout, timer, warm-up, tests),
 * an open editor or another celebration, nor over the "Novità" sheet, the
 * login ticket or the cloud's "which data do you keep?" question.
 */
export default function AnniversaryParty() {
  const { pathname } = useLocation()
  const today = useToday()
  const workouts = useWorkoutStore((s) => s.completedWorkouts)
  const climbs = useLogbookStore((s) => s.climbs)
  const ptMode = useSettingsStore((s) => s.ptMode)
  const holds = useUpdateHoldStore((s) => s.holds)
  const whatsNewOpen = useWhatsNewStore((s) => s.pending.length > 0 || s.history != null)
  const syncQuestion = useCloudStore((s) => s.question != null)
  const [celebrated, setCelebrated] = useState(readCelebratedYears)
  const [party, setParty] = useState<Anniversary | null>(null)
  // The poster is a chunk of its own, fetched once a party is due; if it can't
  // load, there is no party (and nothing breaks)
  const [Poster, setPoster] = useState<Poster | null>(null)

  const due = useMemo(
    () => anniversaryDue({ workouts, climbs, today, celebrated }),
    [workouts, climbs, today, celebrated],
  )
  const safe = !isSessionRoute(pathname) && pathname !== '/login' && holds === 0 && !whatsNewOpen && !syncQuestion

  useEffect(() => {
    if (!due || Poster) return
    let live = true
    import('./AnniversaryCelebration').then(
      (module) => live && setPoster(() => module.default),
      () => {},
    )
    return () => {
      live = false
    }
  }, [due, Poster])

  useEffect(() => {
    if (!due || !Poster || party || !safe) return
    const timer = setTimeout(() => {
      // Counted as celebrated as soon as it shows: a reload doesn't throw it again
      saveCelebratedYears(due.years)
      setCelebrated(due.years)
      setParty(due)
    }, SHOW_DELAY_MS)
    return () => clearTimeout(timer)
  }, [due, Poster, party, safe])

  if (!party || !Poster) return null
  return <Poster anniversary={party} ptMode={ptMode} onClose={() => setParty(null)} />
}
