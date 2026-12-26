/** The admin page's words: what each account has and does, out of BetaUser */
import type { BetaUser } from './admin'
import { syncedLabel } from './syncedLabel'
import { shortDateLabel } from '../utils/dateUtils'
import { programOptions } from '../utils/getProgram'
import { canSwitchMode, programAccess } from '../utils/programAccess'

export function isBanned(u: Pick<BetaUser, 'banned_until'>, now: Date = new Date()): boolean {
  return u.banned_until != null && new Date(u.banned_until).getTime() > now.getTime()
}

function programLabel(id: string): string {
  return programOptions.find((o) => o.id === id)?.label ?? id
}

/** The list's chip: "Tutte le schede", "PT · Scheda Ottobre", "Margherita · 4 settimane", "3 schede" */
export function programsChip(programs: readonly string[]): string {
  const access = programAccess(programs)
  if (access.allowed == null) return 'Tutte le schede'
  if (access.allowed.length === 1) {
    const label = programLabel(access.allowed[0])
    return access.pt ? `PT · ${label}` : label
  }
  return `${access.allowed.length} schede`
}

/** What the ticks mean for the friend's app */
export function modeSummary(programs: readonly string[]): string {
  const access = programAccess(programs)
  if (access.allowed == null) return 'Nessuna spunta: vede tutte le schede tranne quelle personali, come senza account.'
  if (canSwitchMode(access)) return 'Può passare dall’arrampicata alla modalità PT, solo con queste schede.'
  if (access.pt) return 'Si apre in modalità PT, senza interruttore per tornare all’arrampicata.'
  return 'Solo arrampicata: niente modalità PT.'
}

/** One line under the email: "salvato 2 min fa · 14 sessioni · ultima 15 dic" */
export function activityLine(u: BetaUser, now: Date = new Date()): string {
  if (isBanned(u, now)) return 'Fuori dalla beta'
  if (!u.last_sign_in_at) return 'Invitato, mai entrato'
  const parts = [u.synced_at ? `salvato ${syncedLabel(u.synced_at, now)}` : 'niente nel cloud']
  if (u.synced_at) parts.push(u.sessions === 1 ? '1 sessione' : `${u.sessions} sessioni`)
  if (u.last_session) parts.push(`ultima ${shortDateLabel(u.last_session, now)}`)
  return parts.join(' · ')
}

function lastSeen(u: BetaUser): number {
  return Math.max(u.synced_at ? Date.parse(u.synced_at) : 0, u.last_sign_in_at ? Date.parse(u.last_sign_in_at) : 0)
}

/** The admin first, then the most recently active; out of the beta last */
export function sortUsers(users: readonly BetaUser[], meId: string | null, now: Date = new Date()): BetaUser[] {
  const rank = (u: BetaUser) => (u.id === meId ? 0 : isBanned(u, now) ? 2 : 1)
  return [...users].sort((a, b) => rank(a) - rank(b) || lastSeen(b) - lastSeen(a) || a.email.localeCompare(b.email))
}

/** What to send a friend just invited */
export function inviteMessage(email: string, appUrl: string): string {
  return (
    `Ciao! Ti ho aggiunto alla beta di LSDita 🧗\n` +
    `Apri ${appUrl} (meglio se la aggiungi alla schermata Home), tocca "Accedi" e usa questa email: ${email}\n` +
    `Ti arriva un codice di 6 cifre: lo scrivi e sei dentro.`
  )
}
