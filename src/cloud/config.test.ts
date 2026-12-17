import { describe, expect, it } from 'vitest'
import { shouldOfferLogin } from './config'

const launch = { configured: true, signedIn: false, skipped: false, path: '/' }

describe('shouldOfferLogin', () => {
  it('opens on the login screen for someone not signed in who never skipped it', () => {
    expect(shouldOfferLogin(launch)).toBe(true)
  })

  it('never after "Salta", once signed in, or without a project in the build', () => {
    expect(shouldOfferLogin({ ...launch, skipped: true })).toBe(false)
    expect(shouldOfferLogin({ ...launch, signedIn: true })).toBe(false)
    expect(shouldOfferLogin({ ...launch, configured: false })).toBe(false)
  })

  it('a link or a session to resume opens where it points', () => {
    expect(shouldOfferLogin({ ...launch, path: '/workout/1/monday/active' })).toBe(false)
    expect(shouldOfferLogin({ ...launch, path: '/progress' })).toBe(false)
  })
})
