import { COLOR } from '../../styles/tokens'
import { kgText } from '../../utils/plates'
import { describeRecord, type SetRecord } from '../../utils/setLog'
import PosterCelebration, { ProgressionChip } from '../ui/PosterCelebration'

/** "44kg×14": with the unit, or the kilos read as a second count */
const setLabel = (s: { kg: number; reps: number }) => `${kgText(s.kg)}kg×${s.reps}`

/**
 * "Nuovo record!": the poster moment of a logged set that beats the lift's
 * best estimated max, or the most kilos at those reps.
 */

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
      announcement={`Nuovo record! ${liftName}: ${kgText(set.kg)} chili per ${set.reps}, ${what}. Prima ${kgText(previous.kg)} chili per ${previous.reps}.`}
      speech={`Nuovo record! ${liftName}, ${kgText(set.kg)} kg per ${set.reps}`}
      tone={{ bg: COLOR.mustard, text: COLOR.posterInk }}
      tileLabel="Record"
      tileValue={value}
      // At most 48px ("85kg×8"), smaller to fit the tile ("102,5kg×10", a short phone's smaller tile)
      fitTileValue={48}
      heading="NUOVO RECORD!"
      headingClass="text-[36px] narrow:text-[30px]"
      title={liftName}
      onClose={onClose}
    >
      <span className="rounded-full border-2 border-line bg-pastel-butter px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
        {what}
      </span>
      <ProgressionChip from={setLabel(previous)} to={value} testId="new-record-progression" />
    </PosterCelebration>
  )
}
