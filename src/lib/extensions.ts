import { eventById, PACK_EVENTS } from './events'
import type { Pack } from './lessons'

interface Manifest {
  version: 1
  id: string
  title: string
}
export interface ThemePack extends Manifest {
  kind: 'theme'
  base: 'graphite' | 'paper'
  accent: string
}
export type PuzzlePack = Manifest & {
  kind: 'puzzle'
  event: string
} & ({ scrambles: string[]; generator?: never } | { generator: true; scrambles?: never })
export type Extra = ThemePack | PuzzlePack
export type Extension = Pack | Extra
export const limit = 65536

export function permission(item: Extension) {
  if ('lessons' in item) return (item.version === 1 ? 'Add lessons' : 'Add lessons and play moves') + ' · ' + eventById(item.event).name
  if (item.kind === 'puzzle' && item.generator) return 'Generate scrambles locally · ' + eventById(item.event).name
  return item.kind === 'theme' ? 'Change the base theme and accent' : 'Supply practice scrambles · ' + eventById(item.event).name
}

export function accentInk(hex: string) {
  const [r,g,b] = [1,3,5].map(i => {
    const n = parseInt(hex.slice(i,i+2),16) / 255
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4
  })
  return 0.2126*r + 0.7152*g + 0.0722*b > 0.179 ? '#000000' : '#ffffff'
}

export async function validateExtension(raw: string): Promise<Extension> {
  if (new TextEncoder().encode(raw).length > limit) throw Error('Use a pack under 64 KB.')
  const item = JSON.parse(raw)
  if (!Object.hasOwn(item ?? {}, 'kind')) return (await import('./packMoves')).validatePack(raw)
  const theme = item.kind === 'theme'
  const allowed = ['version','id','title','kind', ...(theme ? ['base','accent'] : ['event', item.generator === true ? 'generator' : 'scrambles'])]
  if (item.version !== 1 || typeof item.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(item.id) ||
      typeof item.title !== 'string' || !item.title.trim() || item.title.length > 60 ||
      Object.keys(item).some(k => !allowed.includes(k))) throw Error('Check the extension format against the example.')
  if (theme) {
    if (!['graphite','paper'].includes(item.base) || typeof item.accent !== 'string' || !/^#[a-f0-9]{6}$/i.test(item.accent) ||
        accentInk(item.accent) !== (item.base === 'graphite' ? '#000000' : '#ffffff'))
      throw Error('Use a light hex accent on graphite or a dark one on paper.')
  } else if (item.generator === true && item.kind === 'puzzle') {
    if (!PACK_EVENTS.some(e => e.id === item.event)) throw Error('Choose a supported puzzle generator.')
  } else {
    if (item.kind !== 'puzzle' || !Array.isArray(item.scrambles) || !item.scrambles.length || item.scrambles.length > 32 ||
        item.scrambles.some((s: unknown) => typeof s !== 'string' || !s.trim())) throw Error('Use 1 to 32 scrambles.')
    const { validatePack } = await import('./packMoves')
    await validatePack(JSON.stringify({
      version: 2, id: item.id, title: item.title, event: item.event,
      lessons: item.scrambles.map((setup: string, i: number) => ({ id: String(i), title: 'Scramble ' + (i+1), setup, steps: ['Solve'] })),
    }))
  }
  return item
}
