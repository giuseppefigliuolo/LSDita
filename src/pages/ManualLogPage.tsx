import { useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import IconButton from '../components/ui/IconButton'
import Button from '../components/ui/Button'
import FeelingPicker from '../components/ui/FeelingPicker'
import ManualExerciseCard from '../components/manual-log/ManualExerciseCard'
import NewRecordCelebration from '../components/pt/NewRecordCelebration'
import HangRecordCelebration from '../components/timer/HangRecordCelebration'
import MilestoneCelebration from '../components/MilestoneCelebration'
import { reachedMilestone } from '../utils/milestones'
import { useProgramStartDate, useWorkoutStore } from '../store/useWorkoutStore'
import { useSetLogStore } from '../store/useSetLogStore'
import { dayOverrideKey, useSettingsStore } from '../store/useSettingsStore'
import { useSessionProgressStore } from '../store/useSessionProgressStore'
import { useElementHeight } from '../hooks/useElementHeight'
import { useToday } from '../hooks/useToday'
import { getProgram } from '../utils/getProgram'
import { findProgramWeek, getSessionLabel, getWorkoutForDay } from '../utils/programUtils'
import { getJumpsetPartner } from '../utils/jumpset'
import { getWorkoutFeeling, type Feeling } from '../utils/feelings'
import { formatPrimes, parseLocalDate, toLocalISODate } from '../utils/dateUtils'
import { fireConfettiFromEvent } from '../utils/confetti'
import {
  buildManualRun,
  defaultLogDate,
  estimateSeconds,
  initialDraft,
  newRecords,
  newRunId,
  plannedDate,
  runIdOf,
  runToEdit,
  setsDoneOf,
  setsForSwitch,
  weekStartDate,
  type ManualExercise,
} from '../utils/manualLog'
import type { RecordEvent } from '../utils/setLog'
import { newHangRecords, type HangRecord } from '../utils/hangLoad'
import type { WorkoutNote } from '../types'

/** A record the save brings, celebrated one after the other: a lift's set or a hangboard grip */
type Party =
  | { kind: 'lift'; record: RecordEvent }
  | { kind: 'hang'; record: HangRecord }
  | { kind: 'milestone'; count: number }

const WEEKDAYS = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']
const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

/** "gio 10 dic" */
function chipDate(iso: string): string {
  const d = parseLocalDate(iso)
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

function shiftDays(iso: string, days: number): string {
  const d = parseLocalDate(iso)
  d.setDate(d.getDate() + days)
  return toLocalISODate(d)
}

/**
 * "Registra a mano": a session done without the phone, written down after
 * (the same evening or a week later), or a session already saved corrected.
 * The day it was done, every exercise as it went, how it felt. Saved, it is
 * a session like one run with the timer: Home ticks it off, Progressi and
 * the records read its sets.
 */
export default function ManualLogPage() {
  const { weekNumber, dayOfWeek } = useParams<{ weekNumber: string; dayOfWeek: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  const [barRef, barHeight] = useElementHeight<HTMLDivElement>(96)
  const selectedProgram = useSettingsStore((s) => s.selectedProgram)
  const programStartDate = useProgramStartDate(selectedProgram)
  const completedWorkouts = useWorkoutStore((s) => s.completedWorkouts)
  const notes = useWorkoutStore((s) => s.notes)
  const replaceRun = useWorkoutStore((s) => s.replaceRun)
  const removeRun = useWorkoutStore((s) => s.removeRun)
  const logEntries = useSetLogStore((s) => s.entries)
  const replaceLog = useSetLogStore((s) => s.replaceRun)
  const clearSession = useSessionProgressStore((s) => s.clearSession)
  const today = useToday()
  const program = getProgram(selectedProgram)
  const week = Number(weekNumber)
  const day = getWorkoutForDay(program, week, dayOfWeek ?? '')

  // Picked once, on opening: saving changes the runs under the form
  const [existing] = useState(() => (day ? runToEdit(completedWorkouts, week, day) : null))
  const existingRunId = existing && day ? runIdOf(existing, week, day.dayOfWeek) : null
  const weekStart = weekStartDate(program, programStartDate, week)
  const planned = day ? plannedDate(weekStart, day.dayOfWeek) : null
  const [date, setDate] = useState(() => defaultLogDate({ existing: existing?.date, planned, weekStart, today }))
  const [states, setStates] = useState<ManualExercise[]>(() =>
    day ? initialDraft({ day, program, programId: selectedProgram, entries: logEntries, existing, existingRunId }) : [],
  )
  const existingNote = existing ? notes.find((n) => n.workoutId === existing.id) : undefined
  const [feeling, setFeeling] = useState<Feeling>(() => (existing && getWorkoutFeeling(existing, existingNote)) || 3)
  const [note, setNote] = useState(existingNote?.text ?? '')
  const [parties, setParties] = useState<Party[]>([])
  const [confirmDelete, setConfirmDelete] = useState(false)
  const dateInput = useRef<HTMLInputElement>(null)

  if (!day) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-brown">Workout non trovato</p>
      </div>
    )
  }

  const dayPath = `/workout/${week}/${day.dayOfWeek}`
  const weekData = findProgramWeek(program, week)
  const sessionLabel = weekData ? getSessionLabel(weekData.days, day.dayOfWeek) : day.title
  const editing = existing != null && !existing.partial
  const anyDone = day.exercises.some((e, i) => states[i]?.done && setsDoneOf(e, states[i]) > 0)
  const estimate = estimateSeconds(day, states)
  const weekEnd = weekStart ? shiftDays(weekStart, 6) : null
  const outsideWeek = weekStart != null && weekEnd != null && (date < weekStart || date > weekEnd)

  const yesterday = shiftDays(today, -1)
  const chips: { date: string; label: string }[] = []
  if (planned && planned < yesterday) chips.push({ date: planned, label: `${chipDate(planned)} · prevista` })
  chips.push({ date: yesterday, label: planned === yesterday ? 'Ieri · prevista' : 'Ieri' })
  chips.push({ date: today, label: planned === today ? 'Oggi · prevista' : 'Oggi' })
  const otherDate = !chips.some((c) => c.date === date)

  /** Back to the session: where this page was opened from, or to it when opened straight */
  function leave() {
    if (location.key === 'default') navigate(dayPath, { replace: true })
    else navigate(-1)
  }

  function update(i: number, state: ManualExercise) {
    setStates((all) => all.map((s, j) => (j === i ? state : s)))
  }

  function save(e: React.MouseEvent) {
    if (!day || !anyDone) return
    const runId = existingRunId ?? newRunId(date)
    const before = useSetLogStore.getState().entries
    const workoutsBefore = useWorkoutStore.getState().completedWorkouts
    const { workout, entries } = buildManualRun({
      day,
      week,
      programId: selectedProgram,
      date,
      runId,
      states,
      feeling,
      existing,
      existingEntries: existingRunId ? before.filter((en) => en.runId === existingRunId) : [],
    })
    const saved: WorkoutNote | null = note.trim()
      ? { id: `note-${workout.id}`, workoutId: workout.id, date, text: note.trim(), feeling }
      : null
    replaceRun(existing?.id ?? null, workout, saved)
    replaceLog(runId, entries)
    // An interrupted run written down is finished: no "Riprendi" left on the day
    if (existing?.partial) clearSession(dayOverrideKey(selectedProgram, week, day.dayOfWeek))
    fireConfettiFromEvent(e)
    const fresh: Party[] = [
      ...newRecords(before, useSetLogStore.getState().entries, runId).map((record): Party => ({ kind: 'lift', record })),
      ...newHangRecords(workoutsBefore, workout, existing).map((record): Party => ({ kind: 'hang', record })),
    ]
    // 50, 100, 200 sessions, after the records: only a session this save adds
    // to the finished ones (not one corrected)
    const reached = editing ? null : reachedMilestone(useWorkoutStore.getState().completedWorkouts, workout.id)
    if (reached) fresh.push({ kind: 'milestone', count: reached })
    if (fresh.length > 0) setParties(fresh)
    else leave()
  }

  const party = parties[0]
  /** The next record, or back to the session after the last */
  function nextParty() {
    if (parties.length > 1) setParties(parties.slice(1))
    else leave()
  }

  function deleteRun() {
    if (!existing) return
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    removeRun(existing.id)
    if (existingRunId) replaceLog(existingRunId, [])
    leave()
  }

  return (
    <div className="min-h-dvh bg-cream text-plum">
      <header className="flex items-center gap-3 px-5 pt-4 pb-4 ios-app:pt-8">
        <IconButton onClick={leave} aria-label="Indietro">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </IconButton>
        <div className="min-w-0 flex-1 text-center">
          <h1 className="font-poster text-[22px] leading-[1.1] narrow:text-[19px]">{editing ? 'Modifica la sessione' : 'Registra a mano'}</h1>
          <p className="truncate text-[13px] font-semibold text-plum-muted">
            {sessionLabel} · Settimana {week}
          </p>
        </div>
        {/* Keeps the title centred */}
        <span className="size-11 shrink-0 narrow:hidden" aria-hidden="true" />
      </header>

      <div className="mx-auto flex max-w-lg flex-col gap-7 px-5 pt-1" style={{ paddingBottom: barHeight + 24 }}>
        <p className="text-[14px] leading-snug text-plum-soft">
          {editing
            ? 'Correggi giorno, chili, ripetizioni e serie: la sessione si aggiorna ovunque, Progressi e record compresi.'
            : 'Allenamento fatto senza telefono? Segna come è andato: conta come una sessione fatta col timer. Parte dal programma, cambia solo quello che è andato diversamente.'}
        </p>

        <section aria-labelledby="log-date-title" className="flex flex-col gap-3">
          <h2 id="log-date-title" className="font-poster text-[22px] leading-tight">
            Quando l&apos;hai fatta?
          </h2>
          <div role="radiogroup" aria-labelledby="log-date-title" className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <DateChip key={chip.date} selected={date === chip.date} onClick={() => setDate(chip.date)}>
                {chip.label}
              </DateChip>
            ))}
            <span className="relative">
              <DateChip selected={otherDate} onClick={() => dateInput.current?.showPicker?.()} tabIndex={-1} ariaHidden>
                📅 {otherDate ? chipDate(date) : 'Altro giorno'}
              </DateChip>
              {/* Over the chip, see-through: a tap opens the phone's own date picker */}
              <input
                ref={dateInput}
                type="date"
                aria-label="Altro giorno"
                value={date}
                max={today}
                onClick={(e) => e.currentTarget.showPicker?.()}
                onChange={(e) => {
                  const picked = e.target.value
                  if (picked && picked <= today) setDate(picked)
                }}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </span>
          </div>
          {outsideWeek && (
            <p className="text-[13px] leading-snug text-plum-muted" data-testid="log-date-outside">
              È fuori dalla settimana {week}: la sessione resta comunque della settimana {week}.
            </p>
          )}
        </section>

        <section aria-labelledby="log-exercises-title" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="log-exercises-title" className="font-poster text-[22px] leading-tight">
              Com&apos;è andata
            </h2>
            <span className="shrink-0 font-mono text-[11px] uppercase text-brown narrow:hidden">tocca per cambiare</span>
          </div>
          {day.exercises.map((planned, i) => {
            const partner = getJumpsetPartner(day.exercises, i)
            return (
              <ManualExerciseCard
                key={planned.id}
                planned={planned}
                index={i}
                state={states[i]}
                onChange={(state) => update(i, state)}
                onSwitchAlternative={(useAlternative) =>
                  update(i, {
                    ...states[i],
                    useAlternative,
                    sets: setsForSwitch(planned, useAlternative, logEntries, program, selectedProgram, existingRunId),
                    setsDone: (useAlternative && planned.alternative ? planned.alternative : planned).sets,
                  })
                }
                jumpsetWith={partner == null ? undefined : day.exercises[partner].name}
              />
            )
          })}
          {anyDone && (
            <p className="text-center font-mono text-[11px] uppercase tracking-[0.08em] text-brown" data-testid="log-estimate">
              Stima: ~{Math.max(1, Math.round(estimate.duration / 60))} min di sessione
              {estimate.hang > 0 ? ` · ${formatPrimes(estimate.hang)} appeso` : ''}
            </p>
          )}
        </section>

        <FeelingPicker value={feeling} onChange={setFeeling} title="Come ti sentivi?" labelId="log-feeling-label" />

        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-label="Note sull'allenamento"
          placeholder="Note sull'allenamento... (opzionale)"
          className="min-h-[84px] w-full resize-none rounded-[18px] border-2 border-plum bg-paper px-3.5 py-3 text-[15px] leading-[1.4] text-plum placeholder:text-brown focus:shadow-[3px_3px_0_var(--color-plum)] focus:outline-none"
        />

        {existing && (
          <button
            type="button"
            onClick={deleteRun}
            className="mx-auto cursor-pointer text-sm font-bold text-danger underline underline-offset-2"
          >
            {confirmDelete ? 'Tocca di nuovo per eliminarla' : 'Elimina questa sessione'}
          </button>
        )}
      </div>

      <div ref={barRef} data-testid="manual-log-bar" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-plum bg-cream px-5 pt-3.5 pb-safe-[14px]">
        <div className="mx-auto max-w-lg">
          <Button variant="primary" size="lg" fullWidth disabled={!anyDone} onClick={save} className="whitespace-nowrap narrow:px-4">
            {editing ? '✓ Salva le modifiche' : '✓ Salva la sessione'}
          </Button>
        </div>
      </div>

      {party?.kind === 'lift' && (
        <NewRecordCelebration
          key={`lift-${party.record.track}-${parties.length}`}
          record={party.record}
          liftName={party.record.exerciseName}
          onClose={nextParty}
        />
      )}
      {party?.kind === 'hang' && (
        <HangRecordCelebration key={`hang-${party.record.name}-${parties.length}`} record={party.record} onClose={nextParty} />
      )}
      {party?.kind === 'milestone' && <MilestoneCelebration count={party.count} onClose={nextParty} />}
    </div>
  )
}

function DateChip({
  selected,
  onClick,
  children,
  tabIndex,
  ariaHidden,
}: {
  selected: boolean
  onClick: () => void
  children: React.ReactNode
  tabIndex?: number
  ariaHidden?: boolean
}) {
  return (
    <button
      type="button"
      role={ariaHidden ? undefined : 'radio'}
      aria-checked={ariaHidden ? undefined : selected}
      aria-hidden={ariaHidden}
      tabIndex={tabIndex}
      onClick={onClick}
      className={`cursor-pointer whitespace-nowrap rounded-full border-2 border-plum px-3.5 py-2 text-[14px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
        selected ? 'bg-pastel-butter font-extrabold shadow-[2px_2px_0_var(--color-plum)]' : 'bg-paper font-semibold'
      }`}
    >
      {children}
    </button>
  )
}
