import { COLOR, tint } from './tokens'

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
