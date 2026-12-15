import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { makeBackup, parseImport, withoutDuplicates } from './importExport'
import { interactiveExample } from './lessons'
import { restorePortable, snapshot, validatePortable } from './portable'
import { clearWorkshop, configure, getWorkshop, presets } from './workshop'

const stored = new Map<string, string>()
const reviews = 'cadence:reviews:333'
const solve = { id: 8, sessionId: 7, time: 12000, penalty: 'ok' as const, scramble: 'R', event: '333', date: 5000 }
const sessions = [{ id: 7, name: 'Main', event: '333', created: 1, order: 0 }]
beforeEach(() => {
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => stored.set(key, value),
    getItem: (key: string) => stored.get(key) ?? null,
    removeItem: (key: string) => stored.delete(key),
  })
  clearWorkshop()
})
afterEach(() => vi.unstubAllGlobals())

it('keeps preferences when all solves are duplicates and relinks saved scrambles by content', async () => {
  configure({ layouts: { '333:wide': presets.Minimal }, enabled: { all: { beat: true } }, packs: [interactiveExample] })
  stored.set(reviews, JSON.stringify({ 'solve-8': { saved: true }, cross: { note: 'look ahead', tries: 3, due: 123 } }))
  const backup = makeBackup(sessions, [solve], snapshot([solve]))
  const local = [{ ...solve, id: 27 }]
  clearWorkshop()
  stored.set(reviews, JSON.stringify({ 'solve-8': { note: 'unrelated solve' } }))
  const { data } = withoutDuplicates(parseImport(JSON.stringify(backup)), local)
  expect(data.solves).toHaveLength(0)
  restorePortable(await validatePortable(data.portable), local)
  expect(getWorkshop()).toEqual(backup.portable!.preferences)
  expect(JSON.parse(stored.get(reviews)!)).toEqual({
    'solve-8': { note: 'unrelated solve' }, 'solve-27': { saved: true }, cross: { note: 'look ahead', tries: 3, due: 123 },
  })
})

it('allows old backups and keeps solves available when optional preferences fail validation', async () => {
  const backup = makeBackup(sessions, [solve])
  expect(parseImport(JSON.stringify(backup)).portable).toBeUndefined()
  const portable = snapshot([])
  for (const change of [{ bpm: 0 }, { packs: [{ ...interactiveExample, states: { lifted: 'QQ' } }] },
    { enabled: { all: { race: 'yes' } } }, { layouts: { '333:wide': null } }]) {
    const file = { ...backup, portable: { ...portable, preferences: { ...portable.preferences, ...change } } }
    const parsed = parseImport(JSON.stringify(file))
    expect(parsed.solves.length).toBe(1)
    await expect(validatePortable(parsed.portable)).rejects.toThrow()
  }
})

it('rolls back reviews if storage runs out before preferences can be written', () => {
  const data = snapshot([])
  data.reviews = { '333': { cross: { saved: true } } }
  stored.set(reviews, '{}')
  vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
    if (key !== reviews) throw Error('quota')
    stored.set(key, value)
  })
  expect(() => restorePortable(data, [])).toThrow('quota')
  expect(stored.get(reviews)).toBe('{}')
})

it('restores validated themes without enabling downloads or binding a session by its old ID', async () => {
  configure({
    autoUpdate: true, practice: { sessionId: 7, id: 'practice' },
    extras: [{ kind: 'theme', version: 1, title: 'Moon', id: 'moon', base: 'graphite', accent: '#eeeeff' }],
    themePack: 'moon',
  })
  const portable = JSON.parse(JSON.stringify(snapshot([])))
  expect(portable.preferences.practice).toBeUndefined()
  portable.preferences.autoUpdate = true
  clearWorkshop()
  restorePortable(await validatePortable(portable), [])
  expect(getWorkshop()).toMatchObject({ autoUpdate: false, themePack: 'moon' })
  portable.preferences.extras[0].accent = 'invalid'
  await expect(validatePortable(portable)).rejects.toThrow()
})

it('checks learning progress and personal algorithms before restoring them', async () => {
  const data = snapshot([])
  const review = { collections: ['Corners'], opened: 123, step: 2, variants: ["R U R'"], attempts: [false, true] }
  data.reviews = { '333': { corner: review } }
  expect((await validatePortable(data)).reviews['333'].corner).toEqual(review)
  review.variants = ['(R)999999']
  await expect(validatePortable(data)).rejects.toThrow()
})
