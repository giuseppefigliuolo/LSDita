import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { AnimatePresence } from 'framer-motion'
import type { Climb } from '../../types'
import { useLogbookStore } from '../../store/useLogbookStore'
import {
  buildPyramid,
  canShiftGoal,
  gradeWithArticle,
  PYRAMID_KINDS,
  PYRAMID_MODES,
  pyramidGoalKey,
  pyramidKinds,
  pyramidVerdict,
  rowBlocks,
  shiftGoal,
  type PyramidKind,
  type PyramidMode,
  type PyramidRow,
  type SendType,
} from '../../utils/gradePyramid'
import { ASCENT_LABELS, gradeTone } from '../../utils/climbGrades'
import { COLOR, posterOutline, RADIUS, SHADOW } from '../../styles/tokens'
import PosterShareSheet from '../ui/PosterShareSheet'
import { pyramidLabel, PYRAMID_HEIGHT, PYRAMID_WIDTH, renderPyramid } from './pyramidImage'

/** The square of a send, by how it went: the logbook's ascent colours at full strength */
const SEND_COLOR: Record<SendType, string> = {
  onsight: COLOR.green,
  flash: COLOR.mustard,
  redpoint: COLOR.posterRed,
}

/**
 * "Piramide": the sends of the logbook stacked under a goal grade (the one
 * after the best send, or one picked with ‹ ›): 1 at the goal, 2 one grade
 * below, 4 two below, 8 three below. Crag routes, boulders and the gym each
 * have their own; counted as every send or only a vista and flash.
 */
