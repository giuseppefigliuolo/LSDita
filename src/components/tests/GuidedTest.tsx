import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { BenchmarkTest } from '../../types'
import ActiveExerciseScreen, { PrimaryBarButton } from '../timer/ActiveExerciseScreen'
import Button from '../ui/Button'
import IconButton from '../ui/IconButton'
import LoadTag from '../ui/LoadTag'
import MuteButton from '../ui/MuteButton'
import PosterPill from '../ui/PosterPill'
import Sunburst from '../ui/Sunburst'
import { useTimer } from '../../hooks/useTimer'
import { useAudio } from '../../hooks/useAudio'
import { useSpeech } from '../../hooks/useSpeech'
import { useVibration } from '../../hooks/useVibration'
import { useWakeLock } from '../../hooks/useWakeLock'
import { formatKg, roundToHalf } from '../../utils/benchmarks'
import { describeTotalLoad } from '../../utils/loadTag'
import { getExerciseColor, stageBase, stageColor, stageHalo, stageRay } from '../../utils/exerciseColors'
import { fireConfetti } from '../../utils/confetti'
import { COLOR } from '../../styles/tokens'

/** Always 3 seconds, whatever the runner's countdown setting */
const COUNTDOWN_SECONDS = 3
/** The CR protocol's hang */
const HOLD_SECONDS = 7
/** What "più/meno carico" changes: the protocol's +2–3 kg a serie */
const STEP_KG = 2.5

/** Two answers side by side, whole down to 320px */
const VERDICT_BUTTON = 'h-[60px] flex-1 whitespace-nowrap !px-2 narrow:!text-base'

type Step = 'setup' | 'countdown' | 'hang' | 'ask' | 'held' | 'failed'

interface GuidedTestProps {
  test: BenchmarkTest
  /** The phase the result is saved in, e.g. "Settimana 0" */
  phaseLabel: string
  initialLoad: number
  bodyweight: number
  /** "Sì": the load is the result, saved like a typed one */
  onSave: (kg: number) => void
  onClose: () => void
}

const clampLoad = (kg: number) => Math.min(200, Math.max(20, roundToHalf(kg)))

/**
 * A load test with the runner's timer and voice: set the total load, a
 * 3-second "Preparati!", the hang, then "Tenuto?". Sì saves the load as the
 * result; No offers the same test with less load.
 */
