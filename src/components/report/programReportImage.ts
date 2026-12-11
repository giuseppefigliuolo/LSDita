import type { ProgramReport, ReportStep } from '../../utils/programReport'
import { isNewMax } from '../../utils/programReport'
import { formatDayMonthIT, parseLocalDate } from '../../utils/dateUtils'
import { formatKg, type Trend } from '../../utils/benchmarks'
import { FONTS, fit, loadFonts, palette, posterBox, posterText, roundRect, sunburst, type Palette } from '../pt/weekReportImage'

/** Instagram portrait (4:5), like the week poster */
export const PROGRAM_REPORT_WIDTH = 1080
export const PROGRAM_REPORT_HEIGHT = 1350

const M = 72

const TREND_FILL: Record<Trend, keyof Palette> = { better: 'sage', worse: 'peach', same: 'paper' }

/** "5 ott – 20 dic" */
export function formatPeriod(start: string, end: string): string {
  return `${formatDayMonthIT(parseLocalDate(start))} – ${formatDayMonthIT(parseLocalDate(end))}`
}

/** The tests with numbers, as rows like the lifts': "CR mano aperta 20 mm · 69,5 kg → 74 kg · +4,5 kg" */
export function testRows(report: Pick<ProgramReport, 'tests'>): ReportStep[] {
  return report.tests
    .filter((t) => t.diff != null && t.trend != null)
    .map((t) => {
      const unit = t.unit ? ` ${t.unit}` : ''
      return {
        name: t.label,
        from: `${t.from}${unit}`,
        to: `${t.to}${unit}`,
        change: t.diff === 0 ? '=' : `${t.diff! > 0 ? '+' : '−'}${formatKg(Math.abs(t.diff!))}${unit}`,
        trend: t.trend!,
      }
    })
}

/** The rows of the poster's card: the tests with numbers, then the lifts, then the hangboard */
export function posterRows(report: ProgramReport): ReportStep[] {
  return [...testRows(report), ...report.lifts, ...report.hangs]
}

/**
 * The program's "Bilancio" as a poster PNG (4:5): its name and weeks,
 * sessions, minutes hung and hardest send in three tiles, then every test,
 * lift and hangboard grip from where it started to its best.
 */
export async function renderProgramReport(report: ProgramReport): Promise<Blob> {
  await loadFonts()
  const c = palette()
  const W = PROGRAM_REPORT_WIDTH
  const H = PROGRAM_REPORT_HEIGHT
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
  posterText(ctx, c, 'Bilancio', W / 2, 190, c.red)

  ctx.font = `bold 30px ${FONTS.mono}`
  const name = fit(ctx, report.programName.toUpperCase(), W - 2 * M - 80)
  const nw = ctx.measureText(name).width + 56
  posterBox(ctx, c, (W - nw) / 2, 250, nw, 60, 30, c.mustard, 5)
  ctx.fillStyle = c.plum
  ctx.fillText(name, W / 2, 291)

  const dates = formatPeriod(report.start, report.end).toUpperCase()
  const dw = ctx.measureText(dates).width + 64
  ctx.fillStyle = c.plum
  roundRect(ctx, (W - dw) / 2, 336, dw, 60, 30)
  ctx.fill()
  ctx.fillStyle = c.cream
  ctx.fillText(dates, W / 2, 376)

  const tiles = [
    { value: String(report.sessions), label: 'SESSIONI', fill: c.coral },
    { value: `${report.hangMinutes}′`, label: 'APPESO', fill: c.mint },
    { value: report.climbs.max ?? '—', label: isNewMax(report) ? 'NUOVO MAX!' : 'GRADO MAX', fill: c.butter },
  ]
  const gap = 28
  const tw = (W - 2 * M - 2 * gap) / 3
  tiles.forEach((t, i) => {
    const x = M + i * (tw + gap)
    posterBox(ctx, c, x, 436, tw, 170, 34, t.fill)
    ctx.textAlign = 'center'
    ctx.font = `${t.value.length > 4 ? 60 : 76}px ${FONTS.poster}`
    ctx.fillStyle = c.plum
    ctx.fillText(t.value, x + tw / 2, 538)
    ctx.font = `bold 24px ${FONTS.mono}`
    ctx.fillText(t.label, x + tw / 2, 582)
  })

  const cardY = 650
  const cardH = H - cardY - 100
  posterBox(ctx, c, M, cardY, W - 2 * M, cardH, 36, c.paper)
  ctx.textAlign = 'left'
  ctx.fillStyle = c.plum
  ctx.font = `bold 26px ${FONTS.mono}`
  ctx.fillText("DALL'INIZIO AL MEGLIO", M + 36, cardY + 58)

  const rows = posterRows(report)
  const rowH = 66
  const firstRow = cardY + 118
  const maxRows = Math.floor((cardH - 110) / rowH)
  const shown = rows.length > maxRows ? rows.slice(0, maxRows - 1) : rows
  const right = W - M - 36

  if (rows.length === 0) {
    ctx.font = `700 32px ${FONTS.body}`
    ctx.fillStyle = c.plumMuted
    ctx.fillText('Nessun test o carico da confrontare', M + 36, firstRow)
  }
  shown.forEach((row, i) => {
    const y = firstRow + i * rowH
    if (i > 0) {
      ctx.strokeStyle = c.sand
      ctx.lineWidth = 3
      ctx.setLineDash([10, 10])
      ctx.beginPath()
      ctx.moveTo(M + 36, y - rowH / 2 - 4)
      ctx.lineTo(right, y - rowH / 2 - 4)
      ctx.stroke()
      ctx.setLineDash([])
    }
    // Change chip, right-aligned
    ctx.font = `bold 26px ${FONTS.mono}`
    const cw = Math.max(64, ctx.measureText(row.change).width + 32)
    const cx = right - cw
    ctx.fillStyle = c[TREND_FILL[row.trend]]
    roundRect(ctx, cx, y - 34, cw, 46, 23)
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = c.plum
    ctx.stroke()
    ctx.fillStyle = c.plum
    ctx.textAlign = 'center'
    ctx.fillText(row.change, cx + cw / 2, y - 2)

    // From → to
    ctx.textAlign = 'right'
    ctx.font = `bold 24px ${FONTS.mono}`
    const steps = `${row.from} → ${row.to}`
    ctx.fillText(steps, cx - 18, y)
    const sw = ctx.measureText(steps).width

    ctx.textAlign = 'left'
    ctx.font = `800 28px ${FONTS.body}`
    ctx.fillText(fit(ctx, row.name, cx - 18 - sw - 20 - (M + 36)), M + 36, y)
  })
  if (shown.length < rows.length) {
    ctx.font = `700 28px ${FONTS.body}`
    ctx.fillStyle = c.plumMuted
    ctx.fillText(`+ altri ${rows.length - shown.length}`, M + 36, firstRow + shown.length * rowH)
  }

  ctx.textAlign = 'center'
  ctx.fillStyle = c.plum
  ctx.font = `30px ${FONTS.display}`
  ctx.fillText('LSDita', W / 2, H - 42)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Immagine non creata'))), 'image/png'),
  )
}
