import { eventById } from './events'
import { extensionURL } from './catalogue'
import { limit, validateExtension, type Extension } from './extensions'

export interface LibraryEntry {
  release: string
  description: string
  screenshot?: string
  pack: Extension
}

export interface Library {
  version: 1
  name: string
  author: string
  profile?: string
  entries: LibraryEntry[]
}

export interface LibrarySource { url: string; raw: string }

export function libraryURL(input: string) {
  const url = new URL(extensionURL(input))
  const repo = url.hostname === 'github.com' && url.pathname.match(/^\/([^/]+\/[^/]+)\/?$/)
  return repo ? 'https://raw.githubusercontent.com/' + repo[1] + '/main/library.json' : url.href
}

function check(condition: unknown): asserts condition {
  if (!condition) throw Error('Check the library format, versions and unique extension IDs.')
}
const label = (v: unknown, length: number) => typeof v === 'string' && v.trim() && v.length <= length

export async function parseLibrary(raw: string, signal?: AbortSignal): Promise<Library> {
  check(new TextEncoder().encode(raw).length <= limit)
  const data = JSON.parse(raw)
  check(data?.version === 1 && label(data.name, 80) && label(data.author, 60))
  check(Object.keys(data).every(k => ['version', 'name', 'author', 'profile', 'entries'].includes(k)))
  if (data.profile !== undefined) {
    check(label(data.profile, 2048))
    data.profile = extensionURL(data.profile)
  }
  check(Array.isArray(data.entries) && data.entries.length > 0 && data.entries.length <= 32)
  const ids = new Set<string>()
  for (const entry of data.entries) {
    signal?.throwIfAborted()
    check(label(entry?.release, 24) && /^\d+\.\d+\.\d+$/.test(entry.release) && label(entry.description, 240))
    check(Object.keys(entry).every(k => ['release', 'description', 'screenshot', 'pack'].includes(k)))
    if (entry.screenshot !== undefined) {
      check(typeof entry.screenshot === 'string' && /^[a-zA-Z0-9_-]+\.(png|webp|jpg)$/.test(entry.screenshot))
    }
    entry.pack = await validateExtension(JSON.stringify(entry.pack))
    check(!ids.has(entry.pack.id))
    ids.add(entry.pack.id)
  }
  return data
}

export function matchesExtension(item: Extension, search: string, details = '') {
  const kind = 'kind' in item ? item.kind : 'lesson'
  const event = 'event' in item ? item.event + ' ' + eventById(item.event).name : ''
  return (item.title + ' ' + item.id + ' ' + kind + ' ' + event + ' ' + details).toLowerCase().includes(search.trim().toLowerCase().replaceAll('×', 'x'))
}
