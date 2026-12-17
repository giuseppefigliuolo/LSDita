import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import BottomSheet from '../ui/BottomSheet'
import Button from '../ui/Button'
import DayChips from '../ui/DayChips'
import ToggleRow from '../settings/ToggleRow'
import { useFallStore } from '../../store/useFallStore'
import { useBenchmarkStore } from '../../store/useBenchmarkStore'
import { useToday } from '../../hooks/useToday'
import { shiftDays } from '../../utils/dateUtils'
import {
  anxietyBand,
  BAD_ANXIETY,
  CALM_ANXIETY,
  fallLevel,
  FALL_LEVELS,
  FALL_TEST_ID,
  FALLS_PER_LEVEL,
  formatFallTest,
  nextFallLevel,
} from '../../utils/fallLadder'
import type { BenchmarkPhase, FallSession } from '../../types'
import { ANXIETY_TONES } from '../../styles/tones'
import { COLOR, posterOutline } from '../../styles/tokens'

/** A test week: the session can also go in the program's "Scala del volo" test */
export interface FallTest {
  programId: string
  phase: BenchmarkPhase
  /** What the test says now ('' when empty) */
  current: string
}

const MAX_FALLS = 20
const ANXIETY = Array.from({ length: 11 }, (_, i) => i)

const BAND_WORDS = {
  calm: `Fino a ${CALM_ANXIETY}: tranquillo. Due sedute così e sali.`,
  mid: `Da ${CALM_ANXIETY + 1} a ${BAD_ANXIETY}: resti a questo livello.`,
  bad: `Sopra ${BAD_ANXIETY}: la prossima volta un livello indietro.`,
}

/**
 * "I voli di oggi": the day, the level fallen at, how many falls and the
 * highest anxiety. Opened from the lead session's card and from Progressi;
 * on a test week it also fills the test.
 */
export default function FallLogSheet({
  initial,
  testLevel,
  test,
  onClose,
  day,
}: {
  /** The day a new log starts from (a week gone by); today when not given */
  day?: string
  /** The session being corrected; none to log a new one */
  initial?: FallSession
  /** Where a ladder with no sessions starts */
  testLevel: number | null
  test?: FallTest | null
  onClose: () => void
}) {
  const today = useToday()
  const sessions = useFallStore((s) => s.sessions)
  const saveSession = useFallStore((s) => s.saveSession)
  const removeSession = useFallStore((s) => s.removeSession)
  const setResult = useBenchmarkStore((s) => s.setResult)

  const start = day && day < today ? day : today
  const [date, setDate] = useState(initial?.date ?? start)
  const [level, setLevel] = useState(() => initial?.level ?? nextFallLevel(sessions, { before: start, testLevel }).level)
  const [falls, setFalls] = useState(initial?.falls ?? FALLS_PER_LEVEL)
  const [anxiety, setAnxiety] = useState<number | null>(initial?.anxiety ?? null)
  const [toTest, setToTest] = useState(() => test != null && test.current.trim() === '')

  const yesterday = shiftDays(today, -1)
  const chips = [
    { date: yesterday, label: 'Ieri' },
    { date: today, label: 'Oggi' },
  ]
  const others = sessions.filter((s) => s.id !== initial?.id && s.date !== date)
  const after =
    anxiety == null
      ? null
      : nextFallLevel([...others, { id: 'draft', date, level, falls, anxiety }], { testLevel })
  const replaces = sessions.find((s) => s.date === date && s.id !== initial?.id)

  function save(dismiss: () => void) {
    if (anxiety == null) return
    saveSession({ date, level, falls, anxiety }, initial?.id)
    if (test && toTest) setResult(test.programId, test.phase.id, FALL_TEST_ID, formatFallTest({ level, anxiety }))
    dismiss()
  }

  return (
    <BottomSheet onClose={onClose} showCloseButton dragFrom="handle">
      {(dismiss) => (
        <div className="flex flex-col gap-5 px-5 pb-safe-[24px] text-ink" data-testid="fall-log-sheet">
          <div>
            <h2 className="pr-10 font-poster text-[26px] leading-tight">{initial ? 'Correggi i voli' : 'I voli di oggi'}</h2>
            <p className="text-sm text-brown">
              Il livello più alto da cui hai volato e l&apos;ansia del volo peggiore.
            </p>
          </div>

          <Question id="fall-date-title" title="Quando?">
            <DayChips chips={chips} value={date} onChange={setDate} max={today} labelledBy="fall-date-title" />
            {replaces && (
              <p className="text-[13px] leading-snug text-ink-muted" data-testid="fall-replaces">
                Quel giorno c&apos;è già una seduta: questa prende il suo posto.
              </p>
            )}
          </Question>

          <Question id="fall-level-title" title="Livello">
            <Choices
              labelledBy="fall-level-title"
              values={FALL_LEVELS.map((l) => l.level)}
              value={level}
              onChange={setLevel}
              columns="grid-cols-7"
              name={(l) => `Livello ${l}`}
              checkedClass="bg-mustard text-ink"
            />
            <p className="text-[13px] leading-snug text-ink" data-testid="fall-level-detail">
              {fallLevel(level).detail}
            </p>
          </Question>

          <Question id="fall-count-title" title="Voli">
            <div className="flex items-center gap-4" role="group" aria-labelledby="fall-count-title">
              <CountButton label="Un volo in meno" disabled={falls <= 1} onClick={() => setFalls(falls - 1)}>
                −
              </CountButton>
              <span className="w-10 text-center font-timer text-3xl font-bold" aria-live="polite" data-testid="fall-count">
                {falls}
              </span>
              <CountButton label="Un volo in più" disabled={falls >= MAX_FALLS} onClick={() => setFalls(falls + 1)}>
                +
              </CountButton>
              <span className="text-[13px] leading-snug text-ink-muted">{FALLS_PER_LEVEL} per livello, 3–5 in tutto</span>
            </div>
          </Question>

          <Question id="fall-anxiety-title" title="Ansia più alta, da 0 a 10">
            <Choices
              checkedClass="fill-scope"
              labelledBy="fall-anxiety-title"
              values={ANXIETY}
              value={anxiety}
              onChange={setAnxiety}
              columns="grid-cols-6"
              name={(a) => `Ansia ${a}`}
              // The band's strong colour, the number in paper with the poster outline (like a grade chip)
              checkedStyle={(a) => ({
                backgroundColor: ANXIETY_TONES[anxietyBand(a)].border,
                color: COLOR.posterInk,
                textShadow: posterOutline(1, 1.5),
              })}
            />
            <p className="min-h-[1lh] text-[13px] leading-snug text-ink-muted" data-testid="fall-anxiety-hint">
              {anxiety == null ? 'Scegli quanto ti ha fatto paura il volo peggiore.' : BAND_WORDS[anxietyBand(anxiety)]}
            </p>
          </Question>

          {after && (
            <p className="night-card rounded-2xl border-2 border-line bg-pastel-lavender px-4 py-3 text-[14px] leading-snug" data-testid="fall-next">
              La prossima volta: <span className="font-extrabold">livello {after.level}</span> · {fallLevel(after.level).title}
            </p>
          )}

          {test && (
            <ToggleRow
              label={`Segna anche nei Test · ${test.phase.label}`}
              description={
                test.current.trim()
                  ? `Ora c'è «${test.current}»: lo sostituisce con ${
                      anxiety == null ? 'livello e ansia di oggi' : `«${formatFallTest({ level, anxiety })}»`
                    }.`
                  : 'Livello e ansia vanno nel test della scala del volo.'
              }
              enabled={toTest}
              onToggle={() => setToTest(!toTest)}
            />
          )}

          <div className="flex flex-col gap-3">
            <Button size="lg" fullWidth disabled={anxiety == null} onClick={() => save(dismiss)}>
              Salva
            </Button>
            {initial && (
              <Button
                variant="danger"
                fullWidth
                onClick={() => {
                  removeSession(initial.id)
                  dismiss()
                }}
              >
                Elimina la seduta
              </Button>
            )}
          </div>
        </div>
      )}
    </BottomSheet>
  )
}

