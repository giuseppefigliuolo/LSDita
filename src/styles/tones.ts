import { COLOR, tint } from './tokens'
import type { LoadTagKind } from '../utils/loadTag'
import type { AnxietyBand } from '../utils/fallLadder'

/**
 * Colour families for form fields and cards: soft fill (a poster pastel, 60%
 * over paper so it stays bright), readable label (≥4.5:1 on the fill) and strong ring.
 */
export type Tone = 'primary' | 'secondary' | 'accent' | 'violet' | 'green' | 'coral'

export const TONES: Record<Tone, { soft: string; label: string; ring: string }> = {
  primary:   { soft: tint(COLOR.pastelPeach, 60),    label: COLOR.posterRedInk, ring: COLOR.posterRed },
  secondary: { soft: tint(COLOR.pastelMint, 60),     label: COLOR.tealInk,      ring: COLOR.teal },
  accent:    { soft: tint(COLOR.pastelButter, 60),   label: COLOR.mustardInk,   ring: COLOR.mustard },
  violet:    { soft: tint(COLOR.pastelLavender, 60), label: COLOR.violet,       ring: COLOR.violet },
  green:     { soft: tint(COLOR.pastelSage, 60),     label: COLOR.greenInk,     ring: COLOR.green },
  coral:     { soft: tint(COLOR.pastelCoral, 20),    label: COLOR.posterRedInk, ring: COLOR.pastelCoral },
}

/**
 * Load tag colours. The fill is a light wash, so the tag stands off every
 * exercise pastel behind it; the label and the kilos carry the meaning:
 * taking weight off is cool (teal), adding ballast is warm (red), bodyweight
 * sits between (mustard), a missing CR is a warning, a free-text weight neutral.
 */
export const LOAD_TAG_TONES: Record<
  LoadTagKind,
  { fill: string; label: string; labelText: string; value: string }
> = {
  offload:    { fill: tint(COLOR.pastelMint, 35),     label: COLOR.tealInk,      labelText: COLOR.onAccent, value: COLOR.tealInk },
  ballast:    { fill: tint(COLOR.pastelPeach, 35),    label: COLOR.posterRedInk, labelText: COLOR.onAccent, value: COLOR.posterRedInk },
  bodyweight: { fill: tint(COLOR.pastelButter, 35),   label: COLOR.mustardInk,   labelText: COLOR.onAccent, value: COLOR.mustardInk },
  missing:    { fill: COLOR.surface,                    label: COLOR.danger,       labelText: COLOR.onAccent, value: COLOR.ink },
  free:       { fill: tint(COLOR.pastelLavender, 35), label: COLOR.violet,       labelText: COLOR.onAccent, value: COLOR.ink },
}

/** The falls' anxiety: calm in green, the middle in gold, a bad fall in red (the rules' three bands) */
export const ANXIETY_TONES: Record<AnxietyBand, { bg: string; text: string; border: string }> = {
  calm: { bg: TONES.green.soft, text: TONES.green.label, border: TONES.green.ring },
  mid: { bg: TONES.accent.soft, text: TONES.accent.label, border: TONES.accent.ring },
  bad: { bg: TONES.primary.soft, text: TONES.primary.label, border: TONES.primary.ring },
}
