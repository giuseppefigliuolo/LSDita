/** "adesso", "5 min fa", "alle 18:40", "il 12/12" */
export function syncedLabel(iso: string, now: Date = new Date()): string {
  const at = new Date(iso)
  const minutes = Math.floor((now.getTime() - at.getTime()) / 60_000)
  if (minutes < 1) return 'adesso'
  if (minutes < 60) return `${minutes} min fa`
  const time = at.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
  if (at.toDateString() === now.toDateString()) return `alle ${time}`
  return `il ${at.toLocaleDateString('it-IT', { day: 'numeric', month: 'numeric' })}`
}
