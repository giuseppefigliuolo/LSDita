/**
 * Shared design tokens — psychedelic Yosemite theme, Poster palette.
 *
 * Colours live in one place: the `@theme` block of src/index.css. In class
 * names use the Tailwind utilities (`bg-surface`, `border-line`, `text-brown`…);
 * where a colour has to be a string (inline styles, SVG attributes, props),
 * use COLOR, which points at the same CSS variables.
 */

const cssVar = <T extends string>(name: T) => `var(--color-${name})` as const

export const COLOR = {
  // Roles: what components use. Same as the brand colours in the light
  // theme, apart in the night theme (src/index.css)
  page: cssVar('page'),
  surface: cssVar('surface'),
  surfaceRaised: cssVar('surface-raised'),
  ink: cssVar('ink'),
  inkSoft: cssVar('ink-soft'),
  inkMuted: cssVar('ink-muted'),
  onFill: cssVar('on-fill'),
  onPlum: cssVar('on-plum'),
  onAccent: cssVar('on-accent'),
  /** Light lettering drawn with posterOutline(): never flips dark, the outline carries it */
  posterInk: cssVar('poster-ink'),
  line: cssVar('line'),
  shadow: cssVar('shadow'),
  shadowAccent: cssVar('shadow-accent'),
  gloss: cssVar('gloss'),
  glassLine: cssVar('glass-line'),
  fillBorder: cssVar('fill-border'),
  // Brand colours: plum fills, and the canvas posters
  plum: cssVar('plum'),
  plumSoft: cssVar('plum-soft'),
  plumMuted: cssVar('plum-muted'),
  cream: cssVar('cream'),
  paper: cssVar('paper'),
  brown: cssVar('brown'),
  sand: cssVar('sand'),
  sun: cssVar('sun'),
  mustard: cssVar('mustard'),
  posterRed: cssVar('poster-red'),
  pastelPeach: cssVar('pastel-peach'),
  pastelMint: cssVar('pastel-mint'),
  pastelSage: cssVar('pastel-sage'),
  pastelButter: cssVar('pastel-butter'),
  pastelLavender: cssVar('pastel-lavender'),
  pastelCoral: cssVar('pastel-coral'),
  rayPeach: cssVar('ray-peach'),
  rayMint: cssVar('ray-mint'),
  raySage: cssVar('ray-sage'),
  rayButter: cssVar('ray-butter'),
  rayLavender: cssVar('ray-lavender'),
  teal: cssVar('teal'),
  violet: cssVar('violet'),
  green: cssVar('green'),
  danger: cssVar('danger'),
  posterRedInk: cssVar('poster-red-ink'),
  mustardInk: cssVar('mustard-ink'),
  tealInk: cssVar('teal-ink'),
  greenInk: cssVar('green-ink'),
} as const

export type ColorToken = keyof typeof COLOR

/** A light wash of a token over paper, for soft fills (chips, form fields, notes) */
export const tint = (color: string, percent = 15) =>
  `color-mix(in srgb, ${color} calc(${percent}% * var(--tint-scale, 1)), ${COLOR.surface})`

/**
 * Poster lettering, like the LSDITA logo: a hard plum outline plus an offset
 * drop. Keeps gold or paper text readable on any fill, since the glyph is read
 * against its own outline (paper or mustard on plum ≥7.8:1).
 */
export const posterOutline = (width = 1, drop = 2, color: string = COLOR.shadow) => {
  const ring = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]
  return [
    ...ring.map(([x, y]) => `${x * width}px ${y * width}px 0 ${color}`),
    `${drop}px ${drop}px 0 ${color}`,
  ].join(', ')
}

/** A token made see-through (what `${hex}55` used to do) */
export const alpha = (color: string, percent: number) =>
  `color-mix(in srgb, ${color} ${percent}%, transparent)`

// ── Organic border-radius presets ──
// Each has a slightly different radius per corner for a hand-drawn wavy feel
export const RADIUS = {
  /** Cards, modals, large containers */
  card: '1.75rem 1.25rem 1.75rem 1.25rem / 1.25rem 1.75rem 1.25rem 1.75rem',
  /** Stat cards, illustration frames */
  blob: '2rem 1.4rem 2rem 1.4rem / 1.4rem 2rem 1.4rem 2rem',
  /** Large buttons (primary CTA) */
  btnLg: '2.5rem 1.75rem 2.5rem 1.75rem / 1.75rem 2.5rem 1.75rem 2.5rem',
  /** Medium buttons, nav elements */
  btnMd: '2rem 1.5rem 2rem 1.5rem / 1.5rem 2rem 1.5rem 2rem',
  /** Small buttons, back button */
  btnSm: '1.5rem 1rem 1.5rem 1rem / 1rem 1.5rem 1rem 1.5rem',
  /** Control buttons (timer pause/play) */
  controlLg: '2.8rem 2rem 2.8rem 2rem / 2rem 2.8rem 2rem 2.8rem',
  /** Control buttons (timer skip/cancel) */
  controlSm: '1.8rem 1.3rem 1.8rem 1.3rem / 1.3rem 1.8rem 1.3rem 1.8rem',
  /** Dashboard stat cards — extra blobby */
  stat: '2.2rem 1.6rem 2rem 1.4rem / 1.5rem 2.2rem 1.6rem 2rem',
  /** Pill-shaped badges */
  pill: '999px 700px 999px 700px / 700px 999px 700px 999px',
  /** Bottom sheet top corners */
  sheetTop: '1.75rem 1.25rem 0 0 / 1.25rem 1.75rem 0 0',
  /** Nav bar */
  nav: '2rem 1.5rem 2rem 1.5rem / 1.5rem 2rem 1.5rem 2rem',
  /** Nav indicator */
  navIndicator: '1.5rem 1rem 1.5rem 1rem / 1rem 1.5rem 1rem 1.5rem',
  /** Back button */
  backBtn: '1rem 0.75rem 1rem 0.75rem / 0.75rem 1rem 0.75rem 1rem',
} as const

/** The inset highlight along a card's top edge: white by day, a faint cream at night */
export const gloss = (percent: number) => `color-mix(in srgb, ${COLOR.gloss} ${percent}%, transparent)`

// ── Box-shadow presets ──
// All use the shadow colour for the offset + an inset highlight
export const SHADOW = {
  /** Large — cards, modals, nav */
  lg: `5px 5px 0px ${COLOR.shadow}, inset 0 2px 0 ${gloss(55)}`,
  /** Medium — buttons, stat cards */
  md: `4px 4px 0px ${COLOR.shadow}, inset 0 2px 0 ${gloss(50)}`,
  /** Small — badges, small elements */
  sm: `3px 3px 0px ${COLOR.shadow}, inset 0 1px 0 ${gloss(40)}`,
  /** Extra small — back button, drag handles */
  xs: `2px 2px 0px ${COLOR.shadow}, inset 0 1px 0 ${gloss(50)}`,
  /** Tiny — drag handle bar */
  xxs: `1px 1px 0px ${COLOR.shadow}`,
  /** Pressed state (no offset) */
  pressed: `0px 0px 0px ${COLOR.shadow}, inset 0 1px 0 ${gloss(20)}`,
} as const
