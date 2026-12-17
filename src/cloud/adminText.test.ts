import { describe, expect, it } from 'vitest'
import { activityLine, inviteMessage, isBanned, modeSummary, programsChip, sortUsers } from './adminText'
import type { BetaUser } from './admin'

const NOW = new Date('2026-12-17T18:00:00')

function user(over: Partial<BetaUser> = {}): BetaUser {
  return {
    id: 'u',
    email: 'a@b.it',
    created_at: '2026-12-01T10:00:00Z',
    last_sign_in_at: '2026-12-16T10:00:00Z',
    banned_until: null,
    programs: [],
    synced_at: null,
    sessions: 0,
    climbs: 0,
    last_session: null,
    ...over,
  }
}

describe('programsChip', () => {
  it('none: every program', () => expect(programsChip([])).toBe('Tutte le schede'))
  it('only the coach’s: PT and its name', () => expect(programsChip(['chiurazzi_ottobre'])).toBe('PT · Scheda Ottobre'))
  it('one climbing program: its name', () => expect(programsChip(['margherita'])).toBe('Margherita · 4 settimane'))
  it('several: how many', () => expect(programsChip(['home', 'travel', 'chiurazzi_ottobre'])).toBe('3 schede'))
  it('unknown ids count as nothing', () => expect(programsChip(['nope'])).toBe('Tutte le schede'))
})

describe('modeSummary', () => {
  it('says what the friend’s app does', () => {
    expect(modeSummary([])).toMatch(/tutte le schede/)
    expect(modeSummary(['chiurazzi_ottobre'])).toMatch(/modalità PT, senza interruttore/)
    expect(modeSummary(['margherita'])).toMatch(/Solo arrampicata/)
    expect(modeSummary(['margherita', 'chiurazzi_ottobre'])).toMatch(/Può passare/)
  })
})

describe('activityLine', () => {
  it('saved, sessions, last one', () => {
    const u = user({ synced_at: '2026-12-17T17:58:00', sessions: 14, last_session: '2026-12-15' })
    expect(activityLine(u, NOW)).toBe('salvato 2 min fa · 14 sessioni · ultima 15 dic')
  })
  it('signed in but nothing saved yet', () => expect(activityLine(user(), NOW)).toBe('niente nel cloud'))
  it('never signed in', () => expect(activityLine(user({ last_sign_in_at: null }), NOW)).toBe('Invitato, mai entrato'))
  it('out of the beta', () => {
    const u = user({ banned_until: '2126-01-01T00:00:00Z' })
    expect(isBanned(u, NOW)).toBe(true)
    expect(activityLine(u, NOW)).toBe('Fuori dalla beta')
    expect(isBanned(user({ banned_until: '2026-01-01T00:00:00Z' }), NOW)).toBe(false)
  })
})

describe('sortUsers', () => {
  it('me first, then the most recent, out of the beta last', () => {
    const users = [
      user({ id: 'old', email: 'old@x.it', synced_at: '2026-12-01T10:00:00Z', last_sign_in_at: '2026-12-01T10:00:00Z' }),
      user({ id: 'out', email: 'out@x.it', banned_until: '2126-01-01T00:00:00Z', synced_at: '2026-12-17T10:00:00Z' }),
      user({ id: 'new', email: 'new@x.it', synced_at: '2026-12-17T10:00:00Z' }),
      user({ id: 'me', email: 'me@x.it', last_sign_in_at: null }),
    ]
    expect(sortUsers(users, 'me', NOW).map((u) => u.id)).toEqual(['me', 'new', 'old', 'out'])
  })
})

it('the invite carries the link and the email', () => {
  const text = inviteMessage('amico@beta.it', 'https://example.com/LSDita/')
  expect(text).toContain('https://example.com/LSDita/')
  expect(text).toContain('amico@beta.it')
})
