import type { ReactNode } from 'react'
import type { TrainingDay } from '../../types'
import type { DayStatus } from '../../utils/dayStatus'
import { getDayDurationLabel } from '../../utils/programUtils'
import { useLiftsAsDone } from '../../hooks/useLiftsAsDone'
import { getJumpsetPartner } from '../../utils/jumpset'
import Button from '../ui/Button'
import DoneStamp from '../ui/DoneStamp'
import { ArrowLeftRightIcon, FlameIcon, PlayIcon } from '../ui/LucideIcons'
import { nextPtSession, type NextWhen } from '../../utils/ptWeek'
import { getDayNameIT } from '../../utils/dateUtils'
import { usePtBrand } from './brand'
import { dayPastel } from './dayPastel'

interface PtHomePlanProps {
  /** The week's sessions: A, B, C… "quando vuoi", or a card by weekday */
  days: TrainingDay[]
  /**
   * The card's last week, once it's all done: `card` the card is over (not
   * "see you next week"); `steps` its progression is, and the weeks after
   * repeat the last one (an open-ended card)
   */
  closing?: 'card' | 'steps'
  /** Weeks of progression in the card, for `closing: 'steps'` */
  steps?: number
  statusOf: (day: TrainingDay) => DayStatus
  /** YYYY-MM-DD */
  today: string
  /** Day week 1 began: where a weekday falls in the week under way */
  startDate: string | null
  onOpenDay: (day: TrainingDay) => void
  /** e.g. "5'"; absent, no warm-up link */
  warmupSummary?: string
  onOpenWarmup: () => void
  /**
   * A week gone by, opened with the arrows to write down a session done
   * without the phone: only its tiles, no "Oggi tocca a"
   */
  past?: boolean
  /** The week's title ("La settimana", or "Settimana 3" for one gone by) */
  title?: string
  /** The arrows to the weeks gone by, beside the title */
  weekNav?: ReactNode
  /** Under the title: a week gone by's theme and days, and the way back */
  subtitle?: ReactNode
}

/**
 * Home of the gym app: the session that comes next as a "scaletta" (the
 * warm-up, then one line per jumpset or lone exercise) with its button; then
 * the week as one row of tiles, each with its own colour, stamped when done.
 */
export default function PtHomePlan({
  days,
  closing,
  steps,
  statusOf,
  today,
  startDate,
  onOpenDay,
  warmupSummary,
  onOpenWarmup,
  past = false,
  title = 'La settimana',
  weekNav,
  subtitle,
}: PtHomePlanProps) {
  const brand = usePtBrand()
  const upcoming = past ? null : nextPtSession(days, statusOf, today, startDate)
  const next = upcoming && days[upcoming.index]
  const doneCount = days.filter((d) => statusOf(d) === 'done').length

  return (
    <div className="flex flex-col gap-6">
      {past ? null : upcoming && next ? (
        <NextSession
          day={next}
          index={upcoming.index}
          when={upcoming.when}
          resume={statusOf(next) === 'partial'}
          onOpen={() => onOpenDay(next)}
          warmupSummary={warmupSummary}
          onOpenWarmup={onOpenWarmup}
        />
      ) : (
        <section data-testid="pt-next" className={`relative px-5 pt-5 pb-6 ${CARD}`}>
          {closing === 'card' ? (
            <>
              <p className={EYEBROW}>Ultima settimana</p>
              <h2 className="mt-1 font-poster text-[30px] leading-tight">Scheda finita!</h2>
              <p className="mt-1 text-[14px] font-semibold leading-snug text-ink-soft">
                Hai chiuso l&apos;ultima settimana. Chiedi {brand.asks} la prossima scheda: intanto puoi rifare
                le sessioni che vuoi.
              </p>
            </>
          ) : closing === 'steps' ? (
            <>
              <p className={EYEBROW}>Ultimo passo della scheda</p>
              <h2 className="mt-1 font-poster text-[30px] leading-tight">Progressione completata!</h2>
              <p className="mt-1 text-[14px] font-semibold leading-snug text-ink-soft">
                Hai fatto {steps ? `tutte e ${steps} le settimane` : 'tutte le settimane'} della scheda. Dalla
                prossima si ripete l&apos;ultima, finché {brand.giver} non ti dà la scheda nuova.
              </p>
            </>
          ) : (
            <>
              <p className={EYEBROW}>Questa settimana</p>
              <h2 className="mt-1 font-poster text-[30px] leading-tight">Tutto fatto!</h2>
              <p className="mt-1 text-[14px] font-semibold leading-snug text-ink-soft">
                {doneCount === 1 ? 'La scheda è fatta' : `Tutte e ${doneCount} le schede sono fatte`}. Ci vediamo
                la settimana prossima.
              </p>
            </>
          )}
          <DoneStamp className="-right-2 -top-4" />
        </section>
      )}

      <section className="flex flex-col gap-3" data-testid="pt-week">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-poster text-[24px] leading-tight text-ink">{title}</h2>
          {weekNav}
        </div>
        {subtitle}
        <div
          className={`grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2.5 ${
            // "Lun", "Mar" and the stamp don't fit three to a row on a tiny screen
            days.some((d, i) => dayLetter(d, i).length > 1) ? 'narrow:grid-cols-[repeat(2,minmax(0,1fr))]' : ''
          }`}
        >
          {days.map((day, i) => (
            <DayTile
              key={day.dayOfWeek}
              day={day}
              index={i}
              status={statusOf(day)}
              next={i === upcoming?.index ? upcoming.when : undefined}
              past={past}
              onOpen={() => onOpenDay(day)}
            />
          ))}
        </div>
      </section>
    </div>
  )
}

