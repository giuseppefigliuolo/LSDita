import { useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import Layout from './components/layout/Layout'
import Dashboard from './pages/Dashboard'
import WorkoutDay from './pages/WorkoutDay'
import ActiveWorkout from './pages/ActiveWorkout'
import TimerPage from './pages/TimerPage'
import ProgressPage from './pages/ProgressPage'
import LogbookPage from './pages/LogbookPage'
import SettingsPage from './pages/SettingsPage'
import WarmupPage from './pages/WarmupPage'
import TestsPage from './pages/TestsPage'
import AppUpdater from './components/ui/AppUpdater'
import WhatsNew from './components/ui/WhatsNew'
import { ConfettiLayer } from './components/ui/Confetti'
import { useSettingsStore } from './store/useSettingsStore'
import { PT_TITLE } from './components/pt/brand'

const DEFAULT_TITLE = document.title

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
            <Route path="/" element={<Dashboard />} />
            <Route path="/timer" element={<TimerPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/logbook" element={<LogbookPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="/workout/:weekNumber/:dayOfWeek" element={<WorkoutDay />} />
          <Route path="/workout/:weekNumber/:dayOfWeek/active" element={<ActiveWorkout />} />
          <Route path="/warmup" element={<WarmupPage />} />
          <Route path="/tests" element={<TestsPage />} />
        </Routes>
      </AnimatePresence>
      <AppUpdater />
      <WhatsNew />
      <ConfettiLayer />
    </>
  )
}
