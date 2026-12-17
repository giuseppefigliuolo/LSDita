import { COLOR, posterOutline, RADIUS } from '../styles/tokens'
import { formatDayMonthLongIT } from '../utils/dateUtils'
import { gradeTone } from '../utils/climbGrades'
import type { Anniversary } from '../utils/anniversary'
import PosterCelebration from './ui/PosterCelebration'

/**
 * "Un anno di LSDita": the poster moment on the day the first finished
 * session turns one (two, three…) years old. The tile and the headline read
 * as one line, "1 anno / di LSDita"; under them the year's sessions and the
 * hardest send in the logbook. In PT mode it is "1 anno / insieme!", without
 * the logbook (the app is the coach's there).
 */
export default function AnniversaryCelebration({
  anniversary,
  ptMode,
  onClose,
}: {
  anniversary: Anniversary
  ptMode: boolean
  onClose: () => void
}) {
  const { years, firstDate, sessions } = anniversary
  const max = ptMode ? null : anniversary.max
  const span = years === 1 ? 'Un anno' : `${years} anni`
  const sessionsLabel = `${sessions} ${sessions === 1 ? 'sessione' : 'sessioni'} nell'anno`
  const since = `Dal ${formatDayMonthLongIT(firstDate)} ${firstDate.slice(0, 4)}`

  return (
    <PosterCelebration
      ariaLabel="Anniversario"
      testId="anniversary-celebration"
      announcement={[
        `Allez! ${span} ${ptMode ? 'insieme' : 'di LSDita'}.`,
        `${since}.`,
        sessions > 0 && `${sessionsLabel}.`,
        max && `Massimo nel logbook: ${max}.`,
      ]
        .filter(Boolean)
        .join(' ')}
      speech={`Allez! ${span} insieme!`}
      tone={{ bg: COLOR.teal, text: COLOR.posterInk }}
      tileLabel={years === 1 ? 'Anno' : 'Anni'}
      tileValue={String(years)}
      tileValueClass="text-[80px] tiny:text-[64px]"
      heading={ptMode ? 'INSIEME!' : 'DI LSDITA'}
      title={since}
      onClose={onClose}
    >
      {sessions > 0 && (
        <span className="rounded-full border-2 border-line bg-pastel-butter px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
          {sessionsLabel}
        </span>
      )}
      {max && (
        <span
          className="fill-scope inline-flex items-center border-2 border-line px-2.5 py-0.5 font-mono text-[11px] font-bold tracking-wider"
          style={{ ...toneStyle(max), borderRadius: RADIUS.pill, textShadow: posterOutline(1, 1) }}
        >
          MAX {max}
        </span>
      )}
    </PosterCelebration>
  )
}

const toneStyle = (grade: string) => {
  const tone = gradeTone(grade)
  return { backgroundColor: tone.bg, color: tone.text }
}
