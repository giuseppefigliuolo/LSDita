import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { motion, AnimatePresence, useIsPresent } from 'framer-motion'
import { useUpdateHoldStore } from '../../store/useUpdateHoldStore'
import { canApplyUpdate, isSessionRoute } from '../../utils/updateGate'
import { watchUpdates, type UpdateStatus, type UpdateWatcher } from '../../utils/swUpdates'
import PosterPill from './PosterPill'
import { APP_VERSION } from '../../store/useWhatsNewStore'
import { parseChangelog, upcomingHeadline } from '../../utils/whatsNew'
import type { ChangelogEntry } from '../../data/changelog'
import { RADIUS } from '../../styles/tokens'

/** How often an open app asks the server for a new version */
const CHECK_INTERVAL_MS = 60_000
/**
 * Pause between reaching a safe screen and applying, so the user sees where
 * they landed and the tiny "updating" pill before the page refreshes. Going
 * back into a session in the meantime cancels it.
 */
const SETTLE_MS = 1_500
/** Time the new version gets to take over before the "Aggiorna" button shows */
const TAKEOVER_MS = 3_000
/**
 * An automatic reload this recent and yet another update to apply: ask with
 * the button instead of reloading again, so the app can never loop.
 */
const RELOAD_GUARD_MS = 60_000
const RELOAD_KEY = 'LSDita-update-reload'

// The worker that served this page, read before anything can replace it
const pageWorker = 'serviceWorker' in navigator ? navigator.serviceWorker.controller : null

let started: Promise<UpdateWatcher | null> | undefined

/** Registers the service worker once (production builds only) and follows it */
function startWatcher(): Promise<UpdateWatcher | null> {
  started ??= (async () => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return null
    const base = import.meta.env.BASE_URL
    try {
      const registration = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base })
      return watchUpdates(registration, navigator.serviceWorker, { baseline: pageWorker })
    } catch {
      return null // e.g. private mode: the app runs without offline support
    }
  })()
  return started
}

function useUpdateWatcher(): [UpdateWatcher | null, UpdateStatus] {
  const [watcher, setWatcher] = useState<UpdateWatcher | null>(null)
  useEffect(() => {
    let alive = true
    void startWatcher().then((w) => alive && setWatcher(w))
    return () => {
      alive = false
    }
  }, [])
  const subscribe = useCallback((onChange: () => void) => watcher?.subscribe(onChange) ?? (() => {}), [watcher])
  const status = useSyncExternalStore(subscribe, () => watcher?.status() ?? 'none')
  return [watcher, status]
}

function reloadedRecently(): boolean {
  try {
    return Date.now() - Number(sessionStorage.getItem(RELOAD_KEY)) < RELOAD_GUARD_MS
  } catch {
    return false
  }
}

function reload(automatic: boolean) {
  if (automatic) {
    try {
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
    } catch {
      // Without storage the guard is off; the reload is still into the new version
    }
  }
  window.location.reload()
}

/**
 * Applies new versions on its own, but only when nothing would be lost. A new
 * service worker installs in the background and waits; it takes over (and the
 * page reloads) once the user is off the session screens and no editor is
 * open, or on the next app start. If that doesn't happen within a few seconds,
 * an "Aggiorna" button does it on tap.
 */
export default function AppUpdater() {
  const { pathname } = useLocation()
  const holds = useUpdateHoldStore((s) => s.holds)
  const [watcher, status] = useUpdateWatcher()

  // Look for a new version every minute, when the app comes back to the
  // foreground (iOS pauses timers in the background) and on every safe screen
  useEffect(() => {
    if (!watcher) return
    const interval = setInterval(() => watcher.check(true), CHECK_INTERVAL_MS)
    const onForeground = () => {
      if (document.visibilityState === 'visible') watcher.check()
    }
    document.addEventListener('visibilitychange', onForeground)
    window.addEventListener('pageshow', onForeground)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onForeground)
      window.removeEventListener('pageshow', onForeground)
    }
  }, [watcher])

  const safeScreen = !isSessionRoute(pathname)
  useEffect(() => {
    if (watcher && safeScreen) watcher.check()
  }, [watcher, safeScreen, pathname])

  const canApply = canApplyUpdate({ updateWaiting: status !== 'none', pathname, holds })

  return (
    <AnimatePresence>
      {canApply && watcher && <ApplyUpdate key="update" watcher={watcher} status={status} />}
    </AnimatePresence>
  )
}

