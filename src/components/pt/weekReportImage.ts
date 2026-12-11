import type { WeekReport, WeekChange } from '../../utils/weekReport'
import { formatKgChange, formatWeekRange } from '../../utils/weekReport'
import { formatKg } from '../../utils/benchmarks'
import { kgText } from '../../utils/plates'
import { PT_NAME } from './brand'

/** Instagram portrait (4:5): what a phone shows whole in a chat or a story */
export const REPORT_WIDTH = 1080
export const REPORT_HEIGHT = 1350

const M = 72
export const FONTS = {
  poster: '"Shrikhand", "Righteous", cursive',
  display: '"Righteous", "Nunito", sans-serif',
  body: '"Nunito", system-ui, sans-serif',
  mono: '"Space Mono", "SF Mono", monospace',
}

/** The palette's colours as the canvas needs them: read from the CSS variables (src/index.css) */
export function palette() {
  const style = getComputedStyle(document.documentElement)
  const v = (name: string) => style.getPropertyValue(`--color-${name}`).trim() || 'black'
  return {
    plum: v('plum'),
    plumMuted: v('plum-muted'),
    cream: v('cream'),
    paper: v('paper'),
    sand: v('sand'),
    sun: v('sun'),
    mustard: v('mustard'),
    red: v('poster-red'),
    coral: v('pastel-coral'),
    mint: v('pastel-mint'),
    butter: v('pastel-butter'),
    sage: v('pastel-sage'),
    peach: v('pastel-peach'),
    lavender: v('pastel-lavender'),
  }
}
export type Palette = ReturnType<typeof palette>

/** The web fonts, so the canvas doesn't fall back to the system ones */
/** The coach's logo (public/icons, precached for the gym offline), or null if it can't load */
async function loadLogo(): Promise<HTMLImageElement | null> {
  try {
    const img = new Image(444, 444)
    img.src = `${import.meta.env.BASE_URL}icons/gc-logo.svg`
    await img.decode()
    return img
  } catch {
    return null
  }
}

