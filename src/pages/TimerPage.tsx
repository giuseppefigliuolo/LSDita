import { useCallback, useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSettingsStore } from '../store/useSettingsStore'
import { COLOR, RADIUS, SHADOW } from '../styles/tokens'
import MuteButton from '../components/ui/MuteButton'
import Button from '../components/ui/Button'
import { NumberStepper, SecondsRuler } from '../components/ui/ValueEditors'
import { useTimer } from '../hooks/useTimer'
import { useAudio } from '../hooks/useAudio'
import { useWakeLock } from '../hooks/useWakeLock'
import {
  displaySeconds,
  firstStep,
  formatClock,
  freeTimerTotal,
  isWorkTick,
  nextStep,
  presetName,
  TIMER_LIMITS,
  type FreeTimerConfig,
  type FreeTimerPhase,
  type FreeTimerStep,
} from '../utils/freeTimer'

const BUILT_IN_PRESETS: (FreeTimerConfig & { label: string })[] = [
  { label: '7/3 Standard', reps: 8, workTime: 7, restTime: 3 },
  { label: '7/3 Lungo', reps: 10, workTime: 7, restTime: 3 },
  { label: '5/5 Densità', reps: 6, workTime: 5, restTime: 5 },
  { label: '10/5 Max', reps: 5, workTime: 10, restTime: 5 },
]

const presetSub = ({ reps, workTime, restTime }: FreeTimerConfig) =>
  `${reps} rep · ${workTime}s/${restTime}s`