/**
 * The headline of the version waiting to load, from the changelog.json
 * published with it (the running bundle can't know it). Straight from the
 * network: the service worker doesn't precache it. Offline, or with a server
 * that has none, the banner simply goes without.
 */
function useUpcomingHeadline(enabled: boolean): ChangelogEntry | undefined {
  const [entry, setEntry] = useState<ChangelogEntry>()
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}changelog.json`, { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setEntry(upcomingHeadline(parseChangelog(data), APP_VERSION)))
      .catch(() => {})
    return () => controller.abort()
  }, [enabled])
  return entry
}

/**
 * - settling: just landed on a safe screen
 * - applying: the new version was asked to take over by itself
 * - offer: it didn't within TAKEOVER_MS (or the loop guard held it): button
 * - tapped: the user asked for it with the button
 * - stuck: not even the button worked; only closing the app will
 */
type Stage = 'settling' | 'applying' | 'offer' | 'tapped' | 'stuck'

/** Mounted only while an update waits and the screen is safe: leaving resets it */
function ApplyUpdate({ watcher, status }: { watcher: UpdateWatcher; status: UpdateStatus }) {
  const [stage, setStage] = useState<Stage>('settling')
  const headline = useUpcomingHeadline(stage === 'offer')
  // Still mounted for its exit animation after a session started: hands off
  const present = useIsPresent()

  useEffect(() => {
    if (!present) return
    let takeover: ReturnType<typeof setTimeout> | undefined
    const settle = setTimeout(() => {
      if (reloadedRecently()) {
        setStage('offer')
        return
      }
      setStage('applying')
      watcher.activate()
      takeover = setTimeout(() => setStage((s) => (s === 'applying' ? 'offer' : s)), TAKEOVER_MS)
    }, SETTLE_MS)
    return () => {
      clearTimeout(settle)
      clearTimeout(takeover)
    }
  }, [present, watcher])

  // Reload only once the new version serves the page: never into the old one
  useEffect(() => {
    if (present && status === 'ready' && (stage === 'applying' || stage === 'tapped')) {
      reload(stage === 'applying')
    }
  }, [present, status, stage])

  useEffect(() => {
    if (stage !== 'tapped') return
    const giveUp = setTimeout(() => setStage('stuck'), TAKEOVER_MS)
    return () => clearTimeout(giveUp)
  }, [stage])

  const applyNow = () => {
    setStage('tapped')
    watcher.activate()
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+0.5rem)] z-100 flex justify-center px-4">
      <motion.div
        initial={{ y: -12, opacity: 0, rotate: -4 }}
        animate={{ y: 0, opacity: 1, rotate: -2 }}
        exit={{ y: -12, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 26 }}
      >
        {stage === 'offer' ? (
          <div className="flex flex-col items-center">
            <motion.button
              type="button"
              onClick={applyNow}
              whileTap={{ x: 2, y: 2, boxShadow: '0 0 0 var(--color-shadow)' }}
              className="pointer-events-auto flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-line bg-mustard py-1.5 pr-1.5 pl-3.5 font-mono text-xs font-bold text-ink uppercase tracking-[0.1em] shadow-[2px_2px_0_var(--color-shadow)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet"
            >
              <span aria-hidden>✺</span>
              Nuova versione pronta
              <span className="rounded-full bg-plum px-2.5 py-1 text-cream">Aggiorna</span>
            </motion.button>
            {headline && (
              <motion.p
                data-testid="update-headline"
                initial={{ y: -6, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className="mt-1.5 max-w-[18.5rem] rotate-3 border-2 border-line bg-surface px-3 py-2 text-center shadow-[2px_2px_0_var(--color-shadow)]"
                style={{ borderRadius: RADIUS.card }}
              >
                <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                  In arrivo · v{headline.version}
                </span>
                <span className="mt-0.5 block text-[13px] font-bold leading-snug text-ink">{headline.title}</span>
              </motion.p>
            )}
          </div>
        ) : (
          <div role="status">
            <PosterPill variant="ink" className="shadow-[2px_2px_0_var(--color-mustard)]">
              {stage === 'stuck' ? 'Chiudi e riapri LSDita per aggiornare' : '✺ Aggiorno LSDita…'}
            </PosterPill>
          </div>
        )}
      </motion.div>
    </div>
  )
}