export async function loadFonts() {
  if (!document.fonts?.load) return
  await Promise.all(
    ['110px Shrikhand', '40px Righteous', '800 34px Nunito', 'bold 30px "Space Mono"'].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  )
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** A filled shape with the poster's hard plum outline and offset shadow */
export function posterBox(ctx: CanvasRenderingContext2D, c: Palette, x: number, y: number, w: number, h: number, r: number, fill: string, drop = 8) {
  ctx.fillStyle = c.plum
  roundRect(ctx, x + drop, y + drop, w, h, r)
  ctx.fill()
  ctx.fillStyle = fill
  roundRect(ctx, x, y, w, h, r)
  ctx.fill()
  ctx.lineWidth = 5
  ctx.strokeStyle = c.plum
  ctx.stroke()
}

/** Text cut with "…" to fit `max` px */
export function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

/** Poster lettering: plum drop, plum outline, coloured fill */
export function posterText(ctx: CanvasRenderingContext2D, c: Palette, text: string, x: number, y: number, fill: string, drop = 8) {
  ctx.lineJoin = 'round'
  ctx.fillStyle = c.plum
  ctx.fillText(text, x + drop, y + drop)
  ctx.lineWidth = 7
  ctx.strokeStyle = c.plum
  ctx.strokeText(text, x, y)
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
}

export function sunburst(ctx: CanvasRenderingContext2D, c: Palette, cx: number, cy: number) {
  const rays = 24
  ctx.save()
  ctx.fillStyle = c.sun
  for (let i = 0; i < rays; i += 2) {
    const a = (i / rays) * Math.PI * 2
    const b = ((i + 1) / rays) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, 1600, a, b)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

const CHANGE_FILL: Record<WeekChange['tone'], keyof Palette> = {
  up: 'sage',
  down: 'peach',
  same: 'paper',
  new: 'lavender',
}

/**
 * The week as a poster PNG for the coach: the PT's logo and name, the week, sessions,
 * bodyweight change and records in three tiles, then each lift's best set
 * and its change from last week.
 */
export async function renderWeekReport(report: WeekReport): Promise<Blob> {
  await loadFonts()
  const c = palette()
  const canvas = document.createElement('canvas')
  canvas.width = REPORT_WIDTH
  canvas.height = REPORT_HEIGHT
  const ctx = canvas.getContext('2d')!
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = c.cream
  ctx.fillRect(0, 0, REPORT_WIDTH, REPORT_HEIGHT)
  const logo = await loadLogo()
  // The rays turn around the logo, as on the Home
  sunburst(ctx, c, REPORT_WIDTH / 2, logo ? 150 : 230)

  ctx.textAlign = 'center'
  if (logo) {
    // The coach's logo, then his name in a pill (as on the Home)
    ctx.drawImage(logo, (REPORT_WIDTH - 240) / 2, 30, 240, 240)
  } else {
    // No logo (it didn't load): the name as a wordmark, as before
    const [first, ...rest] = PT_NAME.split(' ')
    ctx.font = `104px ${FONTS.poster}`
    posterText(ctx, c, first, REPORT_WIDTH / 2, 160, c.red)
    posterText(ctx, c, rest.join(' '), REPORT_WIDTH / 2, 270, c.red)
  }

  // The name (with the logo) or "Personal trainer" pill, and the week
  ctx.font = `bold 28px ${FONTS.mono}`
  const pill = logo ? PT_NAME.toUpperCase() : 'PERSONAL TRAINER'
  const pw = ctx.measureText(pill).width + 56
  posterBox(ctx, c, (REPORT_WIDTH - pw) / 2, 300, pw, 56, 28, c.mustard, 5)
  ctx.fillStyle = c.plum
  ctx.fillText(pill, REPORT_WIDTH / 2, 338)

  ctx.font = `bold 32px ${FONTS.mono}`
  const week = `SETTIMANA ${report.weekNumber} · ${formatWeekRange(report.start, report.end).toUpperCase()}`
  const ww = ctx.measureText(week).width + 64
  ctx.fillStyle = c.plum
  roundRect(ctx, (REPORT_WIDTH - ww) / 2, 384, ww, 64, 32)
  ctx.fill()
  ctx.fillStyle = c.cream
  ctx.fillText(week, REPORT_WIDTH / 2, 427)

  // Three tiles
  const tiles: { value: string; label: string; fill: string }[] = [
    { value: `${report.sessionsDone}/${report.sessionsPlanned}`, label: 'SESSIONI', fill: c.coral },
    {
      // The change when there is an earlier weight, else the weight itself
      value: !report.bodyweight
        ? '—'
        : report.bodyweight.changeKg != null
          ? formatKgChange(report.bodyweight.changeKg).replace(' kg', '')
          : formatKg(report.bodyweight.kg),
      label: report.bodyweight ? 'PESO KG' : 'PESO',
      fill: c.mint,
    },
    { value: String(report.records.length), label: 'RECORD', fill: c.butter },
  ]
  const gap = 28
  const tw = (REPORT_WIDTH - 2 * M - 2 * gap) / 3
  tiles.forEach((t, i) => {
    const x = M + i * (tw + gap)
    posterBox(ctx, c, x, 490, tw, 170, 34, t.fill)
    ctx.textAlign = 'center'
    ctx.font = `${t.value.length > 5 ? 56 : 72}px ${FONTS.poster}`
    ctx.fillStyle = c.plum
    ctx.fillText(t.value, x + tw / 2, 590)
    ctx.font = `bold 24px ${FONTS.mono}`
    ctx.fillText(t.label, x + tw / 2, 634)
  })

  // Lifts
  const cardY = 704
  const cardH = REPORT_HEIGHT - cardY - 110
  posterBox(ctx, c, M, cardY, REPORT_WIDTH - 2 * M, cardH, 36, c.paper)
  ctx.textAlign = 'left'
  ctx.fillStyle = c.plum
  ctx.font = `bold 26px ${FONTS.mono}`
  ctx.fillText('MIGLIOR SERIE · VS SETTIMANA SCORSA', M + 36, cardY + 58)

  const rowH = 70
  const firstRow = cardY + 120
  const maxRows = Math.floor((cardH - 120) / rowH)
  const lifts = report.lifts.length > maxRows ? report.lifts.slice(0, maxRows - 1) : report.lifts
  const withRecord = new Set(report.records.map((r) => r.track))
  const right = REPORT_WIDTH - M - 36

  if (report.lifts.length === 0) {
    ctx.font = `700 32px ${FONTS.body}`
    ctx.fillStyle = c.plumMuted
    ctx.fillText('Nessuna serie segnata questa settimana', M + 36, firstRow)
  }
  lifts.forEach((lift, i) => {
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
    const chip = lift.change.label
    const cw = Math.max(64, ctx.measureText(chip).width + 32)
    const cx = right - cw
    ctx.fillStyle = c[CHANGE_FILL[lift.change.tone]]
    roundRect(ctx, cx, y - 34, cw, 46, 23)
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = c.plum
    ctx.stroke()
    ctx.fillStyle = c.plum
    ctx.textAlign = 'center'
    ctx.fillText(chip, cx + cw / 2, y - 2)

    // Best set
    ctx.textAlign = 'right'
    ctx.font = `bold 30px ${FONTS.mono}`
    const best = `${kgText(lift.best.kg)}kg×${lift.best.reps}`
    ctx.fillText(best, cx - 20, y)
    const bw = ctx.measureText(best).width

    // Name (with a cup when it set a record)
    ctx.textAlign = 'left'
    ctx.font = `800 32px ${FONTS.body}`
    const name = `${withRecord.has(lift.track) ? '🏆 ' : ''}${lift.name}`
    ctx.fillText(fit(ctx, name, cx - 20 - bw - 24 - (M + 36)), M + 36, y)
  })
  if (lifts.length < report.lifts.length) {
    ctx.font = `700 28px ${FONTS.body}`
    ctx.fillStyle = c.plumMuted
    ctx.fillText(`+ altri ${report.lifts.length - lifts.length} esercizi`, M + 36, firstRow + lifts.length * rowH)
  }

  // Signature
  ctx.textAlign = 'center'
  ctx.fillStyle = c.plum
  ctx.font = `30px ${FONTS.display}`
  const bw = report.bodyweight
  const foot = bw ? `${PT_NAME} PT · peso ${formatKg(bw.kg)} kg` : `${PT_NAME} PT`
  ctx.fillText(foot, REPORT_WIDTH / 2, REPORT_HEIGHT - 48)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Immagine non creata'))), 'image/png'),
  )
}
