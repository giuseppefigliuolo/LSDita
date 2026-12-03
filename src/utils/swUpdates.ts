/**
 * Follows the app's service worker registration and says whether a new
 * version is on the phone. It reads the registration itself instead of
 * trusting update events: workbox-window stops listening after the first
 * update it didn't start, so a retry after a failed install (bad signal, iOS
 * suspending the app mid-download) used to go unnoticed until the app was
 * closed.
 */

/**
 * - none: this page runs the newest version on the phone
 * - waiting: a new version is installed and waits for its turn
 * - ready: the new version has taken over; a reload loads it
 */
export type UpdateStatus = 'none' | 'waiting' | 'ready'

export interface UpdateWatcher {
  status(): UpdateStatus
  /** Called whenever `status()` changes; returns the unsubscribe function */
  subscribe(listener: () => void): () => void
  /**
   * Asks the server for a new version. Skipped when the last check is less
   * than `MIN_CHECK_GAP_MS` old, unless `force`.
   */
  check(force?: boolean): void
  /** Lets the waiting version take over; status turns 'ready' once it has */
  activate(): void
  dispose(): void
}

/** Foreground and screen changes can come in bursts: one check is enough */
export const MIN_CHECK_GAP_MS = 10_000

/** The message the generated sw.js answers with `self.skipWaiting()` */
const SKIP_WAITING = { type: 'SKIP_WAITING' }

type Registration = Pick<
  ServiceWorkerRegistration,
  'installing' | 'waiting' | 'active' | 'update' | 'addEventListener' | 'removeEventListener'
>
type Container = Pick<ServiceWorkerContainer, 'controller' | 'addEventListener' | 'removeEventListener'>

interface WatchOptions {
  /**
   * The worker that served this page, read when the page started (default:
   * the controller now). Without one (first visit, hard reload) the page came
   * from the network: the worker already active, or else the first one to
   * take control, holds that same version.
   */
  baseline?: ServiceWorker | null
  now?: () => number
}

export function watchUpdates(
  registration: Registration,
  container: Container,
  { baseline: pageWorker = container.controller, now = Date.now }: WatchOptions = {},
): UpdateWatcher {
  let baseline = pageWorker ?? registration.active
  let lastCheck = -Infinity
  const listeners = new Set<() => void>()
  const followed = new WeakSet<ServiceWorker>()

  const compute = (): UpdateStatus => {
    const { active, waiting } = registration
    // Navigations go to the active worker: only a newer one makes a reload useful
    if (baseline && active && active !== baseline) return 'ready'
    if (waiting) return 'waiting'
    return 'none'
  }

  let current = compute()

  const refresh = () => {
    follow(registration.installing)
    follow(registration.waiting)
    const next = compute()
    if (next === current) return
    current = next
    listeners.forEach((listener) => listener())
  }

  function follow(worker: ServiceWorker | null) {
    if (!worker || followed.has(worker)) return
    followed.add(worker)
    worker.addEventListener('statechange', refresh)
  }

  const onControllerChange = () => {
    baseline ??= container.controller
    refresh()
  }

  refresh()
  registration.addEventListener('updatefound', refresh)
  container.addEventListener('controllerchange', onControllerChange)

  return {
    status: () => current,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    check(force = false) {
      if (!force && now() - lastCheck < MIN_CHECK_GAP_MS) return
      lastCheck = now()
      // Offline or a server error: the next check tries again
      registration.update().then(refresh, refresh)
    },
    activate() {
      registration.waiting?.postMessage(SKIP_WAITING)
    },
    dispose() {
      listeners.clear()
      registration.removeEventListener('updatefound', refresh)
      container.removeEventListener('controllerchange', onControllerChange)
    },
  }
}
