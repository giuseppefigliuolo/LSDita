import { COLOR, RADIUS } from '../../styles/tokens'
import { formatLoadKg } from '../../utils/benchmarks'
import { formatPercentBw, hangPercent, type HangRecord } from '../../utils/hangLoad'
import PosterCelebration, { ProgressionChip } from '../ui/PosterCelebration'

/**
 * "Allez! Nuovo record" at the end of a session: a hangboard grip hung
 * heavier than ever before. The same poster moment as a new MAX in the
 * logbook and a record in the gym.
 */
export default function HangRecordCelebration({ record, onClose }: { record: HangRecord; onClose: () => void }) {
  const { name, total, previous } = record
  const percent = hangPercent(record)
  const kg = formatLoadKg(total)

  return (
    <PosterCelebration
      ariaLabel="Nuovo record alla trave"
      testId="hang-record-celebration"
      announcement={`Allez! Nuovo record alla trave. ${name}: ${kg} chili in tutto${
        percent != null ? `, il ${Math.round(percent)}% del peso corporeo` : ''
      }. Prima ${formatLoadKg(previous)} chili.`}
      speech={`Allez! Nuovo record alla trave, ${kg} kg`}
      tone={{ bg: COLOR.mustard, text: COLOR.posterInk }}
      tileLabel="Trave"
      tileValue={`${kg}kg`}
      // At most 56px ("72kg"), smaller to fit the tile ("102,5kg", a short phone's smaller tile)
      fitTileValue={56}
      heading="NUOVO RECORD!"
      headingClass="text-[36px] narrow:text-[30px]"
      title={name}
      onClose={onClose}
    >
      {percent != null && (
        <span
          aria-hidden="true"
          data-testid="hang-record-percent"
          className="border-2 border-line bg-pastel-butter px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
          style={{ borderRadius: RADIUS.pill }}
        >
          {formatPercentBw(percent)}
        </span>
      )}
      <ProgressionChip from={`${formatLoadKg(previous)} kg`} to={`${kg} kg`} testId="hang-record-progression" />
    </PosterCelebration>
  )
}
