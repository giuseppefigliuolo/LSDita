import { motion } from 'framer-motion'
import type { TrainingDay } from '../../types'
import type { DayStatus } from '../../utils/dayStatus'
import { getDayDurationLabel } from '../../utils/programUtils'
import { getJumpsetPartner } from '../../utils/jumpset'
import Button from '../ui/Button'
import DoneStamp from '../ui/DoneStamp'
import { PT_NAME } from './brand'
import { dayPastel } from './dayPastel'

interface PtHomePlanProps {
  /** The week's sessions (A, B, C…), all "quando vuoi" */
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
  onOpenDay: (day: TrainingDay) => void
  /** e.g. "5–7'"; absent, no warm-up link */
  warmupSummary?: string
  onOpenWarmup: () => void
}

/**
 * Home of the gym app: the card that comes next, big, with its exercises
 * (a jumpset as "A ⇄ B") and the warm-up; then the week as one row of
 * cards, each with its own colour, stamped when done.
 */
export default function PtHomePlan({ days, closing, steps, statusOf, onOpenDay, warmupSummary, onOpenWarmup }: PtHomePlanProps) {
  const nextIndex = days.findIndex((d) => statusOf(d) !== 'done')
  const next = nextIndex >= 0 ? days[nextIndex] : null

  return (
    <>
      {next ? (
        <NextSession
          day={next}
          index={nextIndex}
          resume={statusOf(next) === 'partial'}
          onOpen={() => onOpenDay(next)}
          warmupSummary={warmupSummary}
          onOpenWarmup={onOpenWarmup}
        />
      ) : (
        <section
          data-testid="pt-next"
          className="poster-card relative mb-6 rounded-[26px] bg-pastel-butter px-5 pt-5 pb-6 text-plum"
        >
          {closing === 'card' ? (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em]">Ultima settimana</p>
              <h2 className="mt-1 font-poster text-[30px] leading-tight">Scheda finita!</h2>
              <p className="mt-1 text-[14px] font-semibold leading-snug text-plum-soft">
                Hai chiuso l&apos;ultima settimana. Chiedi a {PT_NAME} la prossima scheda: intanto puoi rifare
                le sessioni che vuoi.
              </p>
            </>
          ) : closing === 'steps' ? (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em]">Ultimo passo della scheda</p>
              <h2 className="mt-1 font-poster text-[30px] leading-tight">Progressione completata!</h2>
              <p className="mt-1 text-[14px] font-semibold leading-snug text-plum-soft">
                Hai fatto {steps ? `tutte e ${steps} le settimane` : 'tutte le settimane'} della scheda. Dalla
                prossima si ripete l&apos;ultima, finché {PT_NAME} non ti dà la scheda nuova.
              </p>
            </>
          ) : (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em]">Questa settimana</p>
              <h2 className="mt-1 font-poster text-[30px] leading-tight">Tutto fatto!</h2>
              <p className="mt-1 text-[14px] font-semibold leading-snug text-plum-soft">
                {days.length === 1 ? 'La scheda è fatta' : `Tutte e ${days.length} le schede sono fatte`}. Ci vediamo
                la settimana prossima.
              </p>
            </>
          )}
          <DoneStamp className="-right-2 -top-4" />
        </section>
      )}

      <section className="mb-6" data-testid="pt-week">
        <h2 className="mb-3 font-poster text-[22px] leading-tight text-plum">La settimana</h2>
        <div className="grid grid-cols-3 gap-3 narrow:gap-2">
          {days.map((day, i) => (
            <DayTile
              key={day.dayOfWeek}
              day={day}
              index={i}
              status={statusOf(day)}
              isNext={i === nextIndex}
              onOpen={() => onOpenDay(day)}
            />
          ))}
        </div>
      </section>
    </>
  )
}

function dayLetter(day: TrainingDay, index: number): string {
  return day.label ?? String.fromCharCode(65 + index)
}

/** The day's exercises in order, a jumpset's two on one line */
function exerciseLines(day: TrainingDay): string[] {
  const lines: string[] = []
  day.exercises.forEach((e, i) => {
    const partner = getJumpsetPartner(day.exercises, i)
    if (partner != null && partner < i) return
    lines.push(partner != null ? `${e.name} ⇄ ${day.exercises[partner].name}` : e.name)
  })
  return lines
}

