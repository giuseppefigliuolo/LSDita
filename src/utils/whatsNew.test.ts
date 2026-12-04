/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CHANGELOG, type ChangelogEntry } from '../data/changelog'
import {
  compareVersions,
  entriesBetween,
  entriesUpTo,
  notesToShow,
  parseChangelog,
  upcomingHeadline,
} from './whatsNew'

const entry = (version: string): ChangelogEntry => ({
  version,
  date: '2026-12-01',
  title: `Titolo ${version}`,
  items: ['Una cosa'],
})

const LOG = ['1.12.0', '1.11.0', '1.10.1', '1.10.0', '1.9.5', '1.9.0'].map(entry)
const versions = (entries: ChangelogEntry[]) => entries.map((e) => e.version)

describe('compareVersions', () => {
  it.each([
    ['1.10.0', '1.9.5', 1],
    ['1.9.5', '1.10.0', -1],
    ['1.10.1', '1.10.0', 1],
    ['2.0.0', '1.99.99', 1],
    ['1.12.0', '1.12.0', 0],
    ['1.12', '1.12.0', 0],
    ['v1.12.0', '1.12.0', 0],
    ['1.12.0-beta', '1.12.0', -1],
    ['1.12.0-beta', '1.11.9', 1],
    ['1.12.0-alpha', '1.12.0-beta', -1],
  ])('%s vs %s → %i', (a, b, sign) => {
    expect(Math.sign(compareVersions(a, b))).toBe(sign)
  })
})

describe('entriesBetween', () => {
  it('takes the versions after the seen one up to the current one, newest first', () => {
    expect(versions(entriesBetween(LOG, '1.10.0', '1.12.0'))).toEqual(['1.12.0', '1.11.0', '1.10.1'])
  })

  it('ignores entries newer than the running version', () => {
    expect(versions(entriesBetween(LOG, '1.9.5', '1.10.1'))).toEqual(['1.10.1', '1.10.0'])
  })

  it('sorts by version even when the list is out of order', () => {
    const shuffled = [entry('1.9.5'), entry('1.11.0'), entry('1.10.0')]
    expect(versions(entriesBetween(shuffled, '1.9.0', '1.11.0'))).toEqual(['1.11.0', '1.10.0', '1.9.5'])
  })
})

describe('entriesUpTo', () => {
  it('lists the whole history up to the running version', () => {
    expect(versions(entriesUpTo(LOG, '1.10.1'))).toEqual(['1.10.1', '1.10.0', '1.9.5', '1.9.0'])
  })
})

describe('notesToShow', () => {
  it('shows nothing on a first install', () => {
    expect(notesToShow(LOG, { seen: null, current: '1.12.0', hasData: false })).toEqual([])
  })

  it('shows the current notes to a user updating from a version without the seen key', () => {
    expect(versions(notesToShow(LOG, { seen: null, current: '1.12.0', hasData: true }))).toEqual(['1.12.0'])
  })

  it('shows every version since the last one seen', () => {
    expect(versions(notesToShow(LOG, { seen: '1.10.1', current: '1.12.0', hasData: true }))).toEqual([
      '1.12.0',
      '1.11.0',
    ])
  })

  it('shows nothing on the same version or after going back to an older one', () => {
    expect(notesToShow(LOG, { seen: '1.12.0', current: '1.12.0', hasData: true })).toEqual([])
    expect(notesToShow(LOG, { seen: '1.12.0', current: '1.11.0', hasData: true })).toEqual([])
  })

  it('shows nothing when the new version has no entry', () => {
    expect(notesToShow(LOG, { seen: '1.12.0', current: '1.12.1', hasData: true })).toEqual([])
  })
})

describe('upcomingHeadline', () => {
  it('is the newest entry the running app does not have', () => {
    expect(upcomingHeadline(LOG, '1.10.1')?.version).toBe('1.12.0')
  })

  it('is undefined when the published changelog has nothing newer', () => {
    expect(upcomingHeadline(LOG, '1.12.0')).toBeUndefined()
  })
})

describe('parseChangelog', () => {
  it('keeps well-formed entries and drops the rest', () => {
    expect(parseChangelog([entry('1.0.0'), { version: '1.1.0' }, null, 'x'])).toEqual([entry('1.0.0')])
    expect(parseChangelog({ version: '1.0.0' })).toEqual([])
  })
})

describe('CHANGELOG', () => {
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))

  it("has an entry for package.json's version: add one with every version bump", () => {
    expect(versions(CHANGELOG)).toContain(pkg.version)
  })

  it('is newest first, one entry per version, with no entry ahead of package.json', () => {
    expect(versions(CHANGELOG)).toEqual(versions(entriesUpTo(CHANGELOG, pkg.version)))
    expect(new Set(versions(CHANGELOG)).size).toBe(CHANGELOG.length)
  })

  it.each(CHANGELOG.map((e) => [e.version, e] as const))('%s has a title, a date and 1-4 points', (_, e) => {
    expect(e.title.trim()).not.toBe('')
    expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(e.items.length).toBeGreaterThanOrEqual(1)
    expect(e.items.length).toBeLessThanOrEqual(4)
    for (const item of e.items) expect(item.trim()).not.toBe('')
  })
})
