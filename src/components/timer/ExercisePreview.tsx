import { useState, useCallback, useRef, useEffect } from 'react'
import { motion, AnimatePresence, useMotionValue, useTransform } from 'framer-motion'
import type { Exercise, SetLogEntry } from '../../types'
import type { Stall } from '../../utils/setLog'
import { parseExerciseDescription } from '../../utils/exerciseDescription'
import ExerciseIllustration from '../illustrations/ExerciseIllustration'
import ExerciseNotesModal from './ExerciseNotesModal'
import ExerciseNotesButton from './ExerciseNotesButton'
import LatestNoteSlip from './LatestNoteSlip'
import LastTimeLine from './LastTimeLine'
import WeightControl from './WeightControl'
import Button from '../ui/Button'
import OneLineLabel from '../ui/OneLineLabel'
import MuteButton from '../ui/MuteButton'
import IconButton from '../ui/IconButton'
import PosterPill from '../ui/PosterPill'
import Sunburst from '../ui/Sunburst'
import LoadTag from '../ui/LoadTag'
import Switch from '../ui/Switch'
import { NumberStepper, SecondsRuler } from '../ui/ValueEditors'
import { getExerciseColor, stageBase, stageColor, stageRay } from '../../utils/exerciseColors'
import { getEquipmentLabel, getExerciseVolume } from '../../utils/exerciseLabels'
import { getLoadTag } from '../../utils/loadTag'
import { weightQualifier } from '../../utils/nextUp'
import { DEFAULT_KG_STEP, formatSets, readyToGoUp, warmupKgText } from '../../utils/setLog'
import { useSetLogStore } from '../../store/useSetLogStore'
import { describeExtras } from '../../utils/extraSets'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'
import PlusThirtyButton from '../ui/PlusThirtyButton'
import { useSpeech } from '../../hooks/useSpeech'
import { autoStartAt, autoStartRemaining, extendAutoStart } from '../../utils/autoStart'
import { REST_EXTENSION_SECONDS } from './useWorkoutFlow'
import { useSettingsStore } from '../../store/useSettingsStore'
import { formatStartCountdown } from '../../utils/restClock'

interface ExercisePreviewProps {
  exercise: Exercise
  exerciseIndex: number
  totalExercises: number
  upcomingExercises?: Exercise[]
  onStart: (overrides: { sets: number; repsPerSet: number; hangTime: number }) => void
  onSkip: () => void
  /** Set to restart from when resuming an interrupted exercise. */
  resumeFromSet?: number
  autoStartSeconds?: number
  weekNumber?: number
  onClose: () => void
  /** Last logged session of this lift */
  lastTime?: SetLogEntry
  /** The other exercise of the jumpset */
  jumpsetWith?: Exercise
  /** The jumpset's rests, as jumpsetRestText says them */
  jumpsetRest?: string
  /** "Oppure": the exercise that can be done instead, and a switch to it */
  alternative?: { name: string; active: boolean; onToggle: () => void }
  /**
   * The warm-up sets before the first set of this lift (and of its jumpset
   * partner), each with a switch that keeps it on or off for the lift
   */
  warmups?: WarmupRow[]
  /**
   * "Con che peso parti?": the lifts starting now with no kilos to start
   * from (none on the card, never done), each with the first set's kilos
   */
  startKg?: StartKgRow[]
  /** The lift is stuck at the same kilos (detectStall): a way to get going again */
  stall?: Stall | null
}

export interface StartKgRow {
  /** The lift's track */
  id: string
  exercise: Exercise
  kg: number
  /** Kilos per −/+ tap */
  step: number
  onChange: (kg: number) => void
}

export interface WarmupRow {
  /** The lift's track */
  id: string
  name: string
  /** "50 kg × 6 · 70 kg × 3" */
  plan: string
  /** The first real set it leads to: "90 kg × 5" */
  then: string
  on: boolean
  /** Off because this lift, done earlier, already warmed the muscles up: its name */
  warmFrom?: string
  onToggle: () => void
}