/** The paper card of the Home: ink border, flat shadow */
const CARD = 'rounded-[28px] border-2 border-line bg-surface text-ink shadow-[4px_4px_0_var(--color-shadow)]'
/** The "Oggi tocca a" card: raised, and the one place with the accent shadow (violet at night) */
const TODAY_CARD = 'rounded-[28px] border-2 border-line bg-surface-raised text-ink shadow-[4px_4px_0_var(--color-shadow-accent)]'
const EYEBROW = 'font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted'
const FOCUS = 'focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet'

function dayLetter(day: TrainingDay, index: number): string {
  return day.label ?? String.fromCharCode(65 + index)
}

/** Over the next session: "Oggi tocca a", or the day a card by weekday gives it */
function nextEyebrow(day: TrainingDay, when: NextWhen): string {
  if (when === 'today') return 'Oggi tocca a'
  const name = getDayNameIT(day.dayOfWeek)
  return when === 'ahead' ? `Prossima · ${name}` : `Da recuperare · ${name}`
}

type Step =
  | { kind: 'jumpset'; key: string; number: number; first: string; second: string }
  | { kind: 'single'; key: string; position: number; name: string }

/**
 * The day's exercises in order as the program groups them: a jumpset's two
 * on one step (J1, J2…), a lone exercise on its own with its place in the
 * session (07)
 */
function scaletta(day: TrainingDay): Step[] {
  const steps: Step[] = []
  day.exercises.forEach((e, i) => {
    const partner = getJumpsetPartner(day.exercises, i)
    if (partner != null && partner < i) return
    if (partner != null) {
      const number = steps.filter((s) => s.kind === 'jumpset').length + 1
      steps.push({ kind: 'jumpset', key: e.id, number, first: e.name, second: day.exercises[partner].name })
    } else {
      steps.push({ kind: 'single', key: e.id, position: i + 1, name: e.name })
    }
  })
  return steps
}

