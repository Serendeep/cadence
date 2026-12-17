import { themeIssue, type Design } from './themes'
export { accentInk } from './themes'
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
  design?: Design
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
  if (item.kind === 'theme') return item.design ? 'Change colours, timer typography and 3×3 net' : 'Change the base theme and accent'
  return 'Supply practice scrambles · ' + eventById(item.event).name
}

export async function validateExtension(raw: string): Promise<Extension> {
  if (new TextEncoder().encode(raw).length > limit) throw Error('Use a pack under 64 KB.')
  const item = JSON.parse(raw)
  if (!Object.hasOwn(item ?? {}, 'kind')) return (await import('./packMoves')).validatePack(raw)
  const theme = item.kind === 'theme'
  const allowed = ['version','id','title','kind', ...(theme ? ['base','accent','design'] : ['event', item.generator === true ? 'generator' : 'scrambles'])]
  if (item.version !== 1 || typeof item.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(item.id) ||
      typeof item.title !== 'string' || !item.title.trim() || item.title.length > 60 ||
      Object.keys(item).some(k => !allowed.includes(k))) throw Error('Check the extension format against the example.')
  if (theme) {
    const issue = themeIssue(item)
    if (issue) throw Error(issue)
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
