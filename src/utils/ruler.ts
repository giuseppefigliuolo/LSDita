/**
 * Geometry of the seconds ruler (SecondsRuler): one tick per second, the
 * value is the tick under the centre line, scrollLeft 0 is `min`.
 */

/** Width of one tick, in px */
export const RULER_TICK_W = 10

export function clampValue(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/** scrollLeft that puts `value` under the centre line */
export function rulerOffset(value: number, min: number): number {
  return (value - min) * RULER_TICK_W
}

/** The value under the centre line at this scrollLeft */
export function rulerValueAt(scrollLeft: number, min: number, max: number): number {
  return clampValue(min + Math.round(scrollLeft / RULER_TICK_W), min, max)
}

/**
 * Where a −/+ tap takes the ruler. While an earlier tap is still scrolling,
 * the step starts from that tap's target, not from what the ruler shows
 * mid-way: five quick taps from 7 always land on 12.
 */
export function nudgeTarget(
  lockedTarget: number | null,
  value: number,
  delta: number,
  min: number,
  max: number,
): number {
  return clampValue((lockedTarget ?? value) + delta, min, max)
}

/** The scroll towards `target` is over: the ruler stands on it (to the pixel, give or take rounding) */
export function reachedTarget(scrollLeft: number, target: number, min: number): boolean {
  return Math.abs(scrollLeft - rulerOffset(target, min)) <= 1
}

/**
 * Longest a −/+ scroll may take before the ruler is put on its target
 * without animation, for browsers without `scrollend` (Safari) or a scroll
 * the browser cut short.
 */
export const RULER_SCROLL_FALLBACK_MS = 900
