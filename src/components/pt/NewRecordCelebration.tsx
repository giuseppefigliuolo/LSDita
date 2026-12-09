import { COLOR } from '../../styles/tokens'
import { formatKg } from '../../utils/benchmarks'
import { describeRecord, type SetRecord } from '../../utils/setLog'
import PosterCelebration, { ProgressionChip } from '../ui/PosterCelebration'

/** "44kg×14": with the unit, or the kilos read as a second count */
const setLabel = (s: { kg: number; reps: number }) => `${formatKg(s.kg)}kg×${s.reps}`

/**
 * "Nuovo record!": the poster moment of a logged set that beats the lift's
 * best estimated max, or the most kilos at those reps.
 */
/** "85kg×8" big; "102,5kg×10" smaller, so it stays inside the tile (smaller still on a short phone) */
function tileValueClass(value: string): string {
  if (value.length <= 6) return 'text-[48px] tiny:text-[42px]'
  if (value.length <= 8) return 'text-[40px] tiny:text-[30px]'
  return 'text-[30px] tiny:text-[24px]'
}

export default function NewRecordCelebration({
  record,
  liftName,
  onClose,
}: {
  record: SetRecord
  liftName: string
  onClose: () => void
}) {
  const { set, previous } = record
  const value = setLabel(set)
  const what = describeRecord(record)

  return (
    <PosterCelebration
      ariaLabel="Nuovo record"
      testId="new-record-celebration"
      announcement={`Nuovo record! ${liftName}: ${formatKg(set.kg)} chili per ${set.reps}, ${what}. Prima ${formatKg(previous.kg)} chili per ${previous.reps}.`}
      speech={`Nuovo record! ${liftName}, ${formatKg(set.kg)} kg per ${set.reps}`}
      tone={{ bg: COLOR.mustard, text: COLOR.paper }}
      tileLabel="Record"
      tileValue={value}
      tileValueClass={tileValueClass(value)}
      heading="NUOVO RECORD!"
      headingClass="text-[36px] narrow:text-[30px]"
      title={liftName}
      onClose={onClose}
    >
      <span className="rounded-full border-2 border-plum bg-pastel-butter px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
        {what}
      </span>
      <ProgressionChip from={setLabel(previous)} to={value} testId="new-record-progression" />
    </PosterCelebration>
  )
}
