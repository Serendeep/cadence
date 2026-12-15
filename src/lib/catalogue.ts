import { limit } from './extensions'
import type { Pack } from './lessons'

const files = import.meta.glob<string>('../catalogue/{interactive,packs}/*.json', { query: '?raw', import: 'default', eager: true })
export const catalogue = Object.entries(files).map(([file, raw]) => ({
  path: file.slice('../catalogue/'.length), raw, pack: JSON.parse(raw) as Pack,
}))

export async function fetchUpdate(current: Pack, signal: AbortSignal) {
  const entry = catalogue.find(e => e.pack.id === current.id)
  if (!entry) throw Error('Unknown source.')
  const response = await fetch('https://raw.githubusercontent.com/Serendeep/cadence-extensions/main/' + entry.path, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]), credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store',
  })
  if (!response.ok || !response.body) throw Error('Download failed.')
  const reader = response.body.getReader()
  const buffer = new Uint8Array(limit)
  let length = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (length + value.length > limit) {
      await reader.cancel()
      throw Error('Download too large.')
    }
    buffer.set(value, length)
    length += value.length
  }
  signal.throwIfAborted()
  const { validatePack } = await import('./packMoves')
  const next = await validatePack(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0,length)), signal)
  signal.throwIfAborted()
  if (next.id !== current.id) throw Error('Unexpected extension.')
  return next
}

export function updateStatus(current: Pack, next: Pack) {
  if (current.event !== next.event || current.version !== next.version) return 'review'
  return JSON.stringify(current) === JSON.stringify(next) ? 'same' : 'update'
}
