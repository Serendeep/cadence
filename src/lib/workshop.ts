import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import type { Layout, Screen } from './layouts'
import { knownEvents, EVENTS, PACK_EVENTS } from './events'
import { toast } from './toast'
import type { Extra } from './extensions'
import type { Pack } from './lessons'

export interface Review {
  step?: number
  opened?: number
  completed?: boolean
  attempts?: boolean[]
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
  autoUpdate: boolean
  extras: Extra[]
  themePack?: string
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
  } catch { toast('Storage is full or unavailable. Changes will last until reload.') }
}

const listeners = new Set<() => void>()
const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}
const key = 'cadence:workshop:1'
const defaults: Preferences = { layouts: {}, enabled: {}, packs: [], community: [], autoUpdate: false, extras: [], bpm: 80, seconds: 20, average: 25 }
let preferences: Preferences
export function clearWorkshop() {
  preferences = defaults
  listeners.forEach(fn => fn())
  localStorage.removeItem(key)
  for (const event of knownEvents) localStorage.removeItem('cadence:reviews:' + event.id)
}
export const getWorkshop = () => preferences ??= read<Preferences>(key, defaults)
export const useWorkshop = () => useSyncExternalStore(subscribe, getWorkshop)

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
  const update = useCallback((id: string, review: Review) => {
    const next = { ...latest.current, [id]: { ...latest.current[id], ...review } }
    latest.current = next
    set(next)
    write(key, next)
  }, [key])
  return { reviews, update }
}

export function usePuzzleChoices(current?: string) {
  const { extras } = useWorkshop()
  return [...EVENTS, ...PACK_EVENTS.filter(event => event.id === current ||
    extras.some(pack => pack.kind === 'puzzle' && pack.event === event.id))]
}
