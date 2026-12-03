/**
 * When a waiting app update may be applied. Applying it reloads the page, so it
 * must never happen while a session is running: a reload would throw away the
 * timer, the current set and any text typed but not saved yet.
 */

/**
 * Screens that are a session in progress: the guided workout (its final screen
 * included, which holds the feeling and the note), the free timer, the warm-up
 * and the tests page, where results are typed in.
 */
const SESSION_ROUTES: RegExp[] = [
  /^\/workout\/[^/]+\/[^/]+\/active\/?$/,
  /^\/timer\/?$/,
  /^\/warmup\/?$/,
  /^\/tests\/?$/,
]

export function isSessionRoute(pathname: string): boolean {
  return SESSION_ROUTES.some((route) => route.test(pathname))
}

export interface UpdateGateState {
  /** A new version is installed and waiting to take over (or took over, not loaded yet) */
  updateWaiting: boolean
  /** Current router path (the part after `#` with the HashRouter) */
  pathname: string
  /**
   * Open editors with unsaved input outside the session screens (add-climb
   * sheet, session editor). Each one holds the update while it is mounted.
   */
  holds: number
}

/** True when the waiting update can reload the app without losing anything. */
export function canApplyUpdate({ updateWaiting, pathname, holds }: UpdateGateState): boolean {
  return updateWaiting && holds === 0 && !isSessionRoute(pathname)
}
