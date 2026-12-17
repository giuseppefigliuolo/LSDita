/**
 * The Poster look drawn on a canvas, shared by the gym's week poster
 * (pt/weekReportImage), the climbing Bilancio (report/programReportImage) and
 * the grade pyramid (logbook/pyramidImage):
 * fonts, palette, outlined boxes, lettering and the sunburst.
 */

export const FONTS = {
  poster: '"Shrikhand", "Righteous", cursive',
  display: '"Righteous", "Nunito", sans-serif',
  body: '"Nunito", system-ui, sans-serif',
  mono: '"Space Mono", "SF Mono", monospace',
}

/**
 * The palette's colours as the canvas needs them: read from the CSS variables
 * (src/index.css). Always the day palette, in the night theme too: a probe
 * element with .poster-palette takes back the accents the night changes, so
 * a shared poster looks the same whoever made it.
 */
export function palette() {
  const probe = document.createElement('div')
  probe.className = 'poster-palette'
  probe.hidden = true
  document.body.appendChild(probe)
  const style = getComputedStyle(probe)
  const v = (name: string) => style.getPropertyValue(`--color-${name}`).trim() || 'black'
  const colours = {
    plum: v('plum'),
    plumMuted: v('plum-muted'),
    cream: v('cream'),
    paper: v('paper'),
    sand: v('sand'),
    sun: v('sun'),
    mustard: v('mustard'),
    red: v('poster-red'),
    green: v('green'),
    coral: v('pastel-coral'),
    mint: v('pastel-mint'),
    butter: v('pastel-butter'),
    sage: v('pastel-sage'),
    peach: v('pastel-peach'),
    lavender: v('pastel-lavender'),
  }
  probe.remove()
  return colours
}
export type Palette = ReturnType<typeof palette>

/** The web fonts, so the canvas doesn't fall back to the system ones */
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