export default function GradePyramid({ climbs }: { climbs: Climb[] }) {
  const kinds = useMemo(() => pyramidKinds(climbs), [climbs])
  const [pickedKind, setKind] = useState<PyramidKind>('crag')
  const [mode, setMode] = useState<PyramidMode>('sends')
  const goals = useLogbookStore((s) => s.pyramidGoals)
  const setGoal = useLogbookStore((s) => s.setPyramidGoal)
  const [sharing, setSharing] = useState(false)

  const kind = kinds.includes(pickedKind) ? pickedKind : kinds[0]
  const key = kind ? pyramidGoalKey(kind, mode) : ''
  const pyramid = useMemo(
    () => (kind ? buildPyramid(climbs, kind, mode, goals[key]) : null),
    [climbs, kind, mode, goals, key],
  )
  const render = useCallback(() => renderPyramid(pyramid!), [pyramid])
  if (!kind || !pyramid) return null

  function moveGoal(by: number) {
    const next = shiftGoal(pyramid!.goal, by)
    // Back on the next grade: follow it again as the sends come
    const auto = buildPyramid(climbs, kind!, mode)?.goal
    setGoal(key, next === auto ? null : next)
  }

  return (
    <section
      aria-labelledby="pyramid-title"
      data-testid="grade-pyramid"
      className="mb-4 border-[3px] border-plum p-4"
      style={{ backgroundColor: COLOR.paper, borderRadius: RADIUS.card, boxShadow: SHADOW.md }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-plum-muted">Piramide</p>
          <h2 id="pyramid-title" className="text-2xl leading-tight text-plum" style={{ fontFamily: 'var(--font-display)' }}>
            Verso {gradeWithArticle(pyramid.goal)}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setSharing(true)}
          aria-label="Condividi la piramide"
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-plum bg-pastel-butter text-plum shadow-[2px_2px_0_var(--color-plum)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
        </button>
      </div>

      <div className="mt-3 flex flex-col gap-2">
        {kinds.length > 1 && (
          <ChoiceChips
            label="Salite"
            value={kind}
            options={PYRAMID_KINDS.filter((k) => kinds.includes(k.kind)).map((k) => ({ value: k.kind, label: k.label }))}
            onChange={setKind}
          />
        )}
        <ChoiceChips
          label="Conta"
          value={mode}
          options={PYRAMID_MODES.map((m) => ({ value: m.mode, label: m.label }))}
          onChange={setMode}
        />
      </div>

      <div className="mt-4 flex items-center justify-center gap-3" data-testid="pyramid-goal">
        <GoalButton label="Obiettivo più facile" disabled={!canShiftGoal(pyramid.goal, -1)} onClick={() => moveGoal(-1)}>
          <polyline points="15 18 9 12 15 6" />
        </GoalButton>
        <p className="min-w-0 text-center text-xs text-brown">
          {pyramid.auto ? (
            pyramid.best ? (
              <>
                Il grado dopo il tuo massimo, <span className="font-bold text-plum">{pyramid.best}</span>
              </>
            ) : (
              'Il grado più duro che hai chiuso'
            )
          ) : (
            <button
              type="button"
              onClick={() => setGoal(key, null)}
              className="min-h-11 cursor-pointer font-bold text-plum underline underline-offset-2"
            >
              Torna al prossimo grado
            </button>
          )}
        </p>
        <GoalButton label="Obiettivo più difficile" disabled={!canShiftGoal(pyramid.goal, 1)} onClick={() => moveGoal(1)}>
          <polyline points="9 18 15 12 9 6" />
        </GoalButton>
      </div>

      <ol className="mt-3 flex flex-col gap-2" aria-label={`Piramide verso ${gradeWithArticle(pyramid.goal)}`}>
        {pyramid.rows.map((row, i) => (
          <Step key={row.grade} row={row} goal={i === 0} />
        ))}
      </ol>

      <Legend mode={mode} />

      <p className="mt-3 text-sm font-bold leading-snug text-plum" data-testid="pyramid-verdict">
        {pyramidVerdict(pyramid)}
      </p>

      <AnimatePresence>
        {sharing && (
          <PosterShareSheet
            title="La tua piramide"
            subtitle={`${pyramidLabel(pyramid)} · obiettivo ${pyramid.goal}`}
            render={render}
            fileName={`piramide-${pyramid.kind}-${pyramid.goal.replace('+', 'plus')}.png`}
            width={PYRAMID_WIDTH}
            height={PYRAMID_HEIGHT}
            imageAlt={`Piramide dei gradi verso ${gradeWithArticle(pyramid.goal)}: ${pyramidVerdict(pyramid)}`}
            share={{ title: `Piramide · ${pyramidLabel(pyramid)}`, text: pyramidVerdict(pyramid) }}
            sentLabel="Inviata!"
            testId="share-pyramid-sheet"
            imageTestId="share-pyramid-image"
            onClose={() => setSharing(false)}
          />
        )}
      </AnimatePresence>
    </section>
  )
}

function Step({ row, goal }: { row: PyramidRow; goal: boolean }) {
  const { filled, empty, extra } = rowBlocks(row)
  const tone = gradeTone(row.grade)
  const said =
    row.missing > 0
      ? `${row.grade}: ${row.have} su ${row.need}, ne ${row.missing === 1 ? 'manca' : 'mancano'} ${row.missing}`
      : `${row.grade}: ${row.have} su ${row.need}, fatto`
  return (
    <li className="flex items-center gap-2" aria-label={said} data-testid="pyramid-step">
      <span
        aria-hidden="true"
        className="flex h-8 w-12 shrink-0 items-center justify-center border-2 border-plum font-timer text-sm font-bold"
        style={{
          backgroundColor: tone.bg,
          color: tone.text,
          textShadow: posterOutline(1, 1.5),
          borderRadius: RADIUS.btnSm,
          boxShadow: goal ? SHADOW.xs : undefined,
        }}
      >
        {row.grade}
      </span>
      <span aria-hidden="true" className="flex min-w-0 flex-1 items-center justify-center gap-1">
        {filled.map((type, i) => (
          <span
            key={`${type}-${i}`}
            data-send={type}
            className="size-[18px] shrink-0 rounded-[5px] border-2 border-plum"
            style={{ backgroundColor: SEND_COLOR[type] }}
          />
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <span key={`todo-${i}`} data-send="todo" className="size-[18px] shrink-0 rounded-[5px] border-2 border-dashed border-plum-muted" />
        ))}
        {extra > 0 && <span className="ml-0.5 font-mono text-[11px] font-bold text-plum">+{extra}</span>}
      </span>
    </li>
  )
}

function Legend({ mode }: { mode: PyramidMode }) {
  const types: SendType[] = mode === 'sends' ? ['onsight', 'flash', 'redpoint'] : ['onsight', 'flash']
  return (
    <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-semibold text-plum" aria-label="Legenda">
      {types.map((t) => (
        <li key={t} className="flex items-center gap-1">
          <span aria-hidden="true" className="size-3 rounded-[3px] border-[1.5px] border-plum" style={{ backgroundColor: SEND_COLOR[t] }} />
          {ASCENT_LABELS[t]}
        </li>
      ))}
      <li className="flex items-center gap-1">
        <span aria-hidden="true" className="size-3 rounded-[3px] border-[1.5px] border-dashed border-plum-muted" />
        Da chiudere
      </li>
    </ul>
  )
}

function GoalButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-plum bg-paper text-plum shadow-[2px_2px_0_var(--color-plum)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet disabled:cursor-default disabled:opacity-30 disabled:shadow-none"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </button>
  )
}

/**
 * A few chips, one picked: a radiogroup (the arrows move the pick), so the
 * logbook's filter buttons keep their names to themselves.
 */
function ChoiceChips<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  function onKey(e: KeyboardEvent, index: number) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (index + step + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o, i) => {
        const checked = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={`min-h-8 cursor-pointer whitespace-nowrap rounded-full border-2 border-plum px-3 text-xs font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
              checked ? 'bg-plum text-paper shadow-[2px_2px_0_var(--color-mustard)]' : 'bg-transparent text-plum'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

