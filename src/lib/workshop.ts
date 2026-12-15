import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import { EVENTS } from './events'
import { toast } from './toast'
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

export const tools = { beat: 'Metronome', race: 'Target time', average: 'Custom average', round: 'Five-solve rounds' }
export type Tool = keyof typeof tools
export type Layout = { recent: number; trend: boolean; averages: boolean; swap: boolean; preview?: boolean }
export type Screen = 'wide' | 'compact'
export const presets: Record<string, Layout> = {
  Minimal: { recent: 0, averages: false, trend: false, swap: false, preview: false },
  Balanced: { recent: 10, averages: true, trend: true, swap: false },
  Detailed: { recent: 12, averages: true, trend: true, swap: false, preview: true },
}
export function defaultLayout(screen: Screen): Layout {
  return screen === 'wide' ? presets.Balanced : { ...presets.Balanced, recent: 0, trend: false, preview: false }
}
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
const defaults: Preferences = { layouts: {}, enabled: {}, packs: [], bpm: 80, seconds: 20, average: 25 }
let preferences: Preferences
export function clearWorkshop() {
  preferences = defaults
  listeners.forEach(fn => fn())
  localStorage.removeItem(key)
  for (const event of EVENTS) localStorage.removeItem('cadence:reviews:' + event.id)
}
export const useWorkshop = () => useSyncExternalStore(subscribe, () =>
  preferences ??= read<Preferences>(key, defaults))
export function configure(change: Partial<Preferences>) {
  preferences = { ...preferences, ...change }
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
