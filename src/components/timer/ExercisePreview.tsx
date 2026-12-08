import { useState, useCallback, useRef, useEffect } from 'react'
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  animate as motionAnimate,
} from 'framer-motion'
import type { Exercise, SetLogEntry } from '../../types'
import { parseExerciseDescription } from '../../utils/exerciseDescription'
import ExerciseIllustration from '../illustrations/ExerciseIllustration'
import ExerciseNotesModal from './ExerciseNotesModal'
import ExerciseNotesButton from './ExerciseNotesButton'
import Button from '../ui/Button'
import MuteButton from '../ui/MuteButton'
import IconButton from '../ui/IconButton'
import PosterPill from '../ui/PosterPill'
import Sunburst from '../ui/Sunburst'
import LoadTag from '../ui/LoadTag'
import { NumberStepper, SecondsRuler } from '../ui/ValueEditors'
import { getExerciseColor } from '../../utils/exerciseColors'
import { getEquipmentLabel, getExerciseVolume } from '../../utils/exerciseLabels'
import { getLoadTag } from '../../utils/loadTag'
import { formatSets } from '../../utils/setLog'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return m > 0 ? `${m}:${r.toString().padStart(2, '0')}` : `${r}s`
}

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
  /** "Oppure": the exercise that can be done instead, and a switch to it */
  alternative?: { name: string; active: boolean; onToggle: () => void }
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
  alternative,
}: ExercisePreviewProps) {
  const [sets, setSets] = useState(exercise.sets)
  const [reps, setReps] = useState(exercise.repsPerSet)
  const [time, setTime] = useState(exercise.hangTime)
  const [editing, setEditing] = useState<'sets' | 'reps' | 'time' | null>(null)
  const [showSkipConfirm, setShowSkipConfirm] = useState(false)
  const [showNotes, setShowNotes] = useState(false)
  const [autoCancelled, setAutoCancelled] = useState(false)

  const autoActive = !!autoStartSeconds && autoStartSeconds > 0 && !autoCancelled

  const autoProgress = useMotionValue(0)
  const fillWidth = useTransform(autoProgress, (p) => `${p * 100}%`)
  const [remainingSecs, setRemainingSecs] = useState(autoStartSeconds ?? 0)

  useMotionValueEvent(autoProgress, 'change', (v) => {
    if (!autoStartSeconds) return
    const r = Math.max(0, Math.ceil(autoStartSeconds * (1 - v)))
    setRemainingSecs((prev) => (r !== prev ? r : prev))
  })

  const startRef = useRef<() => void>(() => {})

  useEffect(() => {
    if (!autoActive || !autoStartSeconds) return
    autoProgress.set(0)
    const controls = motionAnimate(autoProgress, 1, {
      duration: autoStartSeconds,
      ease: 'linear',
      onComplete: () => startRef.current(),
    })
    return () => controls.stop()
  }, [autoActive, autoStartSeconds, autoProgress])

  const cancelAuto = useCallback(() => {
    setAutoCancelled(true)
    autoProgress.stop()
  }, [autoProgress])

  function handleStart() {
    cancelAuto()
    setEditing(null)
    onStart({ sets, repsPerSet: reps, hangTime: time })
  }

  useEffect(() => {
    startRef.current = handleStart
  })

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
  const loadTag = getLoadTag(exercise)
  const color = getExerciseColor(exerciseIndex)

  return (
    <>
      <motion.div
        className="flex flex-col flex-1 min-h-0 self-stretch w-full overflow-hidden bg-cream text-plum"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      >
        {/* Scrollable content (the coloured header scrolls with it) */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <header
            className="relative isolate flex flex-col gap-[18px] overflow-hidden rounded-b-[36px] border-b-2 border-plum px-5 pt-14 pb-6"
            style={{ backgroundColor: color.bg }}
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
                    WebkitTextStroke: `2.5px ${COLOR.plum}`,
                    textShadow: `5px 5px 0 ${COLOR.plum}`,
                  }}
                >
                  <Sunburst
                    ray={color.ray}
                    base={color.bg}
                    size={700}
                    center={{ left: '50%', top: '50%' }}
                  />
                  {exerciseIndex + 1}
                </span>
                <span className="pb-2 font-mono text-sm font-bold">
                  di {totalExercises}
                </span>
              </div>
              <div className="flex size-24 shrink-0 items-center justify-center rounded-3xl border-2 border-plum bg-paper shadow-[4px_4px_0_var(--color-plum)]">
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

            {(lastTime || jumpsetWith || alternative) && (
              <div className="mt-5 space-y-3">
                {lastTime && (
                  <InfoCard eyebrow="Volta scorsa" className="bg-pastel-mint" testId="last-time">
                    <span className="font-mono text-[15px] font-bold">{formatSets(lastTime.sets)}</span>
                    <span className="mt-0.5 block text-xs text-plum-soft">
                      {formatDayMonthIT(parseLocalDate(lastTime.date))} · settimana {lastTime.weekNumber}
                    </span>
                  </InfoCard>
                )}
                {jumpsetWith && (
                  <InfoCard eyebrow="Jumpset ⇄" className="bg-pastel-lavender">
                    In coppia con <b>{jumpsetWith.name}</b>: una serie di ciascuno a turno, ognuna col
                    suo recupero.
                  </InfoCard>
                )}
                {alternative && (
                  <div className="flex items-center gap-3 rounded-[20px] border-2 border-dashed border-plum bg-paper px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-plum-soft">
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
                className="mt-4 inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border-[1.5px] border-dashed border-plum px-3.5 py-2 text-xs font-bold text-plum"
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
              <p className="mt-4 rounded-[18px] border-2 border-plum bg-pastel-butter px-3.5 py-3 text-sm leading-normal">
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
        <div className="flex shrink-0 gap-3 border-t-2 border-plum bg-cream px-5 pt-3.5 pb-[calc(14px+env(safe-area-inset-bottom,0px))]">
          <Button variant="ghost" size="lg" onClick={openSkipConfirm} className="h-[60px] flex-1">
            Salta
          </Button>
          <Button size="lg" onClick={handleStart} className="relative h-[60px] flex-[2] overflow-hidden">
            {autoActive && (
              <motion.div
                aria-hidden="true"
                className="absolute inset-y-0 right-0 z-0 pointer-events-none bg-plum/35"
                style={{ width: fillWidth }}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <polygon points="5 3 19 12 5 21" />
              </svg>
              {autoActive
                ? `Inizia tra ${formatCountdown(remainingSecs)}`
                : resumeFromSet
                  ? `Riprendi · serie ${resumeFromSet}`
                  : 'Inizia'}
            </span>
          </Button>
        </div>
      </motion.div>

      <ExerciseNotesModal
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
              className="bg-paper border-[3px] border-plum p-5 w-full max-w-xs text-center"
              style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.lg }}
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-plum font-semibold mb-1">Saltare esercizio?</p>
              <p className="text-sm text-plum-muted mb-5">
                L&apos;esercizio verrà segnato come saltato.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowSkipConfirm(false)}
                  className="flex-1 h-11 bg-cream border-[2.5px] border-plum text-sm font-medium text-plum active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                  style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.sm }}
                >
                  Annulla
                </button>
                <button
                  onClick={onSkip}
                  className="flex-1 h-11 bg-danger/15 border-[2.5px] border-plum text-sm font-medium text-danger active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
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
      className={`flex min-h-11 cursor-pointer items-baseline gap-2 rounded-[20px] border-2 border-plum px-4 py-3 text-left text-plum shadow-[4px_4px_0_var(--color-plum)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet ${rotate} ${
        active ? 'outline-3 outline-offset-2 outline-plum' : ''
      } ${className}`}
      style={{ backgroundColor: bg }}
    >
      <span
        className={`font-poster leading-none ${String(value).length > 3 ? 'text-[30px]' : 'text-[44px]'}`}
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
      className="flex min-h-[140px] w-[150px] flex-none flex-col justify-between rounded-[20px] border-2 border-plum p-3 text-plum shadow-[3px_3px_0_var(--color-plum)]"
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
      className={`rounded-[20px] border-2 border-plum px-4 py-3 text-sm leading-snug shadow-[3px_3px_0_var(--color-plum)] ${className}`}
    >
      <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em]">{eyebrow}</p>
      {children}
    </div>
  )
}
