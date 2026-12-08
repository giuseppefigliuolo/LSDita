/**
 * A small surprise for whoever trains over Christmas: from 24 to 26 December
 * (the phone's local date) the end-of-session screen snows and the voice
 * coach wishes a merry Christmas. Nothing on the other days.
 */

/** Whether `now` falls between Christmas Eve and Santo Stefano, local time */
export function isChristmasTime(now: Date = new Date()): boolean {
  return now.getMonth() === 11 && now.getDate() >= 24 && now.getDate() <= 26
}

/**
 * Added to the closing line. "alé", not "allez": the Italian voice says it
 * as written, the way toSpoken rewrites "Allez" (utils/spokenText.ts).
 */
export const CHRISTMAS_GREETING = 'Buon Natale, alé!'
