import type { Exercise, SetLogEntry } from '../../types'
import type { Stall } from '../../utils/setLog'
import type { StartKgPlan, WarmupPlan } from '../../utils/liftPlan'
import { DEFAULT_KG_STEP, formatSets, readyToGoUp, warmupKgText } from '../../utils/setLog'
import { weightQualifier } from '../../utils/nextUp'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import { useSetLogStore } from '../../store/useSetLogStore'
import WeightControl from './WeightControl'
import Switch from '../ui/Switch'
import InfoCard from './InfoCard'

export interface StartKgRow extends StartKgPlan {
  onChange: (kg: number) => void
}

export interface WarmupRow extends WarmupPlan {
  onToggle: () => void
}

/** What the preview of a lift with a set log shows about its kilos */
export interface PreviewLift {
  /** Last logged session of this lift */
  lastTime?: SetLogEntry
  /** The lift is stuck at the same kilos (detectStall): a way to get going again */
  stall: Stall | null
  /**
   * "Con che peso parti?": the lifts starting now with no kilos to start
   * from (none on the card, never done), each with the first set's kilos
   */
  startKg: StartKgRow[]
  /**
   * The warm-up sets before the first set of this lift (and of its jumpset
   * partner), each with a switch that keeps it on or off for the lift
   */
  warmups: WarmupRow[]
}

/**
 * The preview's cards about a lift's kilos: last time, a stall, the first
 * set's kilos to pick and the warm-up. `onTouch`: any of them is used.
 */
export default function PreviewLiftCards({
  exercise,
  lift,
  onTouch,
}: {
  exercise: Exercise
  lift: PreviewLift
  onTouch: () => void
}) {
  const { lastTime, stall, startKg, warmups } = lift
  // Double progression: every set at the top of the range last time → one step more (a hint, the kilos don't move)
  const pickedStep = useSetLogStore((st) => (exercise.track ? st.kgSteps?.[exercise.track] : undefined))
  const goUp = lastTime ? readyToGoUp(exercise, lastTime.sets, pickedStep ?? exercise.kgStep ?? DEFAULT_KG_STEP) : null
  return (
    <>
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
          <b>{warmupKgText(exercise, stall.lighter)}</b> e a risalire, oppure fai una serie in più a questi chili.
        </InfoCard>
      )}
      {startKg.length > 0 && (
        <StartKgCard
          rows={startKg}
          onChange={(row, kg) => {
            onTouch()
            row.onChange(kg)
          }}
        />
      )}
      {warmups.length > 0 && (
        <WarmupCard
          rows={warmups}
          onToggle={(row) => {
            onTouch()
            row.onToggle()
          }}
        />
      )}
    </>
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
        Prima volta{pair ? '' : ' e niente chili sulla scheda'}: scegli quelli della prima serie
        {rows.some((row) => row.warmsUp) && ', il riscaldamento parte da lì'}.
      </p>
      <ul className={pair ? 'mt-3 space-y-4' : 'mt-3'}>
        {rows.map((row) => (
          <li key={row.track} className="pb-1">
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
          <li key={row.track} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              {pair && <p className="text-[13px] font-extrabold leading-tight">{row.exercise.name}</p>}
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
              label={pair ? `Riscaldamento di ${row.exercise.name}` : 'Riscaldamento'}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
