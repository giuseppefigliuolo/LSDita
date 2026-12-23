import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Exercise, SetLogEntry } from '../../types'
import { COLOR } from '../../styles/tokens'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import { kgText } from '../../utils/plates'
import { liftSetText } from '../../utils/setLog'
import { liftChartSessions, niceTicks, type ChartSession } from '../../utils/liftChart'

/** Carico: the heaviest set; massimale: the estimated one-rep max (checked for colour blindness on paper) */
const LOAD_COLOR = COLOR.posterRed
// Violet by day; mint at night, where the chart series are the yellow, mint, orange and peach
const MAX_COLOR = `color-mix(in srgb, ${COLOR.pastelMint} calc(100% * var(--night, 0)), ${COLOR.violet})`

const HEIGHT = 176
const PAD = { top: 14, right: 14, bottom: 24, left: 36 }

const day = (iso: string) => formatDayMonthIT(parseLocalDate(iso))

/** Live width of an element, for an SVG drawn at the size it shows (text stays its size) */
function useWidth(initial: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setWidth(el.clientWidth || initial)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [initial])
  return [ref, width] as const
}

/**
 * "Andamento" of a lift: one point per session, the kilos of its heaviest set
 * (Carico) and its estimated one-rep max (Massimale stimato), on one kilo
 * axis. A tap (or the arrows) picks a session and the line above reads it;
 * it starts on the latest. The list of sessions under it holds every number.
 * A lift never loaded has no kilos to follow: one line, the reps of its best set.
 */
