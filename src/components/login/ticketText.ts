/** "0017" before the email is known; then four digits of its own, from a simple hash */
export function ticketNumber(email: string): string {
  if (!email) return '0017'
  let h = 0
  for (const ch of email.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return String(h % 10000).padStart(4, '0')
}

/** "17 · 12 · 2026" */
export function stampDate(d: Date = new Date()): string {
  return `${d.getDate()} · ${d.getMonth() + 1} · ${d.getFullYear()}`
}
