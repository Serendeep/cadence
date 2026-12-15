import { validateExtension } from './extensions'
import { validateLayout } from './layouts'
import { knownEvents } from './events'
import { isObj, solveKey } from './importExport'
import type { Solve } from './types'
import { getWorkshop, replaceWorkshop, tools, type Preferences, type Review } from './workshop'

type Reviews = Record<string, Record<string, Review>>
export interface Portable {
  preferences: Preferences
  reviews: Reviews
  // Local database IDs change on import. Match saved scrambles like duplicate solves.
  scrambles: Record<string, string>
}

const events = new Set(knownEvents.map(e => e.id))
const reviewKey = (event: string) => 'cadence:reviews:' + event

export function snapshot(solves: Solve[]): Portable {
  const reviews: Reviews = {}
  const scrambles: Record<string, string> = {}
  const wanted = new Set<string>()
  for (const event of events) {
    const raw = localStorage.getItem(reviewKey(event))
    if (!raw) continue
    const entries = JSON.parse(raw)
    reviews[event] = entries
    for (const id of Object.keys(entries)) if (/^solve-\d+$/.test(id)) wanted.add(id)
  }
  if (wanted.size) for (const solve of solves) {
    const id = 'solve-' + solve.id
    if (wanted.has(id)) scrambles[id] = solveKey(solve)
  }
  // A practice session belongs to this database and network consent to this device.
  const preferences = { ...getWorkshop(), autoUpdate: false }
  delete preferences.practice
  return { preferences, reviews, scrambles }
}

function check(condition: unknown): asserts condition {
  if (!condition) throw Error('Invalid layout, extension or study data.')
}

function integer(n: unknown, min: number, max = Number.MAX_SAFE_INTEGER) {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max
}

export async function validatePortable(value: unknown): Promise<Portable> {
  check(isObj(value) && isObj(value.preferences) && isObj(value.reviews) && isObj(value.scrambles))
  const p = value.preferences
  check(Object.keys(p).every(k => ['layouts', 'enabled', 'packs', 'community', 'extras', 'themePack', 'autoUpdate', 'bpm', 'seconds', 'average'].includes(k)))
  check(integer(p.bpm, 30, 240) && integer(p.seconds, 1, 3600) && integer(p.average, 3, 1000))
  check(isObj(p.layouts) && isObj(p.enabled) && Array.isArray(p.packs))
  for (const [key, layout] of Object.entries(p.layouts)) {
    const [event, screen, variant, extra] = key.split(':')
    check(events.has(event) && ['wide', 'compact'].includes(screen) && extra === undefined &&
      (variant === undefined || variant === 'smart'))
    validateLayout(layout)
  }
  for (const [event, flags] of Object.entries(p.enabled)) {
    check((event === 'all' || events.has(event)) && isObj(flags))
    for (const [tool, enabled] of Object.entries(flags)) check(Object.hasOwn(tools, tool) && typeof enabled === 'boolean')
  }
  for (const [event, entries] of Object.entries(value.reviews)) {
    check(events.has(event) && isObj(entries))
    for (const [id, r] of Object.entries(entries)) {
      check(id.length <= 160 && !Object.hasOwn(Object.prototype, id) && isObj(r))
      check(r.note === undefined || (typeof r.note === 'string' && r.note.length <= 2000))
      check(r.saved === undefined || typeof r.saved === 'boolean')
      check(r.completed === undefined || typeof r.completed === 'boolean')
      check(r.attempts === undefined || (Array.isArray(r.attempts) && r.attempts.length <= 3 &&
        r.attempts.every(item => typeof item === 'boolean')))
      check(r.collections === undefined || (Array.isArray(r.collections) &&
        r.collections.every(item => typeof item === 'string' && item.length <= 40)))
      if (r.variants !== undefined) {
        check(Array.isArray(r.variants))
        const { validatePack } = await import('./packMoves')
        for (const alg of r.variants) {
          check(typeof alg === 'string')
          await validatePack(JSON.stringify({
            version: 2, id: 'variant', title: 'Variant', event,
            lessons: [{ id: 'check', title: 'Variant', steps: ['Check moves.'], setup: '', alg }],
          }))
        }
      }
      for (const n of [r.streak, r.tries, r.due, r.step, r.opened]) check(n === undefined || integer(n, 0))
    }
  }
  for (const [id, key] of Object.entries(value.scrambles)) check(/^solve-\d+$/.test(id) && typeof key === 'string')
  const extras = p.extras ?? []
  const community = p.community ?? []
  check(Array.isArray(extras) && Array.isArray(community) && extras.length + p.packs.length <= 32)
  const ids = new Set<string>()
  const lessonIds = new Set<string>()
  if (p.packs.length || extras.length) {
    for (const list of [p.packs, extras]) for (const entry of list) {
      const item = await validateExtension(JSON.stringify(entry))
      check(('lessons' in item) === (list === p.packs) && !ids.has(item.id))
      ids.add(item.id)
      if ('lessons' in item) lessonIds.add(item.id)
    }
  }
  check(community.length <= 32 && community.every(id => lessonIds.has(id)))
  if (community.length) {
    const { catalogue } = await import('./catalogue')
    check(community.every(id => catalogue.some(entry => entry.pack.id === id)))
  }
  check(p.themePack === undefined || extras.some(item => item.id === p.themePack && item.kind === 'theme'))
  check(p.autoUpdate === undefined || typeof p.autoUpdate === 'boolean')
  return value as unknown as Portable
}

export function restorePortable(data: Portable, solves: Solve[]) {
  const ids = new Map(solves.map(s => [s.event + ':' + solveKey(s), s.id]))
  const previous = new Map<string, string | null>()
  try {
    for (const [event, entries] of Object.entries(data.reviews)) {
      const key = reviewKey(event)
      const raw = localStorage.getItem(key)
      const merged = JSON.parse(raw ?? '{}')
      for (const [id, review] of Object.entries(entries)) {
        if (/^solve-\d+$/.test(id)) {
          const local = ids.get(event + ':' + data.scrambles[id])
          if (local != null) merged['solve-' + local] = review
        } else merged[id] = review
      }
      localStorage.setItem(key, JSON.stringify(merged))
      previous.set(key, raw)
    }
    const current = getWorkshop()
    const saved = data.preferences
    const imported = new Set([...saved.packs, ...(saved.extras ?? [])].map(item => item.id))
    const keep = (entry: { id: string }) => !imported.has(entry.id)
    const packs = [...current.packs.filter(keep), ...saved.packs]
    const extras = [...current.extras.filter(keep), ...(saved.extras ?? [])]
    check(packs.length + extras.length <= 32)
    const community = [...new Set([...current.community.filter(id => !imported.has(id)), ...(saved.community ?? [])])]
    replaceWorkshop({ ...current, ...saved, layouts: { ...current.layouts, ...saved.layouts },
      enabled: { ...current.enabled, ...saved.enabled }, packs, extras, community, autoUpdate: current.autoUpdate,
      practice: current.practice && keep(current.practice) ? current.practice : undefined })
  } catch (error) {
    for (const [key, raw] of previous) {
      if (raw === null) localStorage.removeItem(key)
      else localStorage.setItem(key, raw)
    }
    throw error
  }
}