export default function GuidedTest({ test, phaseLabel, initialLoad, bodyweight, onSave, onClose }: GuidedTestProps) {
  const [step, setStep] = useState<Step>('setup')
  const [load, setLoad] = useState(() => clampLoad(initialLoad))
  const [hold, setHold] = useState(HOLD_SECONDS)

  const { speak } = useSpeech()
  const { beepStart, beepEnd, beepCountdown } = useAudio()
  const { vibrateShort, vibrateMedium } = useVibration()
  const { request: keepScreenOn, release: releaseScreen } = useWakeLock()

  function endHang() {
    beepEnd()
    vibrateMedium()
    speak('Stop! Tenuto?')
    setStep('ask')
  }

  // The timer's start, filled in once useTimer below has run
  const startTimerRef = useRef<(seconds: number) => void>(() => {})

  // useTimer calls the version of this from the latest render
  const timer = useTimer(() => {
    if (step === 'countdown') {
      setStep('hang')
      speak('Vai!')
      beepStart()
      vibrateShort()
      startTimerRef.current(hold)
    } else if (step === 'hang') {
      endHang()
    }
  })
  useEffect(() => {
    startTimerRef.current = timer.start
  }, [timer.start])

  // Beeps on the last three seconds of the countdown and of the hang, like the runner
  const lastBeepRef = useRef('')
  useEffect(() => {
    if (step !== 'countdown' && step !== 'hang') return
    const remaining = Math.ceil(timer.timeRemaining)
    const beep = `${step}-${remaining}`
    if (remaining <= 3 && remaining > 0 && beep !== lastBeepRef.current) {
      lastBeepRef.current = beep
      beepCountdown()
    }
  }, [timer.timeRemaining, step, beepCountdown])

  function begin() {
    void keepScreenOn()
    setStep('countdown')
    speak('Preparati!')
    timer.start(COUNTDOWN_SECONDS)
  }

  /** "Ferma": before the hang, back to the load; during it, straight to "Tenuto?" */
  function stop() {
    timer.stop()
    if (step === 'hang') {
      endHang()
    } else {
      setStep('setup')
      void releaseScreen()
    }
  }

  function answer(held: boolean) {
    void releaseScreen()
    if (held) {
      onSave(load)
      fireConfetti({ x: 0.5, y: 0.4 })
    }
    setStep(held ? 'held' : 'failed')
  }

  function retry(deltaKg: number) {
    setLoad((kg) => clampLoad(kg + deltaKg))
    setStep('setup')
  }

  function close() {
    timer.stop()
    onClose()
  }

  const tag = describeTotalLoad(load, bodyweight)
  const loadLine = `${formatKg(load)} kg per ${hold}″`

  let screen: ReactNode
  if (step === 'countdown' || step === 'hang') {
    screen = (
      <ActiveExerciseScreen
        title={test.label}
        exerciseIndex={0}
        onClose={close}
        contentKey={step}
        timer={{
          kind: step === 'hang' ? 'work' : 'prep',
          remaining: timer.timeRemaining,
          total: timer.duration,
          running: true,
        }}
        caption={step === 'countdown' ? 'Posizionati!' : loadLine}
        loadTag={tag}
        actions={
          <PrimaryBarButton onClick={stop} aria-label={step === 'hang' ? 'Ho mollato' : 'Ferma'}>
            {step === 'hang' ? 'Ho mollato' : 'Ferma'}
          </PrimaryBarButton>
        }
      />
    )
  } else if (step === 'ask') {
    screen = (
      <Verdict key={step} title="Tenuto?" detail={loadLine} onClose={close}>
        <Button size="lg" onClick={() => answer(true)} className="h-[72px] flex-1 !text-[26px]">
          Sì
        </Button>
        <Button variant="ghost" size="lg" onClick={() => answer(false)} className="h-[72px] flex-1 !text-[26px]">
          No
        </Button>
      </Verdict>
    )
  } else if (step === 'held') {
    screen = (
      <Verdict key={step} title="Salvato!" detail={`${formatKg(load)} kg nei risultati di ${phaseLabel}`} onClose={close}>
        <Button
          variant="ghost"
          size="lg"
          onClick={() => retry(STEP_KG)}
          aria-label={`Più carico: prova con ${formatKg(clampLoad(load + STEP_KG))} kg`}
          className={VERDICT_BUTTON}
        >
          Più carico
        </Button>
        <Button size="lg" onClick={close} className={VERDICT_BUTTON}>
          Fatto
        </Button>
      </Verdict>
    )
  } else if (step === 'failed') {
    screen = (
      <Verdict key={step} title="Non tenuto" detail={`Recupera e riprova con ${formatKg(clampLoad(load - STEP_KG))} kg`} onClose={close}>
        <Button variant="ghost" size="lg" onClick={close} className={VERDICT_BUTTON}>
          Fine
        </Button>
        <Button size="lg" onClick={() => retry(-STEP_KG)} className={VERDICT_BUTTON}>
          Meno carico
        </Button>
      </Verdict>
    )
  } else {
    screen = (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-14 ios-app:pt-5 pb-6 tiny:pt-3">
          <Header onClose={close} />
          <h1 className="mt-5 font-poster text-[30px] leading-[1.1] [text-wrap:balance]">{test.label}</h1>
          <p className="mt-1 font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink-muted">{phaseLabel}</p>
          <p className="mt-3 text-sm leading-relaxed text-brown">{test.howTo}</p>

          <Stepper
            label="Carico totale"
            value={`${formatKg(load)} kg`}
            onLess={() => setLoad((kg) => clampLoad(kg - 0.5))}
            onMore={() => setLoad((kg) => clampLoad(kg + 0.5))}
            unit="mezzo chilo"
          />
          <LoadTag tag={tag} size="lg" />
          <Stepper
            label="Sospensione"
            value={`${hold}″`}
            onLess={() => setHold((s) => Math.max(3, s - 1))}
            onMore={() => setHold((s) => Math.min(60, s + 1))}
            unit="un secondo"
          />
        </div>
        <div className="shrink-0 border-t-2 border-line bg-page px-5 pt-3.5 pb-safe-[14px]">
          <Button size="lg" fullWidth onClick={begin} className="h-[60px]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <polygon points="5 3 19 12 5 21" />
            </svg>
            Inizia
          </Button>
        </div>
      </div>
    )
  }

  return (
    <motion.div
      data-testid="guided-test"
      role="dialog"
      aria-modal="true"
      aria-label={`Test guidato: ${test.label}`}
      className="fixed inset-x-0 bottom-0 top-[env(safe-area-inset-top,0px)] z-50 flex flex-col overflow-hidden bg-page text-ink"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      {screen}
    </motion.div>
  )
}

