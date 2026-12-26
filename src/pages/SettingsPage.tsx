import { lazy, Suspense, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ptModeProgram, useSettingsStore } from '../store/useSettingsStore'
import { useAssignedProgramsStore } from '../store/useAssignedProgramsStore'
import { allowedProgram, canSwitchMode, programAccess } from '../utils/programAccess'
import { useProgramStartDate, useWorkoutStore } from '../store/useWorkoutStore'
import { getProgram, prepareProgram, programOptions } from '../utils/getProgram'
import { getActiveWeekNumber, startDateForWeek } from '../utils/programUtils'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import SettingsSection from '../components/settings/SettingsSection'
import ProgramSection from '../components/settings/ProgramSection'
import ToggleRow from '../components/settings/ToggleRow'
import VoiceLine from '../components/settings/VoiceLine'
import WeekPicker from '../components/settings/WeekPicker'
import CountdownStepper from '../components/settings/CountdownStepper'
import RestClockPicker from '../components/settings/RestClockPicker'
import ThemePicker from '../components/settings/ThemePicker'
import VolumeSlider from '../components/settings/VolumeSlider'
import DataSection from '../components/settings/DataSection'
import AccountSection from '../components/settings/AccountSection'
import { useCloudStore } from '../cloud/useCloudStore'
import PlatesSettings from '../components/settings/PlatesSettings'
import VersionCard from '../components/settings/VersionCard'
import { registerTap } from '../utils/picasass'
import { useSetLogStore } from '../store/useSetLogStore'
import { useSessionProgressStore } from '../store/useSessionProgressStore'
import { ptBrand } from '../components/pt/brand'
import PageTitle from '../components/ui/PageTitle'

// Loaded (with its photo) only when someone finds it
const PicasassTour = lazy(() => import('../components/PicasassTour'))

export default function SettingsPage() {
  const settings = useSettingsStore()
  const access = programAccess(useAssignedProgramsStore((s) => s.programs))
  const cloudOn = useCloudStore((s) => s.status !== 'off')
  const resetAll = useWorkoutStore((s) => s.resetAll)
  const clearSetLog = useSetLogStore((s) => s.clearAll)
  const clearSessions = useSessionProgressStore((s) => s.clearAll)
  const program = getProgram(settings.selectedProgram)
  const programStartDate = useProgramStartDate(settings.selectedProgram)
  const setProgramStartDate = useWorkoutStore((s) => s.setProgramStartDate)
  // The coach's card goes on week by week from the one picked: the start
  // date moves back instead of pinning the week (a fixed calendar can't move)
  const weekMovesStart = settings.ptMode && !program.startDate
  const pickWeek = (week: number | null) => {
    if (weekMovesStart && week != null) {
      setProgramStartDate(settings.selectedProgram, startDateForWeek(week))
    }
    settings.setCurrentWeek(weekMovesStart ? null : week)
  }
  const taps = useRef<number[]>([])
  const [tourOpen, setTourOpen] = useState(false)

  const programForMode = (s: typeof settings, on: boolean) =>
    allowedProgram(access, ptModeProgram({ ...s, hasCustom: s.customProgram != null }, on), on, programOptions.map((o) => o.id))
  // Whose app the PT mode is: the card in use, or the one the switch would open
  const brand = ptBrand(settings.ptMode ? settings.selectedProgram : programForMode(settings, true))

  /** Loads the program the switch selects first, so Impostazioni stays on screen */
  const togglePtMode = async () => {
    const state = useSettingsStore.getState()
    const on = !state.ptMode
    const program = programForMode(state, on)
    await prepareProgram(program).catch(() => {})
    useSettingsStore.getState().setPtMode(on)
    // The mode's default may be a card this account hasn't
    if (useSettingsStore.getState().selectedProgram !== program) useSettingsStore.getState().setSelectedProgram(program)
  }

  const tapPicasass = () => {
    const next = registerTap(taps.current, performance.now())
    taps.current = next.taps
    if (next.fired) setTourOpen(true)
  }

  return (
    <motion.div
      className="px-5 pt-6 pb-6 max-w-lg mx-auto ios-app:pt-8"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <PageTitle eyebrow="La tua app" subtitle="Personalizza la tua esperienza">
        Impostazioni
      </PageTitle>

      <div className="space-y-6">
        {/* An account given only one kind of program stays in its mode */}
        {canSwitchMode(access) && (
          <SettingsSection title="Modalità">
            <ToggleRow
              label={brand.title}
              description={
                settings.ptMode
                  ? 'App da sala pesi: schede del PT, log di kg e ripetizioni. Spegni per tornare all\'arrampicata.'
                  : 'Trasforma l\'app in quella del personal trainer: schede da sala pesi e log dei carichi'
              }
              enabled={settings.ptMode}
              onToggle={() => void togglePtMode()}
            />
          </SettingsSection>
        )}

        <SettingsSection title="Aspetto">
          <ThemePicker />
        </SettingsSection>

        <SettingsSection title="Programma Attivo">
          <ProgramSection />
        </SettingsSection>

        <SettingsSection title="Carichi">
          <ToggleRow
            label="Consigli sui carichi"
            description="Prima di un esercizio ti dice quando provare a salire di peso e quando sei fermo agli stessi chili. I chili li cambi sempre tu"
            enabled={settings.loadAdvice}
            onToggle={settings.toggleLoadAdvice}
          />
        </SettingsSection>

        {settings.ptMode && (
          <SettingsSection title="Bilanciere e dischi">
            <PlatesSettings />
          </SettingsSection>
        )}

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
            openEnded={program.openEnded}
            currentWeek={settings.currentWeek}
            activeWeek={
              weekMovesStart
                ? getActiveWeekNumber(program, programStartDate, settings.currentWeek)
                : undefined
            }
            onChange={pickWeek}
          />
        </SettingsSection>

        <SettingsSection title="Timer">
          <CountdownStepper
            value={settings.countdownDuration}
            onChange={settings.setCountdownDuration}
          />
          <div className="mt-2">
            <RestClockPicker value={settings.restClock} onChange={settings.setRestClock} />
          </div>
        </SettingsSection>

        <SettingsSection title="Volume">
          <VolumeSlider value={settings.volume} onChange={settings.setVolume} />
        </SettingsSection>

        {cloudOn && (
          <SettingsSection title="Account">
            <AccountSection />
          </SettingsSection>
        )}

        <SettingsSection title="Dati">
          <DataSection />
        </SettingsSection>

        <SettingsSection title="Programma">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-ink">Reset Programma</p>
                <p className="text-xs text-brown">Cancella tutti i progressi</p>
              </div>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  if (confirm('Sei sicuro? Tutti i progressi verranno cancellati.')) {
                    resetAll()
                    clearSetLog()
                    // Nor a session to resume from before the reset
                    clearSessions()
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
          <p className="text-xs text-ink-muted">
            {settings.ptMode
              ? `${brand.name} · ${brand.role} — powered by LSDita`
              : "LSDita — Fatto con ❤️ per l'arrampicata"}
          </p>
          <p className="text-xs text-ink-muted mt-2">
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
