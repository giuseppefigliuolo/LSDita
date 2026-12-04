import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { APP_VERSION, useWhatsNewStore } from '../../store/useWhatsNewStore'
import { useUpdateHoldStore } from '../../store/useUpdateHoldStore'
import { isSessionRoute } from '../../utils/updateGate'
import WhatsNewSheet from './WhatsNewSheet'

/** Lets the screen the app opened on show itself before the sheet slides up */
const SHOW_DELAY_MS = 700

/**
 * Shows the "Novità" sheet after an update, on the first screen where it
 * can't get in the way: not during a session (workout, timer, warm-up, tests)
 * and not over an open editor, the same screens that hold the update itself.
 * Also shows the history opened from Impostazioni.
 */
export default function WhatsNew() {
  const { pathname } = useLocation()
  const holds = useUpdateHoldStore((s) => s.holds)
  const { pending, history, close } = useWhatsNewStore()
  const safe = !isSessionRoute(pathname) && holds === 0
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // Once ready it stays so: the guard below still hides it on an unsafe screen
    if (!safe || pending.length === 0) return
    const timer = setTimeout(() => setReady(true), SHOW_DELAY_MS)
    return () => clearTimeout(timer)
  }, [safe, pending.length])

  if (history) return <WhatsNewSheet entries={history} current={APP_VERSION} mode="history" onClose={close} />
  if (ready && safe && pending.length > 0) {
    return <WhatsNewSheet entries={pending} current={APP_VERSION} mode="after-update" onClose={close} />
  }
  return null
}
