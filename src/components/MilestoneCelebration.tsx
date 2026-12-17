import { COLOR } from '../styles/tokens'
import PosterCelebration from './ui/PosterCelebration'

/**
 * "Allez!": the poster moment of the 50th, 100th and 200th finished session,
 * over the end-of-session screen. The voice reads "Allez" as "alé"
 * (utils/spokenText).
 */
export default function MilestoneCelebration({ count, onClose }: { count: number; onClose: () => void }) {
  return (
    <PosterCelebration
      ariaLabel="Traguardo"
      testId="milestone-celebration"
      announcement={`Allez! ${count} allenamenti completati.`}
      speech={`Allez! ${count} allenamenti!`}
      tone={{ bg: COLOR.posterRed, text: COLOR.posterInk }}
      tileLabel="Sessioni"
      tileValue={String(count)}
      tileValueClass="text-[72px] tiny:text-[60px]"
      heading="TRAGUARDO!"
      title={`${count} allenamenti completati`}
      onClose={onClose}
    >
      <span className="rounded-full border-2 border-line bg-pastel-butter px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
        {count === 50 ? 'Mezzo centinaio' : count === 100 ? 'Tripla cifra' : 'Doppio centinaio'}
      </span>
    </PosterCelebration>
  )
}