function Header({ onClose }: { onClose: () => void }) {
  return (
    <div className="relative flex items-center justify-between">
      <IconButton onClick={onClose} aria-label="Chiudi">
        <svg width="20" height="20" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
        </svg>
      </IconButton>
      <PosterPill variant="ink" size="md">Test guidato</PosterPill>
      <MuteButton variant="blob" />
    </div>
  )
}

/** A big question or outcome on the session colour, with its answers in the bar */
function Verdict({ title, detail, onClose, children }: { title: string; detail: string; onClose: () => void; children: ReactNode }) {
  const color = getExerciseColor(0)
  return (
    <div className="relative isolate flex min-h-0 flex-1 flex-col overflow-hidden" style={{ backgroundColor: stageColor(color.bg), backgroundImage: stageHalo(color.bg) }}>
      <div className="px-5 pt-14 ios-app:pt-5 tiny:pt-3">
        <Header onClose={onClose} />
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-5 text-center">
        <Sunburst ray={stageRay(color.ray, color.bg)} base={stageBase(color.bg)} size={820} center={{ left: '50%', top: '50%' }} />
        <h1
          className="font-poster text-[72px] leading-none text-poster-red tiny:text-[56px]"
          style={{ WebkitTextStroke: `2.5px ${COLOR.shadow}`, textShadow: `5px 5px 0 ${COLOR.shadow}` }}
        >
          {title}
        </h1>
        <p className="max-w-[300px] rounded-[16px] border-2 border-line bg-surface px-3.5 py-2 font-mono text-sm font-bold [text-wrap:balance] shadow-[3px_3px_0_var(--color-shadow)]">
          {detail}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3 rounded-t-[32px] border-t-2 border-line bg-surface px-5 pt-[18px] pb-safe-[34px] tiny:pb-safe-[14px]">
        {children}
      </div>
    </div>
  )
}

function Stepper({ label, value, onLess, onMore, unit }: { label: string; value: string; onLess: () => void; onMore: () => void; unit: string }) {
  return (
    <div className="mt-6">
      <p className="font-mono text-xs font-bold uppercase tracking-[0.14em]">{label}</p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <IconButton tone="cream" onClick={onLess} aria-label={`${label}: meno ${unit}`}>
          <span aria-hidden="true" className="text-2xl font-bold">−</span>
        </IconButton>
        <span className="font-poster text-[40px] leading-none tabular-nums" aria-live="polite">
          {value}
        </span>
        <IconButton tone="cream" onClick={onMore} aria-label={`${label}: più ${unit}`}>
          <span aria-hidden="true" className="text-2xl font-bold">+</span>
        </IconButton>
      </div>
    </div>
  )
}
