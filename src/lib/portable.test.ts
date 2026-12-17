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

it('round trips a Square-1 variant whose first slice needs the saved setup', async () => {
  const item = { id: 'slice', title: 'Slice', setup: '(-1, 0)', alg: '(1, 0) (1, 0) /', steps: ['Slice'] }
  const { checkVariant } = await import('./study')
  await checkVariant('sq1', item, '(2, 0) /')
  configure({ packs: [{ version: 2, id: 'shapes', event: 'sq1', title: 'Shapes', lessons: [item] }] })
  stored.set('cadence:reviews:sq1', JSON.stringify({ 'shapes/slice': { variants: ['(2, 0) /'] } }))
  const backup = await validatePortable(JSON.parse(JSON.stringify(snapshot([]))))
  clearWorkshop()
  restorePortable(backup, [])
  expect(snapshot([]).reviews.sq1['shapes/slice'].variants).toEqual(['(2, 0) /'])
})

it('clears theme references when a restored lesson replaces a theme with the same ID', async () => {
  configure({ packs: [interactiveExample] })
  const backup = await validatePortable(JSON.parse(JSON.stringify(snapshot([]))))
  clearWorkshop()
  const id = interactiveExample.id
  configure({ extras: [{ kind: 'theme', version: 1, title: 'Moon', id, base: 'graphite', accent: '#eeeeff' }], themePack: id })
  restorePortable(backup, [])
  expect(getWorkshop().themePack).toBeUndefined()
  await expect(validatePortable(snapshot([]))).resolves.toBeDefined()
})

it('restores per-puzzle themes and hidden lessons and rejects dangling references', async () => {
  configure({
    packs: [interactiveExample], hiddenPacks: [interactiveExample.id], themes: { '333': 'night' },
    extras: [{ kind: 'theme', version: 1, title: 'Night', id: 'night', base: 'graphite', accent: '#eeeeff' }],
  })
  const backup = await validatePortable(JSON.parse(JSON.stringify(snapshot([]))))
  clearWorkshop()
  restorePortable(backup, [])
  expect(getWorkshop()).toMatchObject({ themes: { '333': 'night' }, hiddenPacks: [interactiveExample.id] })
  backup.preferences.themes = { '333': 'gone' }
  await expect(validatePortable(backup)).rejects.toThrow()
})

it('recovers valid local fields when individual preferences are malformed', async () => {
  const { readWorkshop } = await import('./workshop')
  stored.set('cadence:workshop:1', JSON.stringify({
    extras: null, packs: [null], community: true, layouts: { '333:wide': presets.Minimal, '222:wide': {} },
    enabled: { all: { beat: true, race: 'yes' } }, bpm: 105, autoUpdate: 'false',
  }))
  expect(readWorkshop()).toMatchObject({
    extras: [], packs: [], community: [], layouts: { '333:wide': presets.Minimal },
    enabled: { all: { beat: true } }, bpm: 105, autoUpdate: false,
  })
  expect(readWorkshop().layouts['222:wide']).toBeUndefined()
})

it('restores saved libraries offline and rejects unsafe catalogue links', async () => {
  const raw = JSON.stringify({ version: 1, name: 'Cases', author: 'Me', entries: [{ release: '1.0.0', description: 'Study', pack: interactiveExample }] })
  const sub = { url: 'https://example.org/library.json', raw }
  configure({ libraries: [sub] })
  const backup = snapshot([])
  clearWorkshop()
  restorePortable(await validatePortable(backup), [])
  expect(getWorkshop().libraries).toEqual([sub])
  backup.preferences.libraries = [{ ...sub, url: 'file:///tmp/library.json' }]
  await expect(validatePortable(backup)).rejects.toThrow()
})

it('restores practice splits and letter schemes and rejects corrupt practice history', async () => {
  const attempt = { recognition: 520, execution: 900, clean: true }
  const pairs = { 'pair-0': { pairResults: [attempt] } }
  const memo = { 'memo-edges': { letters: 'XWVUTSRQPONMLKJIHGFEDCBA' } }
  stored.set(reviews, JSON.stringify(pairs))
  stored.set(reviews + 'bf', JSON.stringify(memo))
  const backup = snapshot([])
  stored.clear()
  restorePortable(await validatePortable(backup), [])
  expect(snapshot([]).reviews).toEqual({ '333': pairs, '333bf': memo })
  backup.reviews['333']['pair-0'].pairResults = Array(11).fill(attempt)
  await expect(validatePortable(backup)).rejects.toThrow()
  backup.reviews['333'] = pairs
  backup.reviews['333bf']['memo-edges'].letters = 'A'.repeat(24)
  await expect(validatePortable(backup)).rejects.toThrow()
  stored.delete(reviews + 'bf')
})
