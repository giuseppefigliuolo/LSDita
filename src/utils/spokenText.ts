/**
 * What the Italian voice actually says. Screen text is written for the eye
 * ("Allez!", "1,5 kg", "6b+", "20mm"); read as is, the voice spells "Allez"
 * letter by letter, says "kappa gi" and drops the "+". toSpoken rewrites a
 * text for the ear just before it is spoken; the screen never changes.
 */

const UNITS = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove']
const TEENS = ['dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove']
const TENS = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta']

/** 0-999 in Italian words: 21 → "ventuno", 38 → "trentotto", 120 → "centoventi". Larger numbers stay digits. */
export function numberToItalian(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999) return String(n)
  if (n < 10) return UNITS[n]
  if (n < 20) return TEENS[n - 10]
  if (n < 100) {
    const tens = TENS[Math.floor(n / 10)]
    const unit = n % 10
    if (unit === 0) return tens
    // venti + uno → ventuno, trenta + otto → trentotto
    const stem = unit === 1 || unit === 8 ? tens.slice(0, -1) : tens
    return stem + UNITS[unit]
  }
  const hundreds = Math.floor(n / 100)
  const rest = n % 100
  const head = hundreds === 1 ? 'cento' : `${UNITS[hundreds]}cento`
  if (rest === 0) return head
  // centottanta, not centoottanta
  return (rest >= 80 && rest < 90 ? head.slice(0, -1) : head) + numberToItalian(rest)
}

/** "un minuto", "due serie": the feminine/masculine "one" before a noun */
export function countWord(n: number, feminine = false): string {
  if (n === 1) return feminine ? 'una' : 'un'
  return numberToItalian(n)
}

const GRADE_DIGITS: Record<string, string> = { '3': 'tre', '4': 'quattro', '5': 'cinque', '6': 'sei', '7': 'sette', '8': 'otto', '9': 'nove' }

/** "6c+" → "sei c più", "7a" → "sette a" */
export function spokenGrade(grade: string): string {
  const m = /^([3-9])([abc])(\+?)$/i.exec(grade.trim())
  if (!m) return grade.replace('+', ' più')
  return `${GRADE_DIGITS[m[1]]} ${m[2].toLowerCase()}${m[3] ? ' più' : ''}`
}

/** "1,5" kg → "un chilo e mezzo", "26,5" → "26 chili e mezzo", "0,5" → "mezzo chilo" */
function spokenKg(int: number, decimal: string | undefined): string {
  const half = decimal === '5'
  if (decimal && !half) return `${int} virgola ${decimal} chili`
  if (int === 0) return half ? 'mezzo chilo' : 'zero chili'
  const base = int === 1 ? 'un chilo' : `${int} chili`
  return half ? `${base} e mezzo` : base
}

/** "+3 kg" → "più 3 chili", "−2" → "meno 2" */
function spokenSign(sign: string): string {
  if (sign === '+') return 'più '
  if (sign === '−' || sign === '-') return 'meno '
  return ''
}

/**
 * Rewrites a text for the Italian voice. Pure: same input, same output.
 * Only touches what the voice gets wrong; plain words and whole numbers stay.
 */
export function toSpoken(text: string): string {
  let s = text

  // "Allez" (French cheer) → "Alé", keeping case of the first letter and punctuation
  s = s.replace(/\ballez\b/gi, (w) => (w[0] === 'A' ? 'Alé' : 'alé'))

  // Climbing grades: "6b+", "7a" as whole words (not "5s", "20mm")
  s = s.replace(/(^|[\s(,])([3-9][abc]\+?)(?=$|[\s.,;:!?)])/gi, (_, pre: string, g: string) => pre + spokenGrade(g))

  // Ranges with a unit: "8-10 kg" → "8 o 10 kg" (before signs, or "-10" reads as minus)
  s = s.replace(/(\d+(?:,\d+)?)\s*[-–]\s*(\d+(?:,\d+)?)(?=\+?\s*(?:kg|mm|cm|s)\b)/gi, '$1 o $2')

  // Kilos, with optional sign and ",5": "+1,5 kg", "−2 kg", "8kg"
  s = s.replace(/([+−-]?)(\d+)(?:,(\d))?\s*kg\b/gi, (_, sign: string, int: string, dec: string | undefined) =>
    spokenSign(sign) + spokenKg(Number(int), dec),
  )

  // Other units right after a number
  s = s.replace(/(\d)\s*mm\b/gi, '$1 millimetri')
  s = s.replace(/(\d)\s*cm\b/gi, '$1 centimetri')
  s = s.replace(/(\d)\s*°/g, '$1 gradi')
  s = s.replace(/\b1\s*(?:s|″|")(?=$|[\s.,;:!?)·])/g, 'un secondo')
  s = s.replace(/(\d)\s*(?:s|″|")(?=$|[\s.,;:!?)·])/g, '$1 secondi')
  // "7/3" (repeaters on/off) → "7 su 3"
  s = s.replace(/(\d)\s*\/\s*(\d)/g, '$1 su $2')
  // "3×10" → "3 per 10"
  s = s.replace(/(\d)\s*[×x]\s*(\d)/g, '$1 per $2')
  s = s.replace(/×/g, ' per ')

  // Leftover decimals: "1,5" → "uno e mezzo", "2,3" → "2 virgola 3"
  s = s.replace(/\b(\d+),5\b/g, (_, int: string) => `${int === '1' ? 'uno' : int} e mezzo`)
  s = s.replace(/\b(\d+),(\d+)\b/g, '$1 virgola $2')
  // Signs left in front of a number
  s = s.replace(/(^|\s)\+(\d)/g, '$1più $2')
  s = s.replace(/(^|\s)−(\d)/g, '$1meno $2')
  s = s.replace(/%/g, ' per cento')

  // Abbreviations
  s = s.replace(/\bCR\b/g, 'ci erre')
  s = s.replace(/\bDB\b/g, 'manubrio')

  // "·" separators read as a pause
  s = s.replace(/\s*·\s*/g, ', ')

  return s.replace(/\s{2,}/g, ' ').trim()
}
