import type { PairResult } from './practiceSets'
import { themeIssue } from './themes'
import type { LibrarySource } from './libraries'
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { validateLayout, type Layout, type Screen } from './layouts'
import { knownEvents, EVENTS, PACK_EVENTS } from './events'
import { toast } from './toast'
import type { Extra } from './extensions'
import type { Pack } from './lessons'

export interface Review {
  step?: number
  opened?: number
  completed?: boolean
  attempts?: boolean[]
  recognition?: boolean[]
  letters?: string
  pairResults?: PairResult[]
  variants?: string[]
  collections?: string[]
  note?: string
  saved?: boolean
  tries?: number
  streak?: number
  due?: number
}

export function recordAttempt(review: Review, clean: boolean, now: number): Review {
  const streak = clean ? (review.streak ?? 0) + 1 : 0
  return { ...review, tries: (review.tries ?? 0) + 1, streak, due: now + (clean ? Math.min(30, 2 ** (streak - 1)) * 86400000 : 600000) }
}

export const tools = { beat: 'Metronome', race: 'Target time', average: 'Custom average', round: 'Five-solve rounds',
  competition: 'Competition simulator', previous: 'Race a previous solve', metric: 'Custom statistic',
  cross: 'Cross planner', studio: 'Move studio', stream: 'OBS capture' }
export type Tool = keyof typeof tools
export { defaultLayout, presets, validateLayout, type Screen, type Layout } from './layouts'
const query = '(min-width: 1200px) and (min-height: 700px)'
const watch = (notify: () => void) => {
  const media = matchMedia(query)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}
export const useScreen = (): Screen => useSyncExternalStore(watch, () => matchMedia(query).matches) ? 'wide' : 'compact'

export interface Preferences {
  layouts: Record<string, Layout>
  enabled: Record<string, Partial<Record<Tool, boolean>>>
  packs: Pack[]
  community: string[]
  libraries?: LibrarySource[]
  autoUpdate: boolean
  extras: Extra[]
  themePack?: string
  themes?: Record<string, string>
  hiddenPacks?: string[]
  practice?: { id: string; sessionId: number }
  bpm: number
  seconds: number
  average: number
}
export function enabled(p: Pick<Preferences, 'enabled'>, event: string, key: Tool) {
  return p.enabled[event]?.[key] ?? p.enabled.all?.[key] ?? false
}

function read<T>(key: string, fallback: T): T {
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(key) ?? '{}') }
  } catch { return fallback }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch { toast('Storage is full or unavailable. Changes will last until reload.') }
}

const listeners = new Set<() => void>()
const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}
const key = 'cadence:workshop:1'
const defaults: Preferences = { layouts: {}, enabled: {}, packs: [], community: [], autoUpdate: false, extras: [], hiddenPacks: [], themes: {}, bpm: 80, seconds: 20, average: 25 }
let preferences: Preferences
export function clearWorkshop() {
  preferences = defaults
  listeners.forEach(fn => fn())
  localStorage.removeItem(key)
  for (const event of knownEvents) localStorage.removeItem('cadence:reviews:' + event.id)
}
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const slug = (v: unknown) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(v)

// Recover independent settings even when a previous write left a malformed field.
export function readWorkshop(): Preferences {
  const p = read(key, defaults)
  const layouts: Preferences['layouts'] = {}
  if (record(p.layouts)) for (const [id, layout] of Object.entries(p.layouts)) {
    try { layouts[id] = validateLayout(layout) } catch { /* use the preset for this puzzle */ }
  }
  const enabled: Preferences['enabled'] = {}
  if (record(p.enabled)) for (const [event, flags] of Object.entries(p.enabled)) {
    if (record(flags)) enabled[event] = Object.fromEntries(Object.entries(flags).filter(([k, v]) => Object.hasOwn(tools, k) && typeof v === 'boolean'))
  }
  const packs = Array.isArray(p.packs) ? p.packs.filter(pack => slug(pack?.id) && Array.isArray(pack.lessons) &&
    pack.lessons.length && pack.lessons.every(l => l && Array.isArray(l.steps))) : []
  const extras = Array.isArray(p.extras) ? p.extras.filter(x => slug(x?.id) && (x.kind === 'theme'
    ? !themeIssue(x)
    : x.kind === 'puzzle' && (x.generator === true || Array.isArray(x.scrambles) && x.scrambles.length))) : []
  const installed = (id: string) => packs.some(pack => pack.id === id)
  const theme = (id?: string) => extras.some(x => x.kind === 'theme' && x.id === id)
  const numeric = (name: 'bpm' | 'seconds' | 'average', min: number, max: number) =>
    Number.isInteger(p[name]) && p[name] >= min && p[name] <= max ? p[name] : defaults[name]
  return {
    libraries: Array.isArray(p.libraries) ? p.libraries.filter(s => typeof s?.url === 'string' && typeof s.raw === 'string').slice(0, 6) : undefined,
    layouts, enabled, packs, extras, autoUpdate: p.autoUpdate === true,
    bpm: numeric('bpm', 30, 240), seconds: numeric('seconds', 1, 3600), average: numeric('average', 3, 1000),
    community: Array.isArray(p.community) ? p.community.filter(installed) : [],
    hiddenPacks: Array.isArray(p.hiddenPacks) ? p.hiddenPacks.filter(installed) : [],
    themePack: theme(p.themePack) ? p.themePack : undefined,
    themes: record(p.themes) ? Object.fromEntries(Object.entries(p.themes).filter(([, id]) => theme(id))) : {},
    practice: Number.isSafeInteger(p.practice?.sessionId) && extras.some(x => x.kind === 'puzzle' && x.id === p.practice?.id) ? p.practice : undefined,
  }
}
export const getWorkshop = () => preferences ??= readWorkshop()
export const useWorkshop = () => useSyncExternalStore(subscribe, getWorkshop)

export function useLessonPacks() {
  const { packs, hiddenPacks } = useWorkshop()
  return useMemo(() => packs.filter(p => !hiddenPacks?.includes(p.id)), [packs, hiddenPacks])
}

// Restores must surface storage errors before publishing the new preferences.
export function replaceWorkshop(next: Preferences) {
  localStorage.setItem(key, JSON.stringify(next))
  preferences = next
  listeners.forEach(fn => fn())
}
export function configure(change: Partial<Preferences>) {
  preferences = { ...getWorkshop(), ...change }
  write(key, preferences)
  listeners.forEach(fn => fn())
}

export function useReviews(event: string) {
  const key = 'cadence:reviews:' + event
  const [reviews, set] = useState(() => read<Record<string, Review>>(key, {}))
  const latest = useRef(reviews)
  const updateMany = useCallback((entries: Record<string, Review>) => {
    const next = { ...latest.current, ...entries }
    latest.current = next
    set(next)
    return write(key, next)
  }, [key])
  const update = useCallback((id: string, review: Review) => {
    updateMany({ [id]: { ...latest.current[id], ...review } })
  }, [updateMany])
  return { reviews, update, updateMany }
}

export function usePuzzleChoices(current?: string) {
  const { extras } = useWorkshop()
  return [...EVENTS, ...PACK_EVENTS.filter(event => event.id === current ||
    extras.some(pack => pack.kind === 'puzzle' && pack.event === event.id))]
}
