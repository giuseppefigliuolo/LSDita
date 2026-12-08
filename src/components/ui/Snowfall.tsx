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
    const fall = between(9, 15)
    return {
      star,
      size: Math.round(star ? between(19, 27) : between(9, 14)),
      // One flake per column, nudged inside it: spread out, never in a grid
      left: ((i + between(0.15, 0.85)) / count) * 100,
      top: between(3, 94),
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
        <path key={`ink-${a}`} d={arm} transform={`rotate(${a})`} stroke={COLOR.plum} strokeWidth={3.6} />
      ))}
      {arms.map((a) => (
        <path key={`paper-${a}`} d={arm} transform={`rotate(${a})`} stroke={COLOR.paper} strokeWidth={1.5} />
      ))}
    </svg>
  )
}

/**
 * Poster snow: paper flakes outlined in plum, falling across the whole
 * screen and swaying. Fills its positioned parent at z-index -20, behind a
 * sunburst (-10): give the parent `isolate`. With reduced motion the flakes
 * stay still, scattered over the screen.
 */
export default function Snowfall({ count = 28, seed = 25 }: { count?: number; seed?: number }) {
  const reduceMotion = useReducedMotion()
  const flakes = useMemo(() => makeFlakes(count, seed), [count, seed])
  return (
    <div data-testid="snowfall" aria-hidden="true" className="pointer-events-none absolute inset-0 -z-20 overflow-hidden">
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
                className="block rounded-full border-[1.5px] border-plum bg-paper"
                style={{ width: f.size, height: f.size }}
              />
            )}
          </span>
        </span>
      ))}
    </div>
  )
}