function Question({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
        {title}
      </h3>
      {children}
    </section>
  )
}

/** Numbered chips, one picked: a radiogroup, the arrows move the pick */
function Choices({
  labelledBy,
  values,
  value,
  onChange,
  columns,
  name,
  checkedClass = '',
  checkedStyle,
}: {
  labelledBy: string
  values: number[]
  value: number | null
  onChange: (v: number) => void
  columns: string
  name: (v: number) => string
  /** Fill of the picked chip, when not set by `checkedStyle` */
  checkedClass?: string
  checkedStyle?: (v: number) => CSSProperties
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  function onKey(e: KeyboardEvent, index: number) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = Math.min(values.length - 1, Math.max(0, index + step))
    onChange(values[next])
    refs.current[next]?.focus()
  }
  const focusable = value == null ? values[0] : value
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className={`grid gap-1.5 ${columns}`}>
      {values.map((v, i) => {
        const checked = v === value
        return (
          <button
            key={v}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={name(v)}
            tabIndex={v === focusable ? 0 : -1}
            onClick={() => onChange(v)}
            onKeyDown={(e) => onKey(e, i)}
            style={checked ? checkedStyle?.(v) : undefined}
            className={`min-h-11 min-w-0 cursor-pointer rounded-xl border-2 border-line font-mono text-base font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
              checked
                ? `-translate-x-0.5 -translate-y-0.5 shadow-[3px_3px_0_var(--color-shadow)] ${checkedClass}`
                : 'bg-surface text-ink'
            }`}
          >
            {v}
          </button>
        )
      })}
    </div>
  )
}

function CountButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: string
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="size-11 shrink-0 cursor-pointer rounded-full border-2 border-line bg-surface font-mono text-xl font-bold text-ink shadow-[2px_2px_0_var(--color-shadow)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet disabled:cursor-default disabled:opacity-30"
    >
      {children}
    </motion.button>
  )
}
