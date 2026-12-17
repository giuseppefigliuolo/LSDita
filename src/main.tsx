import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { installIOSViewportFix, markIOSApp } from './utils/iosViewportFix'
import { applyTheme, readThemeChoice, resolveTheme, watchSystemTheme } from './utils/theme'
import { watchStorageProtection } from './store/useStorageProtectionStore'
import { useSettingsStore } from './store/useSettingsStore'
import { prepareProgram } from './utils/getProgram'
import { preloadPage } from './pages/pageRoutes'

markIOSApp()
// index.html has set the theme already; this covers a page without that script (tests) and follows the system
applyTheme(resolveTheme(readThemeChoice()))
watchSystemTheme()
installIOSViewportFix()
watchStorageProtection()

// The program in use is a chunk of its own, and so is every page but the
// Home: the first paint waits for the program and the page the app opens on,
// so it never opens on a loading screen. If one can't load, ProgramGate or
// PageSuspense shows the error and a retry.
const startPath = window.location.hash.replace(/^#/, '').split('?')[0] || '/'
Promise.all([
  prepareProgram(useSettingsStore.getState().selectedProgram).catch(() => {}),
  preloadPage(startPath).catch(() => {}),
]).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </StrictMode>,
  )
})
