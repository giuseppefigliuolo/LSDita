const DAYS_IT: Record<string, string> = {
  monday: 'Lunedì',
  tuesday: 'Martedì',
  wednesday: 'Mercoledì',
  thursday: 'Giovedì',
  friday: 'Venerdì',
  saturday: 'Sabato',
  sunday: 'Domenica',
}

const MONTHS_IT = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre',
]

export function getDayNameIT(dayOfWeek: string): string {
  return DAYS_IT[dayOfWeek] ?? dayOfWeek
}

export function getMonthNameIT(monthIndex: number): string {
  return MONTHS_IT[monthIndex] ?? ''
}

export function formatDate(date: Date): string {
  return `${date.getDate()} ${MONTHS_IT[date.getMonth()]} ${date.getFullYear()}`
}

export function formatDateShort(date: Date): string {
  return `${date.getDate()} ${MONTHS_IT[date.getMonth()].slice(0, 3)}`
}

/** Parses "YYYY-MM-DD" as local midnight (new Date(iso) would be UTC) */
export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Whether a "YYYY-MM-DD" day falls in the local month of `now` (read as a local day, not UTC) */
export function isInMonthOf(iso: string, now: Date): boolean {
  const d = parseLocalDate(iso)
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
}

/** "1 dicembre" for "2026-12-01", read as a local day; empty for a broken date */
export function formatDayMonthLongIT(iso: string): string {
  const d = parseLocalDate(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getDate()} ${MONTHS_IT[d.getMonth()].toLowerCase()}`
}

/** "12 ott"; empty for a broken date (a saved entry with no date must not break a page) */
export function formatDayMonthIT(date: Date): string {
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getDate()} ${MONTHS_IT[date.getMonth()].slice(0, 3).toLowerCase()}`
}

/** "12 nov" for a day of `today`'s year, "12 nov 2025" before; empty for a broken date */
export function shortDateLabel(iso: string, today: Date = new Date()): string {
  const d = parseLocalDate(iso)
  if (Number.isNaN(d.getTime())) return ''
  const label = formatDayMonthIT(d)
  return d.getFullYear() === today.getFullYear() ? label : `${label} ${d.getFullYear()}`
}

/**
 * "YYYY-MM-DD" of the local calendar day. toISOString() would give the UTC
 * day, which in Italy is the previous one between local midnight and 1–2am,
 * and for a Date built at local midnight (calendar cells) always.
 */
export function toLocalISODate(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getTodayString(): string {
  return toLocalISODate()
}

/** Whole days elapsed since an ISO timestamp. */
export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
}

export function getDayOfWeekIndex(dayOfWeek: string): number {
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
  return days.indexOf(dayOfWeek)
}

export function formatSeconds(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  if (mins === 0) return `${secs}s`
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

/** Whole minutes the climber's way: "45′", "1h", "1h 05′", "31h 20′" */
export function formatHoursMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}′`
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}′`
}

/** A rest the climber's way, no zeros: "1′", "3′30″", "45″" */
export function formatRestPrimes(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m === 0) return `${s}″`
  return s === 0 ? `${m}′` : `${m}′${s}″`
}

/** Time in minutes and seconds the climber's way: "45″", "4′10″", "1h 05′" */
export function formatPrimes(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}′`
  if (m === 0) return `${s}″`
  return `${m}′${String(s).padStart(2, '0')}″`
}

/** Whole calendar days from a to b, immune to DST (23/25-hour days) */
export function calendarDaysBetween(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((utcB - utcA) / 86400000)
}

/**
 * Whether a "YYYY-MM-DD" day falls in the local calendar week of `now`,
 * Monday to Sunday (read as a local day, not UTC; false for a broken date)
 */
export function isInWeekOf(iso: string, now: Date): boolean {
  // getDay(): 0 is Sunday, so Sunday is 6 days after its Monday
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  const days = calendarDaysBetween(monday, parseLocalDate(iso))
  return days >= 0 && days < 7
}

export function getWeekNumber(startDate: string, maxWeeks: number = 4, now: Date = new Date()): number {
  const diffDays = calendarDaysBetween(parseLocalDate(startDate), now)
  return Math.min(Math.floor(diffDays / 7) + 1, maxWeeks)
}

const WEEKDAYS_IT = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato']

/** "martedì 1 dicembre 2026" */
export function formatWeekdayDateIT(date: Date): string {
  return `${WEEKDAYS_IT[date.getDay()]} ${date.getDate()} ${MONTHS_IT[date.getMonth()].toLowerCase()} ${date.getFullYear()}`
}

const WEEKDAYS_SHORT_IT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']

/** "gio 10 dic" */
export function formatShortWeekdayIT(iso: string): string {
  const d = parseLocalDate(iso)
  return `${WEEKDAYS_SHORT_IT[d.getDay()]} ${d.getDate()} ${MONTHS_IT[d.getMonth()].slice(0, 3).toLowerCase()}`
}

/** The local day `days` after (or before, negative) a YYYY-MM-DD */
export function shiftDays(iso: string, days: number): string {
  const d = parseLocalDate(iso)
  d.setDate(d.getDate() + days)
  return toLocalISODate(d)
}

/** "7–13 dic" / "28 dic – 3 gen": a week from `start`, to `end` (by default the 7th day) */
export function formatWeekRange(start: string, end: string = shiftDays(start, 6)): string {
  const a = parseLocalDate(start)
  const b = parseLocalDate(end)
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${formatDayMonthIT(b)}`
  return `${formatDayMonthIT(a)} – ${formatDayMonthIT(b)}`
}
