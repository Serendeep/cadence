import { configure, getWorkshop } from './workshop'
import type { Extension } from './extensions'
import type { Pack } from './lessons'
import { toast } from './toast'

export const learnLink = (pack: Pack) => '#/learn?event=' + pack.event + '&pack=' + pack.id

export function download(pack: Extension) {
  downloadJSONFile(pack.id + '.json', pack)
}

export function downloadJSONFile(filename: string, value: unknown) {
  const link = document.createElement('a')
  link.download = filename
  link.href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function install(item: Extension, community = false) {
  const p = getWorkshop()
  const items = [...p.packs, ...p.extras]
  if (items.some(x => x.id === item.id)) throw Error('Remove the existing pack with this ID first.')
  if (items.length >= 32) throw Error('Remove a pack before adding another. The limit is 32.')
  if ('lessons' in item) {
    configure({ packs: [...p.packs, item], community: community ? [...p.community, item.id] : p.community })
    toast('Added ' + item.title, { label: 'Open Learn', run: () => location.assign(learnLink(item)) })
  } else configure({ extras: [...p.extras, item] })
}

export function remove(item: Extension) {
  const p = getWorkshop()
  configure({
    packs: p.packs.filter(x => x.id !== item.id),
    extras: p.extras.filter(x => x.id !== item.id),
    community: p.community.filter(id => id !== item.id),
    hiddenPacks: p.hiddenPacks?.filter(id => id !== item.id),
    themes: Object.fromEntries(Object.entries(p.themes ?? {}).filter(([, id]) => id !== item.id)),
    themePack: p.themePack === item.id ? undefined : p.themePack,
    practice: p.practice?.id === item.id ? undefined : p.practice,
  })
}
