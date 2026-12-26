import Sunburst from '../ui/Sunburst'
import { COLOR } from '../../styles/tokens'
import { brandLogoUrl, usePtBrand } from './brand'

interface PtCoachHeaderProps {
  /** The week under way; absent, the pill just says "La tua scheda" */
  week?: { number: number; theme: string }
}

/**
 * Top of the gym's Home: the card's logo (the coach's, or the athlete's on a
 * personal card) in a round frame, "Il programma di" and the name, the week in a dark pill. The rays turn around the
 * logo.
 */
export default function PtCoachHeader({ week }: PtCoachHeaderProps) {
  const brand = usePtBrand()
  return (
    <header className="relative flex items-center gap-3.5 narrow:gap-3" data-testid="pt-wordmark">
      {/* The rays run up to the screen's top edge (the page pads 60px over
          the header): there they fade into plain cream, so the status bar
          above (the cream cover, or the one iOS paints) meets no cut line
          (e2e/ios-safe-area.spec.ts). Over the rays, under the header. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-[60px] -left-[220px] -z-[5] h-9 w-[520px] bg-linear-to-b from-page to-transparent"
      />

      <span className="relative shrink-0">
        {/* Centred on the logo, whatever its size and place in the row; the
            burst's own mask fades it out ~140px from the centre */}
        <Sunburst ray={COLOR.sun} base={COLOR.page} size={460} center={{ top: '50%', left: '50%' }} />
        <span className="block size-[76px] overflow-hidden rounded-full border-2 border-line bg-surface shadow-[3px_3px_0_var(--color-shadow)] narrow:size-16">
          {/* Fills the frame: the logo's own hand-drawn ring (and its offset
              shadow) stay outside, the frame's border takes their place. In the
              logo's 444-unit box the disc is centred 7 and 10 units up-left of
              the middle, and its ring comes in to 170 units from the centre:
              ×1.31, then moved back by those units. */}
          <img
            src={brandLogoUrl(brand)}
            alt={`Logo ${brand.name}`}
            className="size-full scale-[1.31] translate-x-[2.1%] translate-y-[3%] object-cover"
            draggable={false}
          />
        </span>
      </span>

      <div className="flex min-w-0 flex-col items-start gap-1">
        <h1 className="flex flex-col gap-1">
          <span className="font-mono text-[11px] font-bold uppercase leading-tight tracking-[0.12em] text-ink-muted">
            Il programma di
          </span>
          <span className="font-poster text-[23px] leading-[1.1] text-balance text-ink narrow:text-[20px]">
            {brand.name}
          </span>
        </h1>
        {/* One line: at 320px a point smaller ("Settimana 10 ✦ Oltre la
            scheda" fits). A longer theme goes under, whole, never "Settimana / 8" */}
        <p
          data-testid="week-number"
          className="inline-flex max-w-full flex-wrap items-center gap-x-1.5 rounded-full bg-plum px-2.5 py-[3px] text-[13px] font-bold whitespace-nowrap text-cream narrow:px-2 narrow:text-[12px]"
        >
          {week ? (
            <>
              <span>Settimana {week.number}</span>
              <span className="text-mustard" aria-hidden>
                ✦
              </span>
              <span>{week.theme}</span>
            </>
          ) : (
            'La tua scheda'
          )}
        </p>
      </div>
    </header>
  )
}
