import { describe, expect, it } from 'vitest'
import { canApplyUpdate, isSessionRoute } from './updateGate'

describe('isSessionRoute', () => {
  it.each([
    '/workout/3/monday/active',
    '/workout/10/sabato/active/',
    '/timer',
    '/warmup',
    '/tests',
  ])('%s is a session screen', (path) => {
    expect(isSessionRoute(path)).toBe(true)
  })

  it.each([
    '/',
    '/workout/3/monday',
    '/progress',
    '/logbook',
    '/settings',
    '/timerx',
  ])('%s is not a session screen', (path) => {
    expect(isSessionRoute(path)).toBe(false)
  })
})

describe('canApplyUpdate', () => {
  const idle = { updateWaiting: true, pathname: '/', holds: 0 }

  it('applies a waiting update on the Dashboard', () => {
    expect(canApplyUpdate(idle)).toBe(true)
  })

  it('does nothing when no update is waiting', () => {
    expect(canApplyUpdate({ ...idle, updateWaiting: false })).toBe(false)
  })

  it('holds the update during a guided workout, final screen included', () => {
    expect(canApplyUpdate({ ...idle, pathname: '/workout/2/tuesday/active' })).toBe(false)
  })

  it('holds the update on the free timer, the warm-up and the tests', () => {
    expect(canApplyUpdate({ ...idle, pathname: '/timer' })).toBe(false)
    expect(canApplyUpdate({ ...idle, pathname: '/warmup' })).toBe(false)
    expect(canApplyUpdate({ ...idle, pathname: '/tests' })).toBe(false)
  })

  it('holds the update while an editor with unsaved input is open', () => {
    expect(canApplyUpdate({ ...idle, pathname: '/logbook', holds: 1 })).toBe(false)
  })

  it('applies it once the session screens are left and editors closed', () => {
    expect(canApplyUpdate({ ...idle, pathname: '/workout/2/tuesday', holds: 0 })).toBe(true)
  })
})
