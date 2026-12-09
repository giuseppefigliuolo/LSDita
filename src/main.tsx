import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { installIOSViewportFix, markIOSApp } from './utils/iosViewportFix'
import { watchStorageProtection } from './store/useStorageProtectionStore'
import { useSettingsStore } from './store/useSettingsStore'
import { prepareProgram } from './utils/getProgram'

markIOSApp()
installIOSViewportFix()
watchStorageProtection()

// The program in use is a chunk of its own: the first paint waits for it, so
// the app never opens on a loading screen. If it can't load, ProgramGate
// shows the error and a retry.
prepareProgram(useSettingsStore.getState().selectedProgram)
  .catch(() => {})
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <HashRouter>
          <App />
        </HashRouter>
      </StrictMode>,
    )
  })
