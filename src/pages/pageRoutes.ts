import { matchPath } from 'react-router-dom'
import { lazyPage, type LazyPage } from '../components/layout/lazyPage'

export interface PageRoute {
  path: string
  page: LazyPage
  /** Under the bottom bar (the tabs) */
  nav?: boolean
  /** Reads the program: waits for it (ProgramGate) */
  program?: boolean
}

/**
 * Every page but the Home (App.tsx keeps it in the app's own bundle) is a
 * chunk of its own, downloaded the first time it opens. The service worker
 * precaches them all, so they open offline too.
 */
export const PAGE_ROUTES: PageRoute[] = [
  { path: '/timer', page: lazyPage(() => import('./TimerPage')), nav: true },
  { path: '/progress', page: lazyPage(() => import('./ProgressPage')), nav: true, program: true },
  { path: '/logbook', page: lazyPage(() => import('./LogbookPage')), nav: true },
  { path: '/settings', page: lazyPage(() => import('./SettingsPage')), nav: true, program: true },
  { path: '/workout/:weekNumber/:dayOfWeek', page: lazyPage(() => import('./WorkoutDay')), program: true },
  { path: '/workout/:weekNumber/:dayOfWeek/active', page: lazyPage(() => import('./ActiveWorkout')), program: true },
  { path: '/workout/:weekNumber/:dayOfWeek/log', page: lazyPage(() => import('./ManualLogPage')), program: true },
  { path: '/warmup', page: lazyPage(() => import('./WarmupPage')), program: true },
  { path: '/tests', page: lazyPage(() => import('./TestsPage')), program: true },
  { path: '/report', page: lazyPage(() => import('./ProgramReportPage')), program: true },
  { path: '/login', page: lazyPage(() => import('./LoginPage')) },
  { path: '/admin', page: lazyPage(() => import('./AdminPage')) },
  { path: '/admin/:userId', page: lazyPage(() => import('./AdminUserPage')) },
]

/**
 * Downloads the page `pathname` opens, if it is one of these: main.tsx waits
 * for the one the app starts on, so it never opens on a loading screen (a
 * session resumed after the phone closed the app opens straight on the runner).
 */
export function preloadPage(pathname: string): Promise<void> {
  return PAGE_ROUTES.find((route) => matchPath(route.path, pathname))?.page.preload() ?? Promise.resolve()
}