export default function TimerPage() {
  // The last config used, kept across visits
  const { reps, workTime, restTime } = useSettingsStore((s) => s.timerConfig)
  const setTimerConfig = useSettingsStore((s) => s.setTimerConfig)
  // Stable, like useState setters: the seconds ruler re-subscribes when onChange changes
  const setReps = useCallback((v: number) => setTimerConfig({ reps: v }), [setTimerConfig])
  const setWorkTime = useCallback((v: number) => setTimerConfig({ workTime: v }), [setTimerConfig])
  const setRestTime = useCallback((v: number) => setTimerConfig({ restTime: v }), [setTimerConfig])
  const applyPreset = ({ reps, workTime, restTime }: FreeTimerConfig) =>
    setTimerConfig({ reps, workTime, restTime })
  const customPresets = useSettingsStore((s) => s.timerPresets)
  const saveTimerPreset = useSettingsStore((s) => s.saveTimerPreset)
  const deleteTimerPreset = useSettingsStore((s) => s.deleteTimerPreset)
  const [editing, setEditing] = useState<'reps' | 'work' | 'rest' | null>(null)

  const [phase, setPhase] = useState<FreeTimerPhase>('idle')
  const [currentRep, setCurrentRep] = useState(0)

  const countdownDuration = useSettingsStore((s) => s.countdownDuration)
  // Same beeps as the workout: they follow the sound toggle, Muto and the volume
  const { beepStart, beepEnd, beepCountdown, beepComplete } = useAudio()
  // Keeps the screen on while the timer runs; released on stop, at the end and on leaving
  const { request: keepScreenOn, release: releaseScreen } = useWakeLock()

  const config = { reps, workTime, restTime }
  const totalSeconds = freeTimerTotal(config)
  const currentName = presetName(config)
  const sameAs = (p: FreeTimerConfig) =>
    p.reps === reps && p.workTime === workTime && p.restTime === restTime
  const alreadySaved = BUILT_IN_PRESETS.some(sameAs) || customPresets.some(sameAs)

  // Read by the timer's completion callback, so it never sees stale state
  const stateRef = useRef({ phase, currentRep, config })
  useEffect(() => {
    stateRef.current = { phase, currentRep, config: { reps, workTime, restTime } }
  })

  // The shared timer's start, filled in once useTimer below has run
  const startPhaseRef = useRef<(seconds: number) => void>(() => {})

  function runStep(step: FreeTimerStep) {
    // Kept in step with the ref at once: a phase can end before the next render
    stateRef.current = { ...stateRef.current, phase: step.phase, currentRep: step.rep }
    setPhase(step.phase)
    setCurrentRep(step.rep)
    if (step.phase === 'done') {
      void releaseScreen()
      return
    }
    startPhaseRef.current(step.duration)
  }

  // useTimer always calls the latest version of this, after each render
  const onPhaseEnd = () => {
    const { phase: ended, currentRep: rep, config: cfg } = stateRef.current
    const next = nextStep(ended, rep, cfg)
    if (next.phase === 'done') beepComplete()
    else if (next.phase === 'rest') beepEnd()
    else beepStart()
    runStep(next)
  }

  const timer = useTimer(onPhaseEnd)
  useEffect(() => {
    startPhaseRef.current = timer.start
  }, [timer.start])

  const timeRemaining = displaySeconds(timer.timeRemaining)

  // Short beep on the last 3 seconds of work
  const lastSecondRef = useRef(timeRemaining)
  useEffect(() => {
    if (isWorkTick(phase, lastSecondRef.current, timeRemaining)) beepCountdown()
    lastSecondRef.current = timeRemaining
  }, [phase, timeRemaining, beepCountdown])

  function handleStart() {
    setEditing(null)
    void keepScreenOn()
    runStep(firstStep(config, countdownDuration))
  }

  function handleStop() {
    timer.stop()
    void releaseScreen()
    setPhase('idle')
    setCurrentRep(0)
  }

  const isRunning = phase !== 'idle' && phase !== 'done'

  const phaseLabel = {
    idle: '',
    countdown: 'Preparati…',
    work: 'Lavoro',
    rest: 'Riposo',
    done: 'Completato!',
  }[phase]

  const phaseColor = {
    idle: 'text-ink',
    countdown: 'text-mustard-ink',
    work: 'text-poster-red-ink',
    rest: 'text-teal-ink',
    done: 'text-poster-red-ink',
  }[phase]

  return (
    <motion.div
      className="px-4 pt-6 pb-6 max-w-lg mx-auto ios-app:pt-8"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="flex items-center justify-between mb-1">
        <h1
          className="text-3xl"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Timer
        </h1>
        <MuteButton />
      </div>
      <p className="text-brown text-sm mb-6">
        Timer personalizzato per repeaters
      </p>

      {/* Timer display */}
      <div
        className="flex flex-col items-center py-8 mb-6 border-[3px]"
        style={{
          borderColor: COLOR.line,
          backgroundColor: COLOR.surface,
          borderRadius: RADIUS.card,
          boxShadow: SHADOW.lg,
        }}
      >
        {phase === 'idle' ? (
          <>
            <p className="text-xs uppercase tracking-widest text-ink-muted mb-2">
              Durata totale
            </p>
            <p
              className="text-6xl font-bold font-timer text-ink"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatClock(totalSeconds)}
            </p>
          </>
        ) : (
          <>
            <p className={`text-sm font-bold uppercase tracking-widest mb-1 ${phaseColor}`}>
              {phaseLabel}
            </p>
            {phase !== 'done' && (
              <p
                className={`text-7xl font-bold font-timer ${phaseColor}`}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {timeRemaining}
              </p>
            )}
            {phase === 'done' && (
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="text-6xl mb-2"
              >
                ✓
              </motion.div>
            )}
            {phase !== 'done' && (
              <p className="text-sm text-ink-muted mt-2">
                Rep {currentRep} / {reps}
              </p>
            )}
          </>
        )}
      </div>

      {/* Play / Stop button */}
      <div className="flex justify-center mb-8">
        {!isRunning ? (
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={phase === 'done' ? handleStop : handleStart}
            aria-label={phase === 'done' ? 'Ricomincia' : 'Avvia'}
            className="fill-scope w-16 h-16 flex items-center justify-center border-[3px]"
            style={{
              borderColor: COLOR.line,
              backgroundColor: phase === 'done' ? COLOR.mustard : COLOR.green,
              borderRadius: RADIUS.controlLg,
              boxShadow: SHADOW.md,
            }}
          >
            {phase === 'done' ? (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={COLOR.line} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
              </svg>
            ) : (
              <svg width="28" height="28" viewBox="0 0 24 24" fill={COLOR.ink}>
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            )}
          </motion.button>
        ) : (
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={handleStop}
            aria-label="Ferma"
            className="fill-scope w-16 h-16 flex items-center justify-center border-[3px]"
            style={{
              borderColor: COLOR.line,
              backgroundColor: COLOR.danger,
              borderRadius: RADIUS.controlLg,
              boxShadow: SHADOW.md,
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill={COLOR.ink}>
              <rect x="4" y="4" width="16" height="16" rx="2" />
            </svg>
          </motion.button>
        )}
      </div>

      {/* Parameter boxes - reusing ExercisePreview style */}
      <div className={`grid grid-cols-3 gap-3 max-w-xs mx-auto mb-2 ${isRunning ? 'opacity-40 pointer-events-none' : ''}`}>
        <ParamBox
          value={reps}
          label="Rep"
          color="text-poster-red-ink"
          ringColor="ring-poster-red/40"
          active={editing === 'reps'}
          onClick={() => setEditing(editing === 'reps' ? null : 'reps')}
        />
        <ParamBox
          value={workTime}
          suffix="s"
          label="Lavoro"
          color="text-teal-ink"
          ringColor="ring-teal/40"
          active={editing === 'work'}
          onClick={() => setEditing(editing === 'work' ? null : 'work')}
        />
        <ParamBox
          value={restTime}
          suffix="s"
          label="Riposo"
          color="text-mustard-ink"
          ringColor="ring-mustard/40"
          active={editing === 'rest'}
          onClick={() => setEditing(editing === 'rest' ? null : 'rest')}
        />
      </div>

      <AnimatePresence mode="wait">
        {editing === 'reps' && !isRunning && (
          <NumberStepper key="reps" label="Ripetizioni" value={reps} onChange={setReps} {...TIMER_LIMITS.reps} color="primary" className="max-w-xs mx-auto" />
        )}
        {editing === 'work' && !isRunning && (
          <SecondsRuler key="work" label="Lavoro" value={workTime} onChange={setWorkTime} {...TIMER_LIMITS.workTime} color="secondary" className="max-w-xs mx-auto" />
        )}
        {editing === 'rest' && !isRunning && (
          <SecondsRuler key="rest" label="Riposo" value={restTime} onChange={setRestTime} {...TIMER_LIMITS.restTime} color="accent" className="max-w-xs mx-auto" />
        )}
      </AnimatePresence>

      {/* Presets */}
      {phase === 'idle' && !editing && (
        <div className="mt-6 max-w-xs mx-auto">
          <p className="text-xs uppercase tracking-widest text-ink-muted mb-3 text-center">
            Preset
          </p>
          <div className="grid grid-cols-2 gap-2">
            {BUILT_IN_PRESETS.map((p) => (
              <PresetButton key={p.label} label={p.label} sub={presetSub(p)} onClick={() => applyPreset(p)} />
            ))}
            {customPresets.map((p) => (
              <PresetButton
                key={p.name}
                label={p.name}
                sub={presetSub(p)}
                onClick={() => applyPreset(p)}
                onDelete={() => deleteTimerPreset(p.name)}
              />
            ))}
          </div>
          <Button
            variant="accent"
            size="md"
            fullWidth
            className="mt-4"
            disabled={alreadySaved}
            onClick={() => saveTimerPreset({ name: currentName, reps, workTime, restTime })}
          >
            {alreadySaved ? `${currentName} è già un preset` : `Salva preset ${currentName}`}
          </Button>
        </div>
      )}
    </motion.div>
  )
}

function ParamBox({ value, suffix, label, color, ringColor, active, onClick }: {
  value: number
  suffix?: string
  label: string
  color: string
  ringColor: string
  active: boolean
  onClick: () => void
}) {
  return (
    <motion.button
      onClick={onClick}
      className={`bg-surface border-[2px] border-line p-3 text-center transition-all ${active ? `ring-2 ${ringColor} bg-surface` : 'hover:bg-surface'
        }`}
      style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.xs }}
      whileTap={{ scale: 0.95 }}
    >
      <p className={`text-lg font-bold font-timer ${color}`}>
        {value}{suffix}
      </p>
      <p className="text-[11px] uppercase tracking-wider text-ink-muted">{label}</p>
    </motion.button>
  )
}

function PresetButton({ label, sub, onClick, onDelete }: {
  label: string
  sub: string
  onClick: () => void
  /** Saved presets only: a × in the corner removes it */
  onDelete?: () => void
}) {
  return (
    <div className="relative">
      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={onClick}
        className={`w-full bg-surface border-[2.5px] border-line p-3 text-center hover:ring-2 ring-poster-red/20 transition-all ${onDelete ? 'px-7' : ''}`}
        style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.sm }}
      >
        <p className="text-sm font-semibold text-ink">{label}</p>
        <p className="text-[11px] text-ink-muted">{sub}</p>
      </motion.button>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Elimina preset ${label}`}
          className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-[2px] border-line bg-surface cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
          style={{ boxShadow: SHADOW.xxs }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={COLOR.danger} strokeWidth="4" strokeLinecap="round" aria-hidden>
            <line x1="6" y1="6" x2="18" y2="18" />
            <line x1="18" y1="6" x2="6" y2="18" />
          </svg>
        </button>
      )}
    </div>
  )
}
