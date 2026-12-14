import { useEffect, type ReactNode } from 'react'
import { Routes, Route } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import Layout from './components/layout/Layout'
import Dashboard from './pages/Dashboard'
import WorkoutDay from './pages/WorkoutDay'
import ActiveWorkout from './pages/ActiveWorkout'
import ManualLogPage from './pages/ManualLogPage'
import TimerPage from './pages/TimerPage'
import ProgressPage from './pages/ProgressPage'
import LogbookPage from './pages/LogbookPage'
import SettingsPage from './pages/SettingsPage'
import WarmupPage from './pages/WarmupPage'
import TestsPage from './pages/TestsPage'
import ProgramReportPage from './pages/ProgramReportPage'
import AppUpdater from './components/ui/AppUpdater'
import WhatsNew from './components/ui/WhatsNew'
import { ConfettiLayer } from './components/ui/Confetti'
import { useSettingsStore } from './store/useSettingsStore'
import { PT_TITLE } from './components/pt/brand'
import ProgramGate from './components/layout/ProgramGate'

const DEFAULT_TITLE = document.title

/** Pages that read the program wait for it; the free timer and the logbook don't need one */
const withProgram = (page: ReactNode) => <ProgramGate>{page}</ProgramGate>

export default function App() {
  const ptMode = useSettingsStore((s) => s.ptMode)
  useEffect(() => {
    document.title = ptMode ? PT_TITLE : DEFAULT_TITLE
  }, [ptMode])

  return (
    <>
      <AnimatePresence mode="wait">
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={withProgram(<Dashboard />)} />
            <Route path="/timer" element={<TimerPage />} />
            <Route path="/progress" element={withProgram(<ProgressPage />)} />
            <Route path="/logbook" element={<LogbookPage />} />
            <Route path="/settings" element={withProgram(<SettingsPage />)} />
          </Route>
          <Route path="/workout/:weekNumber/:dayOfWeek" element={withProgram(<WorkoutDay />)} />
          <Route path="/workout/:weekNumber/:dayOfWeek/active" element={withProgram(<ActiveWorkout />)} />
          <Route path="/workout/:weekNumber/:dayOfWeek/log" element={withProgram(<ManualLogPage />)} />
          <Route path="/warmup" element={withProgram(<WarmupPage />)} />
          <Route path="/tests" element={withProgram(<TestsPage />)} />
          <Route path="/report" element={withProgram(<ProgramReportPage />)} />
        </Routes>
      </AnimatePresence>
      <AppUpdater />
      <WhatsNew />
      <ConfettiLayer />
    </>
  )
}
