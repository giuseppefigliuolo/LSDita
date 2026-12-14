import {
  MAX_BLOCKS,
  PYRAMID_KINDS,
  PYRAMID_MODES,
  pyramidVerdict,
  rowBlocks,
  type Pyramid,
  type SendType,
} from '../../utils/gradePyramid'
import { ASCENT_LABELS } from '../../utils/climbGrades'
import { FONTS, loadFonts, palette, posterBox, posterText, roundRect, sunburst, type Palette } from '../ui/posterCanvas'

/** Instagram portrait (4:5), like the other posters */
export const PYRAMID_WIDTH = 1080
export const PYRAMID_HEIGHT = 1350

const M = 72

export const SEND_FILL: Record<SendType, keyof Palette> = { onsight: 'green', flash: 'mustard', redpoint: 'red' }

/** "FALESIA · CHIUSE" */
export function pyramidLabel(p: Pick<Pyramid, 'kind' | 'mode'>): string {
  const kind = PYRAMID_KINDS.find((k) => k.kind === p.kind)!.label
  const mode = PYRAMID_MODES.find((m) => m.mode === p.mode)!.short
  return `${kind} · ${mode}`
}

/** Words cut into lines of at most `max` px */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > max) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

function block(ctx: CanvasRenderingContext2D, c: Palette, x: number, y: number, size: number, type: SendType | null) {
  if (type) {
    posterBox(ctx, c, x, y, size, size, 14, c[SEND_FILL[type]], 5)
    return
  }
  ctx.save()
  ctx.setLineDash([12, 9])
  ctx.lineWidth = 4
  ctx.strokeStyle = c.plumMuted
  roundRect(ctx, x + 2, y + 2, size - 4, size - 4, 14)
  ctx.stroke()
  ctx.restore()
}

/**
 * The grade pyramid as a poster PNG (4:5): which climbs and how they count,
 * the goal, its steps with a square per send (coloured by how it went) and
 * an empty one per send to do, the legend and what's missing.
 */
export async function renderPyramid(p: Pyramid): Promise<Blob> {
  await loadFonts()
  const c = palette()
  const W = PYRAMID_WIDTH
  const H = PYRAMID_HEIGHT
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = c.cream
  ctx.fillRect(0, 0, W, H)
  sunburst(ctx, c, W / 2, 140)

  ctx.textAlign = 'center'
  ctx.font = `120px ${FONTS.poster}`
  posterText(ctx, c, 'Piramide', W / 2, 190, c.red)

  ctx.font = `bold 30px ${FONTS.mono}`
  const label = pyramidLabel(p).toUpperCase()
  const lw = ctx.measureText(label).width + 56
  posterBox(ctx, c, (W - lw) / 2, 250, lw, 60, 30, c.mustard, 5)
  ctx.fillStyle = c.plum
  ctx.fillText(label, W / 2, 291)

  const goal = `OBIETTIVO ${p.goal}`
  const gw = ctx.measureText(goal).width + 64
  ctx.fillStyle = c.plum
  roundRect(ctx, (W - gw) / 2, 336, gw, 60, 30)
  ctx.fill()
  ctx.fillStyle = c.cream
  ctx.fillText(goal, W / 2, 376)

  // The steps, goal on top
  const cardY = 436
  const size = 76
  const gap = 12
  const pitch = 104
  const cardH = 48 + p.rows.length * pitch + 24
  posterBox(ctx, c, M, cardY, W - 2 * M, cardH, 36, c.paper)
  const chipW = 128
  const chipX = M + 36
  const areaX = chipX + chipW + 24
  const areaW = W - M - 36 - areaX
  p.rows.forEach((row, i) => {
    const y = cardY + 48 + i * pitch
    posterBox(ctx, c, chipX, y + 2, chipW, size - 4, 26, i === 0 ? c.butter : c.cream, 4)
    ctx.textAlign = 'center'
    ctx.fillStyle = c.plum
    ctx.font = `bold 40px ${FONTS.mono}`
    ctx.fillText(row.grade, chipX + chipW / 2, y + size / 2 + 14)

    const { filled, empty, extra } = rowBlocks(row)
    const cells: (SendType | null | '+')[] = [...filled, ...Array<null>(empty).fill(null), ...(extra ? ['+' as const] : [])]
    const n = Math.min(MAX_BLOCKS, cells.length)
    const rowW = n * size + (n - 1) * gap
    let x = areaX + (areaW - rowW) / 2
    for (const cell of cells.slice(0, MAX_BLOCKS)) {
      if (cell === '+') {
        ctx.textAlign = 'center'
        ctx.fillStyle = c.plum
        ctx.font = `bold 34px ${FONTS.mono}`
        ctx.fillText(`+${extra}`, x + size / 2, y + size / 2 + 12)
      } else {
        block(ctx, c, x, y, size, cell)
      }
      x += size + gap
    }
  })

  // Legend
  const legend: { label: string; type: SendType | null }[] = [
    { label: ASCENT_LABELS.onsight, type: 'onsight' },
    { label: ASCENT_LABELS.flash, type: 'flash' },
    ...(p.mode === 'sends' ? [{ label: ASCENT_LABELS.redpoint, type: 'redpoint' as const }] : []),
    { label: 'Da chiudere', type: null },
  ]
  ctx.font = `800 30px ${FONTS.body}`
  const sq = 34
  const widths = legend.map((l) => sq + 14 + ctx.measureText(l.label).width)
  const legendGap = 40
  let lx = (W - (widths.reduce((a, b) => a + b, 0) + legendGap * (legend.length - 1))) / 2
  const ly = cardY + cardH + 44
  legend.forEach((l, i) => {
    block(ctx, c, lx, ly, sq, l.type)
    ctx.textAlign = 'left'
    ctx.fillStyle = c.plum
    ctx.fillText(l.label, lx + sq + 14, ly + sq - 6)
    lx += widths[i] + legendGap
  })

  // What's missing
  const boxY = ly + sq + 48
  const boxH = H - 100 - boxY
  posterBox(ctx, c, M, boxY, W - 2 * M, boxH, 32, p.ready ? c.sage : c.mint)
  ctx.textAlign = 'center'
  ctx.fillStyle = c.plum
  ctx.font = `800 38px ${FONTS.body}`
  const lines = wrap(ctx, pyramidVerdict(p), W - 2 * M - 80).slice(0, 3)
  const lineH = 50
  const top = boxY + boxH / 2 - ((lines.length - 1) * lineH) / 2 + 13
  lines.forEach((line, i) => ctx.fillText(line, W / 2, top + i * lineH))

  ctx.textAlign = 'center'
  ctx.fillStyle = c.plum
  ctx.font = `30px ${FONTS.display}`
  ctx.fillText('LSDita', W / 2, H - 42)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Immagine non creata'))), 'image/png'),
  )
}
