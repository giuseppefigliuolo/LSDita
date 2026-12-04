import { lazy, Suspense, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useSettingsStore } from '../store/useSettingsStore'
import { useWorkoutStore } from '../store/useWorkoutStore'
import { getProgram } from '../utils/getProgram'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import SettingsSection from '../components/settings/SettingsSection'
import ProgramSection from '../components/settings/ProgramSection'
import ToggleRow from '../components/settings/ToggleRow'
import VoiceLine from '../components/settings/VoiceLine'
import WeekPicker from '../components/settings/WeekPicker'
import CountdownStepper from '../components/settings/CountdownStepper'
import VolumeSlider from '../components/settings/VolumeSlider'
import DataSection from '../components/settings/DataSection'
import VersionCard from '../components/settings/VersionCard'
import { registerTap } from '../utils/picasass'

// Loaded (with its photo) only when someone finds it
const PicasassTour = lazy(() => import('../components/PicasassTour'))

export default function SettingsPage() {
  const settings = useSettingsStore()
  const resetAll = useWorkoutStore((s) => s.resetAll)
  const program = getProgram(settings.selectedProgram)
  const taps = useRef<number[]>([])
  const [tourOpen, setTourOpen] = useState(false)

  const tapPicasass = () => {
    const next = registerTap(taps.current, performance.now())
    taps.current = next.taps
    if (next.fired) setTourOpen(true)
  }

  return (
    <motion.div
      className="px-4 pt-6 pb-6 max-w-lg mx-auto"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <h1 className="text-3xl mb-1" style={{ fontFamily: 'var(--font-display)' }}>
        Impostazioni
      </h1>
      <p className="text-brown text-sm mb-6">Personalizza la tua esperienza</p>

      <div className="space-y-6">
        <SettingsSection title="Programma Attivo">
          <ProgramSection />
        </SettingsSection>

        <SettingsSection title="Audio e Feedback">
          <div className="space-y-2">
            <ToggleRow
              label="Suoni"
              description="Beep per countdown e transizioni"
              enabled={settings.soundEnabled}
              onToggle={settings.toggleSound}
            />
            <ToggleRow
              label="Voce"
              description="Annunci vocali in italiano"
              enabled={settings.voiceEnabled}
              onToggle={settings.toggleVoice}
            >
              <VoiceLine />
            </ToggleRow>
            <ToggleRow
              label="Vibrazione"
              description="Feedback tattile alle transizioni"
              enabled={settings.vibrationEnabled}
              onToggle={settings.toggleVibration}
            />
          </div>
        </SettingsSection>

        <SettingsSection title="Settimana Corrente">
          <WeekPicker
            durationWeeks={program.durationWeeks}
            currentWeek={settings.currentWeek}
            onChange={settings.setCurrentWeek}
          />
        </SettingsSection>

        <SettingsSection title="Timer">
          <CountdownStepper
            value={settings.countdownDuration}
            onChange={settings.setCountdownDuration}
          />
        </SettingsSection>

        <SettingsSection title="Volume">
          <VolumeSlider value={settings.volume} onChange={settings.setVolume} />
        </SettingsSection>

        <SettingsSection title="Dati">
          <DataSection />
        </SettingsSection>

        <SettingsSection title="Programma">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-plum">Reset Programma</p>
                <p className="text-xs text-brown">Cancella tutti i progressi</p>
              </div>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  if (confirm('Sei sicuro? Tutti i progressi verranno cancellati.')) {
                    resetAll()
                  }
                }}
              >
                Reset
              </Button>
            </div>
          </Card>
        </SettingsSection>

        <SettingsSection title="Versione">
          <VersionCard />
        </SettingsSection>

        <div className="text-center pt-4">
          <p className="text-xs text-plum-muted">
            LSDita — Fatto con ❤️ per l'arrampicata
          </p>
          <p className="text-xs text-plum-muted mt-2">
            Gruppo{' '}
            <b
              onClick={tapPicasass}
              data-testid="picasass"
              className="cursor-text touch-manipulation select-none"
            >
              Picasass
            </b>
          </p>
        </div>
      </div>

      {tourOpen && (
        <Suspense fallback={null}>
          <PicasassTour onClose={() => setTourOpen(false)} />
        </Suspense>
      )}
    </motion.div>
  )
}
