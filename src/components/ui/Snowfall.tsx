import { useMemo, type CSSProperties } from 'react'
import { useReducedMotion } from 'framer-motion'
import { COLOR } from '../../styles/tokens'

/** Deterministic pseudo-random sequence, so the snow is the same on every render */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

interface Flake {
  star: boolean
  size: number
  /** Across the screen, % from the left */
  left: number
  /** Where it rests when nothing moves, % from the top */
  top: number
  /** Seconds for one fall */
  fall: number
  /** Seconds already fallen at the start (a negative delay), so the sky isn't empty at first */
  head: number
  /** Side-to-side swing in px, and its period in seconds */
  sway: number
  swing: number
}

function makeFlakes(count: number, seed: number): Flake[] {
  const rand = seeded(seed)
  const between = (min: number, max: number) => min + rand() * (max - min)
  return Array.from({ length: count }, (_, i) => {
    const star = i % 3 === 0
    const fall = between(6, 10)
    return {
      star,
      size: Math.round(star ? between(19, 27) : between(9, 14)),
      // One flake per column, nudged inside it: spread out, never in a grid
      left: ((i + between(0.15, 0.85)) / count) * 100,
      top: between(3, 85),
      fall,
      head: between(0, fall),
      sway: Math.round(between(8, 22)),
      swing: between(2.6, 4.2),
    }
  })
}

/** Six ink-outlined arms with a little V near the tip, like a cut-paper flake */
function StarFlake({ size }: { size: number }) {
  const arms = [0, 60, 120, 180, 240, 300]
  const arm = 'M0 0V-9.5M0-5.5l-3-3M0-5.5l3-3'
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" className="block">
      {arms.map((a) => (
        <path key={`ink-${a}`} d={arm} transform={`rotate(${a})`} stroke={COLOR.line} strokeWidth={3.6} />
      ))}
      {arms.map((a) => (
        <path key={`paper-${a}`} d={arm} transform={`rotate(${a})`} stroke={COLOR.paper} strokeWidth={1.5} />
      ))}
    </svg>
  )
}

interface SnowfallProps {
  /** Top of the band, in px from the top of the positioned parent (negative reaches above it) */
  top: number
  /** Height of the band in px: each flake falls from just above it to just below it */
  height: number
  /** Widest the band gets, centred on the parent (the screen is the limit) */
  maxWidth?: number
  count?: number
  seed?: number
}

/**
 * Poster snow: paper flakes outlined in plum, falling and swaying inside a
 * band centred on its positioned parent, faded out at the band's edges. Sits
 * at z-index -20, behind a sunburst (-10) and everything in flow: give the
 * stacking ancestor `isolate`. With reduced motion the flakes stay still,
 * scattered over the band. Purely decorative: hidden from screen readers and
 * from taps.
 */
export default function Snowfall({ top, height, maxWidth = 560, count = 20, seed = 25 }: SnowfallProps) {
  const reduceMotion = useReducedMotion()
  const flakes = useMemo(() => makeFlakes(count, seed), [count, seed])
  // Fades in from above (when the band's top is on screen) and out well before its bottom edge
  const mask = 'linear-gradient(to bottom, transparent, black 40px, black calc(100% - 96px), transparent)'
  return (
    <div
      data-testid="snowfall"
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 -z-20 overflow-hidden"
      style={
        {
          top,
          height,
          width: `min(100vw, ${maxWidth}px)`,
          translate: '-50% 0',
          WebkitMaskImage: mask,
          maskImage: mask,
          '--snow-depth': `${height}px`,
        } as CSSProperties
      }
    >
      {flakes.map((f, i) => (
        <span
          key={i}
          data-flake=""
          className={`absolute ${reduceMotion ? '' : 'poster-snowfall'}`}
          style={
            {
              left: `${f.left}%`,
              top: reduceMotion ? `${f.top}%` : 0,
              marginLeft: -f.size / 2,
              '--snow-fall': `${f.fall}s`,
              '--snow-head': `-${f.head}s`,
            } as CSSProperties
          }
        >
          <span
            className={`block ${reduceMotion ? '' : 'poster-snow-sway'}`}
            style={{ '--snow-sway': `${f.sway}px`, '--snow-swing': `${f.swing}s` } as CSSProperties}
          >
            {f.star ? (
              <StarFlake size={f.size} />
            ) : (
              <span
                className="block rounded-full border-[1.5px] border-line bg-surface"
                style={{ width: f.size, height: f.size }}
              />
            )}
          </span>
        </span>
      ))}
    </div>
  )
}
