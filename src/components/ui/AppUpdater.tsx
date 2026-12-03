import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { motion, AnimatePresence } from 'framer-motion'
import { useUpdateHoldStore } from '../../store/useUpdateHoldStore'
import { canApplyUpdate } from '../../utils/updateGate'
import PosterPill from './PosterPill'

/** How often an open app asks the server for a new version */
const CHECK_INTERVAL_MS = 60_000
/**
 * Pause between reaching a safe screen and reloading, so the user sees where
 * they landed and the tiny "updating" pill before the page refreshes. Going
 * back into a session in the meantime cancels it.
 */
const SETTLE_MS = 1_500
/** Reload ourselves if the new service worker hasn't taken over by then */
const FALLBACK_RELOAD_MS = 3_000

/**
 * Applies new versions on its own, but only when nothing would be lost. A new
 * service worker installs in the background and waits; it takes over (and the
 * page reloads) once the user is off the session screens and no editor is
 * open, or on the next app start.
 */
export default function AppUpdater() {
  const { pathname } = useLocation()
  const holds = useUpdateHoldStore((s) => s.holds)

  const {
    needRefresh: [updateWaiting],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      setInterval(() => {
        void registration.update()
      }, CHECK_INTERVAL_MS)
    },
  })

  const canApply = canApplyUpdate({ updateWaiting, pathname, holds })
  const canApplyRef = useRef(canApply)
  useEffect(() => {
    canApplyRef.current = canApply
  }, [canApply])

  useEffect(() => {
    if (!canApply) return
    let fallback: ReturnType<typeof setTimeout> | undefined
    const settle = setTimeout(() => {
      // The page reloads when the new service worker takes control
      void updateServiceWorker(true)
      fallback = setTimeout(() => {
        if (canApplyRef.current) window.location.reload()
      }, FALLBACK_RELOAD_MS)
    }, SETTLE_MS)
    return () => {
      clearTimeout(settle)
      clearTimeout(fallback)
    }
  }, [canApply, updateServiceWorker])

  // Shown only on a safe screen, in the moment before the reload
  return (
    <AnimatePresence>
      {canApply && (
        <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+0.5rem)] z-100 flex justify-center">
          <motion.div
            role="status"
            initial={{ y: -12, opacity: 0, rotate: -4 }}
            animate={{ y: 0, opacity: 1, rotate: -2 }}
            exit={{ y: -12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          >
            <PosterPill variant="ink" className="shadow-[2px_2px_0_var(--color-mustard)]">
              ✺ Aggiorno LSDita…
            </PosterPill>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
