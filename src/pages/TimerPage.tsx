import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSettingsStore } from '../store/useSettingsStore'
import { COLOR, RADIUS, SHADOW } from '../styles/tokens'
import MuteButton from '../components/ui/MuteButton'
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
  type FreeTimerPhase,
  type FreeTimerStep,
} from '../utils/freeTimer'

export default function TimerPage() {
  const [reps, setReps] = useState(8)
  const [workTime, setWorkTime] = useState(7)
  const [restTime, setRestTime] = useState(3)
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
    idle: 'text-plum',
    countdown: 'text-mustard-ink',
    work: 'text-poster-red-ink',
    rest: 'text-teal-ink',
    done: 'text-poster-red-ink',
  }[phase]

  return (
    <motion.div
      className="px-4 pt-6 pb-6 max-w-lg mx-auto"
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
          borderColor: COLOR.plum,
          backgroundColor: COLOR.paper,
          borderRadius: RADIUS.card,
          boxShadow: SHADOW.lg,
        }}
      >
        {phase === 'idle' ? (
          <>
            <p className="text-xs uppercase tracking-widest text-plum-muted mb-2">
              Durata totale
            </p>
            <p
              className="text-6xl font-bold font-timer text-plum"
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
              <p className="text-sm text-plum-muted mt-2">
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
            className="w-16 h-16 flex items-center justify-center border-[3px]"
            style={{
              borderColor: COLOR.plum,
              backgroundColor: phase === 'done' ? COLOR.mustard : COLOR.green,
              borderRadius: RADIUS.controlLg,
              boxShadow: SHADOW.md,
            }}
          >
            {phase === 'done' ? (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={COLOR.plum} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
              </svg>
            ) : (
              <svg width="28" height="28" viewBox="0 0 24 24" fill={COLOR.plum}>
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            )}
          </motion.button>
        ) : (
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={handleStop}
            aria-label="Ferma"
            className="w-16 h-16 flex items-center justify-center border-[3px]"
            style={{
              borderColor: COLOR.plum,
              backgroundColor: COLOR.danger,
              borderRadius: RADIUS.controlLg,
              boxShadow: SHADOW.md,
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill={COLOR.plum}>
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
          <NumberStepper key="reps" label="Ripetizioni" value={reps} onChange={setReps} min={1} max={20} color="primary" className="max-w-xs mx-auto" />
        )}
        {editing === 'work' && !isRunning && (
          <SecondsRuler key="work" label="Lavoro" value={workTime} onChange={setWorkTime} min={1} max={60} color="secondary" className="max-w-xs mx-auto" />
        )}
        {editing === 'rest' && !isRunning && (
          <SecondsRuler key="rest" label="Riposo" value={restTime} onChange={setRestTime} min={1} max={60} color="accent" className="max-w-xs mx-auto" />
        )}
      </AnimatePresence>

      {/* Presets */}
      {phase === 'idle' && !editing && (
        <div className="mt-6 max-w-xs mx-auto">
          <p className="text-xs uppercase tracking-widest text-plum-muted mb-3 text-center">
            Preset
          </p>
          <div className="grid grid-cols-2 gap-2">
            <PresetButton label="7/3 Standard" sub="8 rep · 7s/3s" onClick={() => { setReps(8); setWorkTime(7); setRestTime(3) }} />
            <PresetButton label="7/3 Lungo" sub="10 rep · 7s/3s" onClick={() => { setReps(10); setWorkTime(7); setRestTime(3) }} />
            <PresetButton label="5/5 Densità" sub="6 rep · 5s/5s" onClick={() => { setReps(6); setWorkTime(5); setRestTime(5) }} />
            <PresetButton label="10/5 Max" sub="5 rep · 10s/5s" onClick={() => { setReps(5); setWorkTime(10); setRestTime(5) }} />
          </div>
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
      className={`bg-paper border-[2px] border-plum p-3 text-center transition-all ${active ? `ring-2 ${ringColor} bg-paper` : 'hover:bg-paper'
        }`}
      style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.xs }}
      whileTap={{ scale: 0.95 }}
    >
      <p className={`text-lg font-bold font-timer ${color}`}>
        {value}{suffix}
      </p>
      <p className="text-[11px] uppercase tracking-wider text-plum-muted">{label}</p>
    </motion.button>
  )
}

function PresetButton({ label, sub, onClick }: { label: string; sub: string; onClick: () => void }) {
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className="bg-paper border-[2.5px] border-plum p-3 text-center hover:ring-2 ring-poster-red/20 transition-all"
      style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.sm }}
    >
      <p className="text-sm font-semibold text-plum">{label}</p>
      <p className="text-[11px] text-plum-muted">{sub}</p>
    </motion.button>
  )
}