function NextSession({
  day,
  index,
  when,
  resume,
  onOpen,
  warmupSummary,
  onOpenWarmup,
}: {
  day: TrainingDay
  index: number
  when: NextWhen
  resume: boolean
  onOpen: () => void
  warmupSummary?: string
  onOpenWarmup: () => void
}) {
  const steps = scaletta(day)
  const letter = dayLetter(day, index)
  const eyebrow = resume ? 'Da finire' : nextEyebrow(day, when)
  const lifts = useLiftsAsDone()

  return (
    <section
      data-testid="pt-next"
      aria-label={`${eyebrow} ${letter}: ${day.title}`}
      className={`flex flex-col gap-4 p-[18px] narrow:p-3.5 ${TODAY_CARD}`}
    >
      <div className="flex items-center gap-3.5 narrow:gap-3">
        <span
          aria-hidden
          className={`flex h-20 w-[72px] shrink-0 -rotate-4 items-center justify-center rounded-[18px] border-2 border-line font-poster ${letter.length > 1 ? 'text-[30px]' : 'text-[52px]'} leading-none shadow-[3px_3px_0_var(--color-shadow)] ${dayPastel(index)}`}
        >
          {letter}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className={EYEBROW}>{eyebrow}</p>
          <h2 className="font-poster text-[23px] leading-[1.1] text-balance narrow:text-[20px]">{day.title}</h2>
          <p className="font-mono text-[11px] uppercase tracking-[0.08em]">
            {day.exercises.length} esercizi · <span className="whitespace-nowrap">{getDayDurationLabel(day, lifts)}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-col">
        {warmupSummary && (
          <button
            type="button"
            onClick={onOpenWarmup}
            className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[14px] border-2 border-dashed border-line px-3 py-2.5 text-left transition-colors active:bg-page ${FOCUS}`}
          >
            <FlameIcon className="size-5 shrink-0" />
            <span className="min-w-0 flex-1 text-[15px] font-bold leading-tight">Riscaldamento</span>
            <span className="shrink-0 whitespace-nowrap font-mono text-[12px] font-bold">{warmupSummary}</span>
          </button>
        )}
        <ul role="list">
          {steps.map((step, i) => (
            <li
              key={step.key}
              className={`flex items-center gap-3 ${i === 0 ? 'pt-3.5 pb-3' : 'py-3'} ${
                i < steps.length - 1 ? 'border-b-2 border-dashed border-sand' : ''
              }`}
            >
              <span
                aria-hidden
                className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-line font-mono text-[12px] font-bold ${
                  step.kind === 'jumpset' ? 'bg-pastel-peach' : 'bg-surface'
                }`}
              >
                {step.kind === 'jumpset' ? `J${step.number}` : String(step.position).padStart(2, '0')}
              </span>
              {step.kind === 'jumpset' ? (
                <>
                  <span aria-hidden className="min-w-0 text-[15px] leading-[1.3]">
                    <span className="block font-bold">{step.first}</span>
                    <span className="flex items-start gap-1.5">
                      <ArrowLeftRightIcon className="mt-[3px] size-3.5 shrink-0 text-poster-red" />
                      <span className="min-w-0">{step.second}</span>
                    </span>
                  </span>
                  <span className="sr-only">
                    Jumpset {step.number}: {step.first} e {step.second}
                  </span>
                </>
              ) : (
                <span className="min-w-0 text-[15px] font-bold leading-[1.3]">{step.name}</span>
              )}
            </li>
          ))}
        </ul>
      </div>

      <Button variant="primary" size="lg" pill fullWidth onClick={onOpen} className="h-[60px] gap-2.5! font-poster text-[24px]! font-normal!">
        {resume ? 'Riprendi' : 'Allenati'}
        <PlayIcon className="size-5 shrink-0" />
      </Button>
    </section>
  )
}

function DayTile({
  day,
  index,
  status,
  next,
  past,
  onOpen,
}: {
  day: TrainingDay
  index: number
  status: DayStatus
  /** The session "Allenati" opens, and when it comes */
  next?: NextWhen
  /** A week gone by: a session not done asks to be written down */
  past: boolean
  onOpen: () => void
}) {
  const done = status === 'done'
  const letter = dayLetter(day, index)
  const isToday = next === 'today'
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${letter}: ${day.title}${isToday ? ', oggi' : ''}${done ? ', fatta' : status === 'partial' ? ', interrotta' : ''}`}
      className={`relative flex min-w-0 cursor-pointer flex-col gap-1 rounded-[18px] border-2 border-line px-2.5 pt-2.5 pb-3 text-left text-ink ${FOCUS} ${dayPastel(index)} ${
        next
          ? 'shadow-[3px_3px_0_var(--color-shadow)] transition-[translate,box-shadow] duration-120 ease-out active:translate-[3px] active:shadow-none motion-reduce:transition-none'
          : ''
      }`}
    >
      {done && <span aria-hidden className="poster-hatch pointer-events-none absolute inset-0 rounded-[16px]" />}
      <span className="relative flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <span className={`font-poster leading-none ${letter.length > 1 ? 'text-[20px]' : 'text-[28px]'}`}>{letter}</span>
        {isToday && (
          <span className="rounded-full bg-plum px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase leading-none text-cream">
            Oggi
          </span>
        )}
      </span>
      <span className="relative text-[12px] font-bold leading-[1.3]">
        {day.title}
        {day.optional && status === 'todo' && !past && (
          <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.04em] text-ink-muted">
            Facoltativa
          </span>
        )}
        {status === 'partial' && (
          <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-poster-red-ink">
            Interrotta
          </span>
        )}
        {past && status === 'todo' && (
          <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
            Da registrare?
          </span>
        )}
      </span>
      {/* Beside "Mar" the stamp hangs out a bit more, short of the next tile */}
      {done && <DoneStamp className={letter.length > 1 ? '-right-2.5 -top-4' : '-right-2 -top-3'} />}
    </button>
  )
}