function NextSession({
  day,
  index,
  resume,
  onOpen,
  warmupSummary,
  onOpenWarmup,
}: {
  day: TrainingDay
  index: number
  resume: boolean
  onOpen: () => void
  warmupSummary?: string
  onOpenWarmup: () => void
}) {
  const lines = exerciseLines(day)
  const jumpsets = day.exercises.length - lines.length
  const letter = dayLetter(day, index)

  return (
    <section
      data-testid="pt-next"
      aria-label={`${resume ? 'Da finire' : 'Oggi tocca a'} ${letter}: ${day.title}`}
      className={`poster-card relative mb-7 rounded-[26px] px-4 pt-4 pb-4 text-plum ${dayPastel(index)}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em]">
          {resume ? 'Da finire' : 'Oggi tocca a'}
        </p>
        <span className="shrink-0 whitespace-nowrap rounded-full border-[1.5px] border-plum bg-paper px-2 py-0.5 font-mono text-[11px]">
          {getDayDurationLabel(day)}
        </span>
      </div>

      <div className="mt-1 flex items-end gap-3">
        <span className="font-poster text-[92px] leading-[0.8] narrow:text-[76px]" aria-hidden>
          {letter}
        </span>
        <div className="min-w-0 pb-1">
          <h2 className="font-poster text-[23px] leading-[1.1] narrow:text-[20px]">{day.title}</h2>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-plum-soft">
            {day.exercises.length} esercizi
            {jumpsets > 0 && ` · ${jumpsets} jumpset`}
          </p>
        </div>
      </div>

      <ol className="mt-4 space-y-1.5 rounded-[18px] border-2 border-plum bg-paper px-3 py-2.5">
        {lines.map((line, i) => (
          <li key={line} className="flex gap-2.5 text-[14px] font-semibold leading-snug">
            <span className="w-5 shrink-0 pt-px font-mono text-[11px] text-plum-soft" aria-hidden>
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="min-w-0">{line}</span>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex items-stretch gap-2.5">
        {warmupSummary && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={onOpenWarmup}
            className="flex min-h-[48px] min-w-0 flex-1 cursor-pointer flex-col items-start justify-center rounded-[16px] border-2 border-plum bg-paper px-3 text-left shadow-[2px_2px_0_var(--color-plum)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
          >
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-plum-soft">Prima</span>
            <span className="text-[13px] font-extrabold leading-tight">Riscaldamento <span className="whitespace-nowrap">{warmupSummary}</span></span>
          </motion.button>
        )}
        <div className="min-w-0 flex-[1.3]">
          <Button variant="primary" size="lg" fullWidth onClick={onOpen}>
            {resume ? 'Riprendi' : 'Allenati'}
          </Button>
        </div>
      </div>
    </section>
  )
}

function DayTile({
  day,
  index,
  status,
  isNext,
  onOpen,
}: {
  day: TrainingDay
  index: number
  status: DayStatus
  isNext: boolean
  onOpen: () => void
}) {
  const done = status === 'done'
  const letter = dayLetter(day, index)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${letter}: ${day.title}${done ? ', fatta' : status === 'partial' ? ', interrotta' : ''}`}
      className={`relative flex min-h-[124px] min-w-0 flex-col justify-between rounded-[20px] p-3 text-left text-plum narrow:p-2.5 ${
        done ? 'poster-pressed border-2 border-plum' : 'poster-card poster-lift'
      } ${dayPastel(index)} ${isNext ? 'outline-3 outline-offset-3 outline-plum outline-dashed' : ''}`}
    >
      {done && <span aria-hidden className="poster-hatch pointer-events-none absolute inset-0 rounded-[18px]" />}
      <span className="relative font-poster text-[34px] leading-none">{letter}</span>
      <span className="relative mt-2 text-[12px] font-bold leading-snug text-plum-soft">
        {day.title}
        {status === 'partial' && (
          <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-poster-red-ink">
            Interrotta
          </span>
        )}
      </span>
      {done && <DoneStamp className="-right-2 -top-3" />}
    </button>
  )
}