export default function LiftChart({ history, equipment }: { history: SetLogEntry[]; equipment?: Exercise['equipment'] }) {
  const sessions = liftChartSessions(history)
  // The session picked, by its entry: a session deleted before it doesn't move it
  const [picked, setPicked] = useState<string | null>(null)
  const [ref, width] = useWidth(320)

  // One element measured in both states: the chart takes the width it's given
  if (sessions.length < 2) {
    return (
      <div ref={ref}>
        <p className="rounded-[18px] border-2 border-dashed border-line/40 px-4 py-3 text-center text-sm text-brown" data-testid="lift-chart-empty">
          Il grafico parte dalla seconda sessione.
        </p>
      </div>
    )
  }

  const pickedIndex = sessions.findIndex((s) => s.entryId === picked)
  const index = pickedIndex >= 0 ? pickedIndex : sessions.length - 1
  const pick = (i: number) => setPicked(sessions[Math.min(sessions.length - 1, Math.max(0, i))].entryId)
  const current = sessions[index]
  const repsOnly = sessions.every((s) => s.top.kg <= 0)
  const main = (s: ChartSession) => (repsOnly ? s.top.reps : s.top.kg)
  const values = sessions.flatMap((s) => (repsOnly ? [s.top.reps] : [s.top.kg, s.max]))
  const ticks = niceTicks(Math.min(...values), Math.max(...values))
  const lo = ticks[0]
  const hi = ticks[ticks.length - 1]
  const plotW = Math.max(width - PAD.left - PAD.right, 10)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (i * plotW) / (sessions.length - 1)
  const y = (kg: number) => PAD.top + plotH - ((kg - lo) / (hi - lo || 1)) * plotH
  const line = (pick: (s: ChartSession) => number) => sessions.map((s, i) => `${x(i)},${y(pick(s))}`).join(' ')

  // The session under the finger: the nearest point, measured on the plot
  // (the hit area runs a little past both ends of it)
  const pickAt = (e: PointerEvent<SVGRectElement>) => {
    const left = e.currentTarget.ownerSVGElement!.getBoundingClientRect().left
    pick(Math.round(((e.clientX - left - PAD.left) / plotW) * (sessions.length - 1)))
  }
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    pick(index + step)
  }

  const last = sessions[sessions.length - 1]
  return (
    <div ref={ref} data-testid="lift-chart">
      {/* The session picked, read out: fixed height, so the chart never jumps */}
      <div className="mb-1.5 flex min-h-[40px] flex-wrap items-baseline gap-x-3 gap-y-0.5" aria-live="polite" data-testid="lift-chart-readout">
        <p className="w-full font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-ink-muted">
          {day(current.date)} · sett. {current.weekNumber}
        </p>
        <p className="text-[14px] font-extrabold text-ink">
          {current.top.kg > 0
            ? `Carico ${kgText(current.top.kg)} kg × ${current.top.reps}`
            : liftSetText({ equipment }, current.top.kg, current.top.reps)}
        </p>
        {current.max > 0 && (
          <p className="text-[14px] font-bold text-ink-soft">Massimale stimato {kgText(current.max)} kg</p>
        )}
      </div>

      <svg
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        className="block touch-pan-y select-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
        tabIndex={0}
        role="img"
        aria-label={`Andamento in ${sessions.length} sessioni: ${
          repsOnly
            ? `ripetizioni da ${sessions[0].top.reps} a ${last.top.reps}`
            : `carico da ${kgText(sessions[0].top.kg)} a ${kgText(last.top.kg)} kg, massimale stimato da ${kgText(sessions[0].max)} a ${kgText(last.max)} kg`
        }. Frecce per scorrere le sessioni.`}
        onKeyDown={onKey}
      >
        {(repsOnly ? ticks.filter(Number.isInteger) : ticks).map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={COLOR.sand} strokeWidth="1" />
            <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={COLOR.inkMuted} className="font-mono tabular-nums">
              {kgText(t)}
            </text>
          </g>
        ))}
        <text x={PAD.left} y={HEIGHT - 6} fontSize="11" fill={COLOR.inkMuted} className="font-mono">
          {day(sessions[0].date)}
        </text>
        <text x={width - PAD.right} y={HEIGHT - 6} textAnchor="end" fontSize="11" fill={COLOR.inkMuted} className="font-mono">
          {day(last.date)}
        </text>

        <line x1={x(index)} x2={x(index)} y1={PAD.top} y2={PAD.top + plotH} stroke={COLOR.line} strokeWidth="1" />

        {!repsOnly && <polyline points={line((s) => s.max)} fill="none" stroke={MAX_COLOR} strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" strokeLinejoin="round" />}
        <polyline points={line(main)} fill="none" stroke={LOAD_COLOR} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {sessions.map((s, i) => (
          <circle key={s.entryId} cx={x(i)} cy={y(main(s))} r={i === index ? 6 : 4} fill={LOAD_COLOR} stroke={COLOR.surface} strokeWidth="2" />
        ))}
        {!repsOnly && <circle cx={x(index)} cy={y(current.max)} r="5" fill={MAX_COLOR} stroke={COLOR.surface} strokeWidth="2" />}

        {/* The finger's target: the whole plot, wider than any point */}
        <rect
          x={PAD.left - 12}
          y={0}
          width={plotW + 24}
          height={HEIGHT}
          fill="transparent"
          onPointerDown={pickAt}
          onPointerMove={(e) => e.buttons > 0 && pickAt(e)}
        />
      </svg>

      {repsOnly ? (
        <p className="mt-3 flex gap-2.5 text-[13px] leading-snug text-ink-soft">
          <LegendKey color={LOAD_COLOR} />
          <span>
            <strong className="text-ink">Ripetizioni</strong>: quelle della serie migliore di ogni sessione.
          </span>
        </p>
      ) : (
        <>
          <ul className="mt-3 space-y-1.5 text-[13px] leading-snug text-ink-soft">
            <li className="flex gap-2.5">
              <LegendKey color={LOAD_COLOR} />
              <span>
                <strong className="text-ink">Carico</strong>: i kg della serie più pesante di ogni sessione.
              </span>
            </li>
            <li className="flex gap-2.5">
              <LegendKey color={MAX_COLOR} dashed />
              <span>
                <strong className="text-ink">Massimale stimato</strong>: i kg che alzeresti per una sola ripetizione,
                calcolati da chili e ripetizioni di ogni serie.
              </span>
            </li>
          </ul>
          <p className="mt-2 text-xs text-brown">
            Se a parità di peso fai più ripetizioni, il carico resta fermo ma il massimale sale: stai diventando più
            forte anche così.
          </p>
        </>
      )}
    </div>
  )
}

/** A short piece of the series' line, its dot for the solid one */
function LegendKey({ color, dashed = false }: { color: string; dashed?: boolean }) {
  return (
    <svg width="24" height="12" viewBox="0 0 24 12" aria-hidden="true" className="mt-[5px] shrink-0">
      <line x1="1" x2="23" y1="6" y2="6" stroke={color} strokeWidth="2" strokeLinecap="round" strokeDasharray={dashed ? '5 4' : undefined} />
      {!dashed && <circle cx="12" cy="6" r="4" fill={color} stroke={COLOR.surface} strokeWidth="2" />}
    </svg>
  )
}
