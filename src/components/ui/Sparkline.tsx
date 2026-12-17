import { COLOR } from '../../styles/tokens'

/** Small trend line, decorative: the values are in the text beside it */
export default function Sparkline({
  points,
  width = 84,
  height = 36,
}: {
  points: number[]
  width?: number
  height?: number
}) {
  const w = width
  const h = height
  const pad = 5
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const xy = points.map((p, i) => [
    pad + (i * (w - 2 * pad)) / (points.length - 1),
    h - pad - ((p - min) / span) * (h - 2 * pad),
  ])
  const [lx, ly] = xy[xy.length - 1]
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
      <line x1={pad} x2={w - pad} y1={h - pad} y2={h - pad} stroke={COLOR.sand} strokeWidth="1" />
      <polyline
        points={xy.map(([x, y]) => `${x},${y}`).join(' ')}
        fill="none"
        stroke={COLOR.line}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lx} cy={ly} r="4" fill={COLOR.posterRed} stroke={COLOR.surface} strokeWidth="2" />
    </svg>
  )
}