export default function ExercisePreview({
  exercise,
  exerciseIndex,
  totalExercises,
  upcomingExercises = [],
  onStart,
  onSkip,
  resumeFromSet,
  autoStartSeconds,
  weekNumber,
  onClose,
  lastTime,
  jumpsetWith,
  jumpsetRest,
  alternative,
  warmups = [],
  startKg = [],
  stall,
}: ExercisePreviewProps) {
  // Double progression: every set at the top of the range last time → one step more (a hint, the kilos don't move)
  const pickedStep = useSetLogStore((st) => (exercise.track ? st.kgSteps?.[exercise.track] : undefined))
  const goUp = lastTime ? readyToGoUp(exercise, lastTime.sets, pickedStep ?? exercise.kgStep ?? DEFAULT_KG_STEP) : null
  const [sets, setSets] = useState(exercise.sets)
  const [reps, setReps] = useState(exercise.repsPerSet)
  const [time, setTime] = useState(exercise.hangTime)
  const [editing, setEditing] = useState<'sets' | 'reps' | 'time' | null>(null)
  const [showSkipConfirm, setShowSkipConfirm] = useState(false)
  const [showNotes, setShowNotes] = useState(false)
  const [autoCancelled, setAutoCancelled] = useState(false)
  const restClock = useSettingsStore((s) => s.restClock)
  const formatCountdown = (s: number) => formatStartCountdown(s, restClock)

  // The "Inizia tra" countdown is a deadline on the clock: it began when the
  // preview opened and ends at `endsAt` (what the rest left, plus every "+30″").
  // The start hangs on that time, not on animation frames, so it doesn't stall
  // while the screen is off or another app is in front.
  const [startedAt] = useState(() => Date.now())
  const [endsAt, setEndsAt] = useState(() => startedAt + (autoStartSeconds ?? 0) * 1000)
  const autoActive = (autoStartSeconds ?? 0) > 0 && !autoCancelled

  const autoProgress = useMotionValue(0)
  const fillWidth = useTransform(autoProgress, (p) => `${p * 100}%`)
  const [remainingSecs, setRemainingSecs] = useState(autoStartSeconds ?? 0)

  // Display only: the bar and the seconds read the clock on every frame. A
  // hidden page gets no frames; the first one back shows the real time left.
  useEffect(() => {
    if (!autoActive) return
    let frame = requestAnimationFrame(function draw() {
      const countdown = autoStartAt(startedAt, endsAt, Date.now())
      autoProgress.set(countdown.progress)
      setRemainingSecs(autoStartRemaining(countdown))
      frame = requestAnimationFrame(draw)
    })
    return () => cancelAnimationFrame(frame)
  }, [autoActive, startedAt, endsAt, autoProgress])

  const startRef = useRef<() => void>(() => {})

  const cancelAuto = useCallback(() => setAutoCancelled(true), [])

  const { speak } = useSpeech()

  // Same seconds gone, the end 30″ later
  const extendAuto = useCallback(() => {
    const next = extendAutoStart(autoStartAt(startedAt, endsAt, Date.now()), REST_EXTENSION_SECONDS)
    setEndsAt(startedAt + next.total * 1000)
    autoProgress.set(next.progress)
    setRemainingSecs(autoStartRemaining(next))
    speak('Più trenta secondi')
  }, [startedAt, endsAt, autoProgress, speak])

  function handleStart() {
    cancelAuto()
    setEditing(null)
    onStart({ sets, repsPerSet: reps, hangTime: time })
  }

  useEffect(() => {
    startRef.current = handleStart
  })

  // The start: a timeout to the deadline, checked again whenever the page comes
  // back. If the deadline passes while the page is hidden it waits, and starts
  // as soon as the page is visible again: the exercise's timers run on
  // animation frames, which a hidden page doesn't get, so starting while away
  // would let "Preparati" run out unseen and the hang begin the moment you're back.
  useEffect(() => {
    if (!autoActive) return
    let timeout: ReturnType<typeof setTimeout> | undefined
    const check = () => {
      clearTimeout(timeout)
      const left = endsAt - Date.now()
      if (left > 0) timeout = setTimeout(check, left)
      else if (document.visibilityState === 'visible') startRef.current()
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => {
      clearTimeout(timeout)
      document.removeEventListener('visibilitychange', check)
    }
  }, [autoActive, endsAt])

  const toggleEditing = (field: 'sets' | 'reps' | 'time') => {
    cancelAuto()
    setEditing((prev) => (prev === field ? null : field))
  }

  const openSkipConfirm = () => {
    cancelAuto()
    setShowSkipConfirm(true)
  }

  const openNotes = () => {
    cancelAuto()
    setShowNotes(true)
  }

  const { body: descBody, refUrl } = parseExerciseDescription(exercise.description)
  const refHref = refUrl
    ? (/^https?:\/\//i.test(refUrl) ? refUrl : `https://${refUrl.replace(/^\/\//, '')}`)
    : null
  const refLabel = refUrl ? refUrl.replace(/^https?:\/\//i, '') : null

  const equipmentLabel = getEquipmentLabel(exercise.equipment)
  const extrasLine = describeExtras(exercise)
  const loadTag = getLoadTag(exercise)
  const color = getExerciseColor(exerciseIndex)

  return (
    <>
      <motion.div
        className="flex flex-col flex-1 min-h-0 self-stretch w-full overflow-hidden bg-page text-ink"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      >
        {/* Scrollable content (the coloured header scrolls with it) */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <header
            className="relative isolate flex flex-col gap-[18px] overflow-hidden rounded-b-[36px] border-b-2 border-line px-5 pt-14 ios-app:pt-5 pb-6"
            style={{ backgroundColor: stageColor(color.bg) }}
          >
            <div className="relative flex items-center justify-between">
              <IconButton onClick={onClose} aria-label="Chiudi">
                <svg width="20" height="20" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
                </svg>
              </IconButton>
              {weekNumber != null && (
                <p className="font-mono text-xs font-bold uppercase tracking-[0.14em]">
                  Settimana {weekNumber}
                </p>
              )}
              <MuteButton variant="blob" />
            </div>

            {/* Big number + illustration. Screen readers get one plain sentence. */}
            <p className="sr-only">
              Esercizio {exerciseIndex + 1} di {totalExercises}
            </p>
            <div className="relative flex items-end justify-between gap-3" aria-hidden="true">
              <div className="flex min-w-0 items-end gap-2">
                <span
                  className={`relative font-poster leading-[0.9] text-poster-red ${
                    exerciseIndex + 1 >= 10 ? 'text-[96px]' : 'text-[120px]'
                  }`}
                  style={{
                    WebkitTextStroke: `2.5px ${COLOR.shadow}`,
                    textShadow: `5px 5px 0 ${COLOR.shadow}`,
                  }}
                >
                  <Sunburst
                    ray={stageRay(color.ray, color.bg)}
                    base={stageBase(color.bg)}
                    size={700}
                    center={{ left: '50%', top: '50%' }}
                  />
                  {exerciseIndex + 1}
                </span>
                <span className="pb-2 font-mono text-sm font-bold">
                  di {totalExercises}
                </span>
              </div>
              <div className="flex size-24 shrink-0 items-center justify-center rounded-3xl border-2 border-line bg-surface shadow-[4px_4px_0_var(--color-shadow)]">
                <ExerciseIllustration name={exercise.illustration} size={72} />
              </div>
            </div>

            <div className="relative flex flex-col items-start gap-2">
              <PosterPill variant="ink">{equipmentLabel}</PosterPill>
              <h2
                className="font-poster text-[30px] leading-[1.1] [text-wrap:pretty]"
                style={{ overflowWrap: 'anywhere' }}
              >
                {exercise.name}
              </h2>
              {loadTag && <LoadTag tag={loadTag} size="lg" />}
              {/* A lift with its kg × reps log shows "Volta scorsa" below instead */}
              {!lastTime && <LastTimeLine exercise={exercise} />}
              <LatestNoteSlip exerciseId={exercise.id} onOpen={openNotes} className="mt-1" />
            </div>
          </header>

          <div className="px-5 py-6">
            {/* Sets / reps (/ time) — tap a tile to edit it */}
            <div className="grid grid-cols-2 gap-3.5">
              <StatTile
                value={sets}
                label="Serie"
                bg={COLOR.pastelCoral}
                rotate="-rotate-2"
                active={editing === 'sets'}
                onClick={() => toggleEditing('sets')}
              />
              <StatTile
                value={reps === exercise.repsPerSet && exercise.repsTarget ? exercise.repsTarget : reps}
                label="Rep"
                bg={COLOR.pastelMint}
                rotate="rotate-2"
                active={editing === 'reps'}
                onClick={() => toggleEditing('reps')}
              />
              {exercise.type !== 'reps' && (
                <StatTile
                  value={time}
                  suffix="s"
                  label="Tempo"
                  bg={COLOR.pastelButter}
                  className="col-span-2"
                  active={editing === 'time'}
                  onClick={() => toggleEditing('time')}
                />
              )}
            </div>

            <AnimatePresence mode="wait">
              {editing === 'sets' && (
                <NumberStepper key="sets" label="Serie" value={sets} onChange={setSets} min={1} max={12} color="primary" className="mb-4" />
              )}
              {editing === 'reps' && (
                <NumberStepper key="reps" label="Ripetizioni" value={reps} onChange={setReps} min={1} max={20} color="secondary" className="mb-4" />
              )}
              {editing === 'time' && (
                <SecondsRuler key="time" label="Tempo" value={time} onChange={setTime} min={3} max={120} color="accent" className="mb-4" />
              )}
            </AnimatePresence>

            {(lastTime || stall || jumpsetWith || alternative || extrasLine || warmups.length > 0 || startKg.length > 0) && (
              <div className="mt-5 space-y-3">
                {lastTime && (
                  <InfoCard eyebrow="Volta scorsa" className="bg-pastel-mint" testId="last-time">
                    <span className="font-mono text-[15px] font-bold">{formatSets(lastTime.sets, exercise)}</span>
                    <span className="mt-0.5 block text-xs text-ink-soft">
                      {formatDayMonthIT(parseLocalDate(lastTime.date))} · settimana {lastTime.weekNumber}
                    </span>
                    {goUp && (
                      <span className="mt-1.5 block text-[13px] font-bold text-green-ink" data-testid="go-up">
                        ↑ Pronto a salire: tutte le serie in cima al range. Prova {warmupKgText(exercise, goUp.to)}
                      </span>
                    )}
                  </InfoCard>
                )}
                {stall && (
                  <InfoCard eyebrow={`Fermo da ${stall.sessions} volte →`} className="bg-pastel-lavender" testId="stall">
                    Sempre {warmupKgText(exercise, stall.kg)}, e le ripetizioni non salgono. Prova a scendere a{' '}
                    <b>{warmupKgText(exercise, stall.lighter)}</b> e a risalire, oppure fai una serie in più a questi
                    chili.
                  </InfoCard>
                )}
                {startKg.length > 0 && (
                  <StartKgCard
                    rows={startKg}
                    onChange={(row, kg) => {
                      cancelAuto()
                      row.onChange(kg)
                    }}
                  />
                )}
                {warmups.length > 0 && (
                  <WarmupCard
                    rows={warmups}
                    onToggle={(row) => {
                      cancelAuto()
                      row.onToggle()
                    }}
                  />
                )}
                {extrasLine && (
                  <InfoCard eyebrow={exercise.dropset ? 'Dropset ↓' : 'Rest-pause ⏱'} className="bg-pastel-butter" testId="extras-plan">
                    {extrasLine}: dopo la serie l&apos;app ti guida con un timer breve e segni ogni{' '}
                    {exercise.dropset ? 'drop' : 'mini-serie'}.
                  </InfoCard>
                )}
                {jumpsetWith && (
                  <InfoCard eyebrow="Jumpset ⇄" className="bg-pastel-lavender" testId="jumpset-plan">
                    In coppia con <b>{jumpsetWith.name}</b>: una serie di ciascuno a turno
                    {jumpsetRest ? `, ${jumpsetRest}` : ''}.
                  </InfoCard>
                )}
                {alternative && (
                  <div className="flex items-center gap-3 rounded-[20px] border-2 border-dashed border-line bg-surface px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                        {alternative.active ? 'Al posto di' : 'Oppure'}
                      </p>
                      <p className="text-[15px] font-extrabold leading-tight">{alternative.name}</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        cancelAuto()
                        alternative.onToggle()
                      }}
                    >
                      {alternative.active ? 'Torna' : 'Fai questo'}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Execution + notes */}
            <div className="mt-6 flex items-center justify-between">
              <h3 className="font-poster text-[22px] leading-tight">Esecuzione</h3>
              <ExerciseNotesButton exerciseId={exercise.id} onClick={openNotes} />
            </div>
            {descBody && (
              <p className="mt-3 text-base leading-[1.55]">{descBody}</p>
            )}

            {/* Ref link as dashed chip */}
            {refHref && refLabel && (
              <a
                href={refHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border-[1.5px] border-dashed border-line px-3.5 py-2 text-xs font-bold text-ink"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
                </svg>
                <span className="truncate min-w-0">{refLabel}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </a>
            )}

            {exercise.notes && (
              <p className="night-card mt-4 rounded-[18px] border-2 border-line bg-pastel-butter px-3.5 py-3 text-sm leading-normal">
                {exercise.notes}
              </p>
            )}

            {/* Dopo questo */}
            {upcomingExercises.length > 0 && (
              <section className="mt-8" aria-label="Dopo questo">
                <h3 className="font-poster text-[22px] leading-tight">Dopo questo</h3>
                <ul className="-mx-5 mt-3 flex gap-3 overflow-x-auto px-5 pb-1.5 [scrollbar-width:none]">
                  {upcomingExercises.map((ex, i) => (
                    <UpcomingCard
                      key={ex.id}
                      exercise={ex}
                      number={exerciseIndex + 2 + i}
                    />
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>

        {/* Fixed bottom action bar */}
        <div className="flex shrink-0 gap-3 border-t-2 border-line bg-page px-5 pt-3.5 pb-safe-[14px]">
          <Button
            variant="ghost"
            size="lg"
            onClick={openSkipConfirm}
            className={`h-[60px] flex-1 ${autoActive ? 'min-w-0 !px-3' : ''}`}
          >
            Salta
          </Button>
          {autoActive && (
            <PlusThirtyButton
              onClick={extendAuto}
              aria-label="Aggiungi 30 secondi prima di iniziare"
              className="h-[60px]"
            />
          )}
          <Button
            size="lg"
            onClick={handleStart}
            aria-label={autoActive ? `Inizia tra ${formatCountdown(remainingSecs)}` : undefined}
            className={`relative h-[60px] flex-[2] overflow-hidden whitespace-nowrap ${
              autoActive || resumeFromSet ? 'min-w-0 !px-3' : ''
            }`}
          >
            {autoActive && (
              <motion.div
                aria-hidden="true"
                className="absolute inset-y-0 right-0 z-0 pointer-events-none bg-plum/35"
                style={{ width: fillWidth }}
              />
            )}
            {!autoActive && resumeFromSet ? (
              // "▶ Riprendi" whole and centred; "· serie 3" only where it fits (from ~400px)
              <span className="relative z-10 w-full min-w-0">
                <OneLineLabel
                  main={
                    <span className="inline-flex items-center gap-2">
                      {PLAY_ICON}
                      Riprendi
                    </span>
                  }
                  extra={`· serie ${resumeFromSet}`}
                />
              </span>
            ) : (
              <span className={`relative z-10 inline-flex items-center ${autoActive ? 'gap-1.5' : 'gap-2'}`}>
                <span className={autoActive ? 'max-[359px]:hidden' : ''}>{PLAY_ICON}</span>
                {autoActive ? (
                  // Two lines so "+30″" fits beside it down to 320px
                  <span className="flex flex-col items-start leading-none" aria-hidden="true">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.06em]">Inizia tra</span>
                    <span className="mt-1 text-[22px] tabular-nums">{formatCountdown(remainingSecs)}</span>
                  </span>
                ) : (
                  'Inizia'
                )}
              </span>
            )}
          </Button>
        </div>
      </motion.div>

      {/* Keyed like the preview itself: a draft never follows another exercise */}
      <ExerciseNotesModal
        key={exercise.id}
        open={showNotes}
        exerciseId={exercise.id}
        exerciseName={exercise.name}
        onClose={() => setShowNotes(false)}
      />

      <AnimatePresence>
        {showSkipConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-plum/60 px-6"
            onClick={() => setShowSkipConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="bg-surface border-[3px] border-line p-5 w-full max-w-xs text-center"
              style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.lg }}
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-ink font-semibold mb-1">Saltare esercizio?</p>
              <p className="text-sm text-ink-muted mb-5">
                L&apos;esercizio verrà segnato come saltato.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowSkipConfirm(false)}
                  className="flex-1 h-11 bg-page border-[2.5px] border-line text-sm font-medium text-ink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                  style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.sm }}
                >
                  Annulla
                </button>
                <button
                  onClick={onSkip}
                  className="flex-1 h-11 bg-danger/15 border-[2.5px] border-line text-sm font-medium text-danger active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                  style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.sm }}
                >
                  Salta
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

const PLAY_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="block shrink-0">
    <polygon points="5 3 19 12 5 21" />
  </svg>
)

/** How wide `text` is in the poster font, in em (measured: "6–8" 2.31, "10–12" 3.19, "8 · 8 · 6" 3.56) */
function posterEm(text: string): number {
  let em = 0
  for (const ch of text) em += ch === '1' ? 0.45 : /\d/.test(ch) ? 0.72 : ch === '–' ? 0.87 : ch === ' ' ? 0.2 : ch === '·' ? 0.3 : 0.7
  return Math.max(em, 0.45)
}

function StatTile({ value, suffix, label, bg, rotate = '', className = '', active, onClick }: {
  value: number | string
  suffix?: string
  label: string
  bg: string
  rotate?: string
  className?: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${label}: ${value}${suffix ?? ''}. Tocca per modificare`}
      className={`fill-scope @container flex min-h-11 cursor-pointer flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-[20px] border-2 border-line px-4 py-3 text-left text-ink shadow-[4px_4px_0_var(--color-shadow)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet ${rotate} ${
        active ? 'outline-3 outline-offset-2 outline-line' : ''
      } ${className}`}
      style={{ backgroundColor: bg }}
    >
      <span
        className="whitespace-nowrap font-poster leading-none"
        // Never broken after the dash ("6–" over "8" grew both tiles): a
        // range ("6–8", "10–12", "8 · 8 · 6") gets smaller to fit beside its
        // label (cqi: the tile's width inside the padding; the label 7.2px a
        // letter, plus the gap), down to 24px. Narrower still (320), the label
        // goes under it, still within the height of the "Serie" tile beside.
        style={{
          fontSize: `clamp(24px, calc((100cqi - ${Math.round(label.length * 7.2 + 10)}px) / ${posterEm(`${value}${suffix ?? ''}`).toFixed(2)}), ${String(value).length > 3 ? 30 : 44}px)`,
        }}
        aria-hidden="true"
      >
        {value}{suffix}
      </span>
      <span className="font-mono text-xs font-bold uppercase" aria-hidden="true">{label}</span>
    </button>
  )
}

function UpcomingCard({ exercise, number }: { exercise: Exercise; number: number }) {
  return (
    <li
      className="fill-scope flex min-h-[140px] w-[150px] flex-none flex-col justify-between rounded-[20px] border-2 border-line p-3 text-ink shadow-[3px_3px_0_var(--color-shadow)]"
      style={{ backgroundColor: getExerciseColor(number - 1).bg }}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-poster text-[28px] leading-none">{number}</span>
        <PosterPill>{getExerciseVolume(exercise)}</PosterPill>
      </div>
      <p className="text-sm font-extrabold leading-tight">{exercise.name}</p>
    </li>
  )
}

function InfoCard({
  eyebrow,
  className,
  testId,
  children,
}: {
  eyebrow: string
  className: string
  testId?: string
  children: React.ReactNode
}) {
  return (
    <div
      data-testid={testId}
      className={`rounded-[20px] border-2 border-line px-4 py-3 text-sm leading-snug shadow-[3px_3px_0_var(--color-shadow)] ${className}`}
    >
      <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em]">{eyebrow}</p>
      {children}
    </div>
  )
}

/**
 * "Con che peso parti?": the first set's kilos of a lift done for the first
 * time with none on the card. Picked, the warm-up and the set log start from them.
 */
function StartKgCard({ rows, onChange }: { rows: StartKgRow[]; onChange: (row: StartKgRow, kg: number) => void }) {
  const pair = rows.length > 1
  return (
    <div
      data-testid="start-kg"
      className="night-card rounded-[20px] border-2 border-line bg-pastel-butter px-4 py-3 text-sm leading-snug shadow-[3px_3px_0_var(--color-shadow)]"
    >
      <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em]">Con che peso parti?</p>
      <p className="text-[13px] text-ink-soft">
        Prima volta{pair ? '' : ' e niente chili sulla scheda'}: scegli quelli della prima serie, il riscaldamento
        parte da lì.
      </p>
      <ul className={pair ? 'mt-3 space-y-4' : 'mt-3'}>
        {rows.map((row) => (
          <li key={row.id} className="pb-1">
            {pair && <p className="mb-2 text-[13px] font-extrabold leading-tight">{row.exercise.name}</p>}
            <WeightControl
              tone="work"
              exercise={row.exercise}
              kg={row.kg}
              step={row.step}
              onChange={(kg) => onChange(row, kg)}
              qualified={false}
            />
            {weightQualifier(row.exercise, row.kg) && (
              <p className="mt-2 text-center text-xs font-bold text-ink-soft">
                {weightQualifier(row.exercise, row.kg)}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * "Riscaldamento": the warm-up sets the runner puts before the first set,
 * one row per lift (two in a jumpset), each with its on/off switch
 */
function WarmupCard({ rows, onToggle }: { rows: WarmupRow[]; onToggle: (row: WarmupRow) => void }) {
  const pair = rows.length > 1
  return (
    <div
      data-testid="warmup-plan"
      className="night-card rounded-[20px] border-2 border-line bg-pastel-peach px-4 py-3 text-sm leading-snug shadow-[3px_3px_0_var(--color-shadow)]"
    >
      <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em]">Riscaldamento ↗</p>
      <ul className={pair ? 'space-y-2.5' : ''}>
        {rows.map((row) => (
          <li key={row.id} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              {pair && <p className="text-[13px] font-extrabold leading-tight">{row.name}</p>}
              <p className={`font-mono text-[14px] font-bold ${row.on ? '' : 'text-ink-soft line-through decoration-2'}`}>
                {/* A line breaks between two sets, never inside one ("70 kg ×" over "2") */}
                {row.plan.split(' · ').map((set, i, all) => (
                  <span key={i}>
                    <span className="whitespace-nowrap">
                      {set}
                      {i < all.length - 1 && ' ·'}
                    </span>
                    {i < all.length - 1 && ' '}
                  </span>
                ))}
              </p>
              <p className="mt-0.5 text-xs text-ink-soft">
                {row.on
                  ? `poi la prima serie, ${row.then}`
                  : row.warmFrom
                    ? `Già caldo dopo ${row.warmFrom}: parti dalla prima serie`
                    : 'Spento: parti dalla prima serie'}
              </p>
            </div>
            <Switch
              checked={row.on}
              onChange={() => onToggle(row)}
              label={pair ? `Riscaldamento di ${row.name}` : 'Riscaldamento'}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
