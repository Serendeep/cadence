import { afterEach, expect, it, vi } from 'vitest'
import { catalogue, extensionURL, fetchUpdate, updateStatus } from './catalogue'
import { accentInk, validateExtension } from './extensions'
import { example } from './lessons'
import tide from '../catalogue/examples/tide.json'
import pocket from '../catalogue/examples/pocket.json'
import { clearWorkshop, getWorkshop } from './workshop'
import { install, remove } from './installation'

afterEach(() => vi.unstubAllGlobals())

it('validates every offline pack and derives its source from the bundled path', async () => {
  expect(catalogue).toHaveLength(7)
  expect(new Set(catalogue.map(x => x.pack.id)).size).toBe(catalogue.length)
  for (const { path, pack, raw } of catalogue) {
    expect(path).toMatch(new RegExp('/' + pack.id + '.json$'))
    expect(await validateExtension(raw)).toEqual(pack)
  }
  for (const pack of [tide, pocket]) expect(await validateExtension(JSON.stringify(pack))).toEqual(pack)
  expect(accentInk(tide.accent)).toBe('#000000')
})

it('rejects executable fields, invalid colours, unknown events and unbounded notation', async () => {
  for (const item of [
    { ...tide, script: 'alert(1)' }, { ...tide, accent: 'url(https://example.com)' },
    { ...tide, base: 'other' }, { ...tide, accent: '#000000' }, { ...pocket, event: 'other' },
    { ...pocket, scrambles: ['Q'] }, { ...pocket, scrambles: ['(R U)999999'] },
    { ...pocket, scrambles: Array(33).fill('R') }, { ...pocket, kind: 'script' },
  ]) await expect(validateExtension(JSON.stringify(item))).rejects.toThrow()
  await expect(validateExtension(' '.repeat(65537))).rejects.toThrow('64 KB')
})

it('keeps imported files separate and removes linked preferences', () => {
  vi.stubGlobal('localStorage', { setItem: vi.fn(), removeItem: vi.fn() })
  vi.stubGlobal('window', { setTimeout: vi.fn(), clearTimeout: vi.fn() })
  clearWorkshop()
  install(example)
  expect(getWorkshop().community).toEqual([])
  expect(() => install(example, true)).toThrow('existing')
  remove(example)
  install(example, true)
  expect(getWorkshop().community).toEqual([example.id])
  remove(example)
  expect(getWorkshop().packs).toEqual([])
  expect(getWorkshop().community).toEqual([])
})

it('requires approval for a new puzzle or playback access', () => {
  expect(updateStatus(example, example)).toBe('same')
  expect(updateStatus(example, { ...example, title: 'Revised' })).toBe('update')
  expect(updateStatus(example, { ...example, version: 2 })).toBe('review')
  expect(updateStatus(example, { ...example, event: '222' })).toBe('review')
})

it('limits downloads even without a content length and rejects replacements', async () => {
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  const controller = new AbortController()
  for (const raw of [' '.repeat(65537), JSON.stringify({ ...example, id: 'other' }), JSON.stringify({ ...example, js: 'x' })]) {
    request.mockResolvedValueOnce(new Response(raw))
    await expect(fetchUpdate(example, controller.signal)).rejects.toThrow()
  }
  request.mockResolvedValueOnce(Response.json(example))
  expect(await fetchUpdate(example, controller.signal)).toEqual(example)
  expect(request).toHaveBeenCalledWith('https://raw.githubusercontent.com/Serendeep/cadence-extensions/main/packs/quiet-hands.json',
    expect.objectContaining({ credentials: 'omit', redirect: 'error' }))
  controller.abort()
  request.mockResolvedValueOnce(Response.json(example))
  await expect(fetchUpdate(example, controller.signal)).rejects.toThrow()
})

it('limits generated scrambles to bundled puzzle models', async () => {
  const generator = { version: 1, kind: 'puzzle', id: 'fto', title: 'Octahedron', event: 'fto', generator: true }
  expect(await validateExtension(JSON.stringify(generator))).toEqual(generator)
  await expect(validateExtension(JSON.stringify({ ...generator, event: 'other' }))).rejects.toThrow()
  await expect(validateExtension(JSON.stringify({ ...generator, scrambles: ['F'] }))).rejects.toThrow()
})

it('plays the optional puzzle lessons on their own models', async () => {
  const { PACK_EVENTS, twistyPuzzle } = await import('./events')
  const { curriculum } = await import('./curriculum')
  const { puzzles } = await import('cubing/puzzles')
  for (const event of PACK_EVENTS) {
    const model = await puzzles[twistyPuzzle(event.id)].kpuzzle()
    for (const lesson of curriculum(event.id).flatMap(path => path.items)) {
      expect(model.defaultPattern().applyAlg(lesson.alg!).isIdentical(model.defaultPattern())).toBe(false)
    }
  }
})

it('accepts public file links and maps GitHub forks to their raw JSON', () => {
  expect(extensionURL('https://github.com/me/packs/blob/main/my%20theme.json')).toBe('https://raw.githubusercontent.com/me/packs/main/my%20theme.json')
  expect(extensionURL('https://example.org/theme.json')).toBe('https://example.org/theme.json')
  for (const url of ['http://example.org', 'javascript:alert(1)', 'https://me:password@example.org/', 'https://example.org/?token=x', 'file:///tmp/x']) {
    expect(() => extensionURL(url)).toThrow()
  }
})
