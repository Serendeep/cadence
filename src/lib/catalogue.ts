import { limit } from './extensions'
import type { Pack } from './lessons'

const files = import.meta.glob<string>('../catalogue/{interactive,packs}/*.json', { query: '?raw', import: 'default', eager: true })
export const catalogue = Object.entries(files).map(([file, raw]) => ({
  path: file.slice('../catalogue/'.length), raw, pack: JSON.parse(raw) as Pack,
}))

export async function fetchUpdate(current: Pack, signal: AbortSignal) {
  const entry = catalogue.find(e => e.pack.id === current.id)
  if (!entry) throw Error('Unknown source.')
  const raw = await downloadJSON('https://raw.githubusercontent.com/Serendeep/cadence-extensions/main/' + entry.path, signal)
  const { validatePack } = await import('./packMoves')
  const next = await validatePack(raw, signal)
  signal.throwIfAborted()
  if (next.id !== current.id) throw Error('Unexpected extension.')
  return next
}

export function extensionURL(input: string) {
  const url = new URL(input)
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw Error('Use a public HTTPS file link without credentials, query parameters or fragments.')
  const github = url.hostname === 'github.com' && url.pathname.match(/^\/([^/]+\/[^/]+)\/blob\/(.+\/.+)$/)
  if (github) return 'https://raw.githubusercontent.com/' + github[1] + '/' + github[2]
  return url.href
}

export async function downloadJSON(input: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(10000)
  const response = await fetch(extensionURL(input), {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store',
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
  signal?.throwIfAborted()
  return new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length))
}

export function updateStatus(current: Pack, next: Pack) {
  if (current.event !== next.event || current.version !== next.version) return 'review'
  return JSON.stringify(current) === JSON.stringify(next) ? 'same' : 'update'
}
