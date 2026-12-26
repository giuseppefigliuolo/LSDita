import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Routes, Route } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import Layout from './components/layout/Layout'
import PageSuspense from './components/layout/PageLoad'
import ScrollReset from './components/layout/ScrollReset'
import Dashboard from './pages/Dashboard'
import { PAGE_ROUTES, type PageRoute } from './pages/pageRoutes'
import AppUpdater from './components/ui/AppUpdater'
import WhatsNew from './components/ui/WhatsNew'
import AnniversaryParty from './components/AnniversaryParty'
import { ConfettiLayer } from './components/ui/Confetti'
import { useSettingsStore } from './store/useSettingsStore'
import { usePtBrand } from './components/pt/brand'
import ProgramGate from './components/layout/ProgramGate'
import { useCloudStore } from './cloud/useCloudStore'

// Only when the account and this phone both have changes (src/cloud/cloudSync.ts)
const SyncConflictSheet = lazy(() => import('./components/settings/SyncConflictSheet'))

const DEFAULT_TITLE = document.title

/** Pages that read the program wait for it; the free timer and the logbook don't need one */
const withProgram = (page: ReactNode) => <ProgramGate>{page}</ProgramGate>

const pageRoute = ({ path, page: Page, program }: PageRoute) => (
  <Route key={path} path={path} element={program ? withProgram(<Page />) : <Page />} />
)

export default function App() {
  const ptMode = useSettingsStore((s) => s.ptMode)
  const ptTitle = usePtBrand().title
  const syncQuestion = useCloudStore((s) => s.question)
  useEffect(() => {
    document.title = ptMode ? ptTitle : DEFAULT_TITLE
  }, [ptMode, ptTitle])

  return (
    <>
      <ScrollReset />
      <PageSuspense>
        <AnimatePresence mode="wait">
          <Routes>
            <Route element={<Layout />}>
              {/* The Home comes with the app; the other pages are chunks of their own (pageRoutes.ts) */}
              <Route path="/" element={withProgram(<Dashboard />)} />
              {PAGE_ROUTES.filter((route) => route.nav).map(pageRoute)}
            </Route>
            {PAGE_ROUTES.filter((route) => !route.nav).map(pageRoute)}
          </Routes>
        </AnimatePresence>
      </PageSuspense>
      <AppUpdater />
      <WhatsNew />
      <AnniversaryParty />
      <ConfettiLayer />
      {syncQuestion && (
        <Suspense fallback={null}>
          <SyncConflictSheet />
        </Suspense>
      )}
    </>
  )
}
