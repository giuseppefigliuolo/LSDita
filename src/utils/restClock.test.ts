import { describe, expect, it } from 'vitest'
import {
  formatMinutes,
  formatRest,
  formatStartCountdown,
  isRestClock,
  restInMinutes,
  spokenRest,
} from './restClock'

describe('restInMinutes', () => {
  it('shows minutes only for rests of a minute or more', () => {
    expect(restInMinutes(60, 'minutes')).toBe(true)
    expect(restInMinutes(180, 'minutes')).toBe(true)
    expect(restInMinutes(59, 'minutes')).toBe(false)
    expect(restInMinutes(3, 'minutes')).toBe(false)
  })

  it('never in seconds mode', () => {
    expect(restInMinutes(180, 'seconds')).toBe(false)
  })
})

describe('formatMinutes', () => {
  it('pads the seconds and rounds up', () => {
    expect(formatMinutes(150)).toBe('2:30')
    expect(formatMinutes(45)).toBe('0:45')
    expect(formatMinutes(59.2)).toBe('1:00')
    expect(formatMinutes(600)).toBe('10:00')
    expect(formatMinutes(-1)).toBe('0:00')
  })
})

describe('formatRest', () => {
  it('a long rest counts down in minutes all the way to 0:00', () => {
    expect(formatRest(150, 180, 'minutes')).toBe('2:30')
    expect(formatRest(9.4, 180, 'minutes')).toBe('0:10')
  })

  it('a short rest, or seconds mode, is a plain number', () => {
    expect(formatRest(2.1, 3, 'minutes')).toBe('3')
    expect(formatRest(150, 180, 'seconds')).toBe('150')
  })
})

describe('spokenRest', () => {
  it('says minutes and seconds', () => {
    expect(spokenRest(150, 180, 'minutes')).toBe('2 minuti e 30 secondi')
    expect(spokenRest(60, 180, 'minutes')).toBe('1 minuto')
    expect(spokenRest(61, 180, 'minutes')).toBe('1 minuto e 1 secondo')
    expect(spokenRest(45, 180, 'minutes')).toBe('45 secondi')
    expect(spokenRest(150, 180, 'seconds')).toBe('150 secondi')
  })
})

describe('formatStartCountdown', () => {
  it('minutes over a minute, seconds below or in seconds mode', () => {
    expect(formatStartCountdown(150, 'minutes')).toBe('2:30')
    expect(formatStartCountdown(45, 'minutes')).toBe('45s')
    expect(formatStartCountdown(150, 'seconds')).toBe('150s')
  })
})

describe('isRestClock', () => {
  it('takes only the two modes', () => {
    expect(isRestClock('minutes')).toBe(true)
    expect(isRestClock('seconds')).toBe(true)
    expect(isRestClock('hours')).toBe(false)
    expect(isRestClock(undefined)).toBe(false)
  })
})
