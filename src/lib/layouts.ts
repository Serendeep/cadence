export const widgets = {
  recent: 'Recent solves', goals: 'Goal', extensions: 'Extensions',
  preview: 'Scramble preview', trend: 'Trend', averages: 'Averages', stats: 'Statistics',
}
export type Widget = keyof typeof widgets
export type Slot = Widget | 'timer'
export type Screen = 'wide' | 'compact'
export type Layout = {
  recent: number
  trend: boolean
  averages: boolean
  swap: boolean
  preview?: boolean
  stats?: boolean
  goals?: boolean
  extensions?: boolean
  order?: Slot[]
  large?: Widget[]
}

export const presets: Record<string, Layout> = {
  Minimal: { recent: 0, averages: false, trend: false, swap: false, preview: false, extensions: false },
  Balanced: { recent: 10, averages: true, trend: true, swap: false },
  Detailed: { recent: 12, averages: true, trend: true, swap: false, preview: true, goals: true },
}
export function defaultLayout(screen: Screen, smart = false, event?: string): Layout {
  if (smart) return { ...presets.Balanced, recent: 0, trend: false, preview: false, stats: false }
  if (screen === 'wide') return presets.Balanced
  return { ...presets.Balanced, recent: 0, trend: false, preview: event === 'clock' ? undefined : false }
}

export function layoutKey(event: string, screen: Screen, smart = false) {
  return event + ':' + screen + (smart ? ':smart' : '')
}

const left: Widget[] = ['recent', 'goals', 'extensions']
const right: Widget[] = ['preview', 'trend', 'averages', 'stats']
export function slotOrder(layout: Layout): Slot[] {
  return layout.order ?? (layout.swap ? [...right, 'timer', ...left] : [...left, 'timer', ...right])
}

export function visible(layout: Layout, widget: Widget, preview: boolean) {
  switch (widget) {
    case 'recent': return layout.recent > 0
    case 'stats': return layout.stats ?? layout.averages
    case 'preview': return layout.preview ?? preview
    case 'extensions': return layout.extensions ?? true
    default: return !!layout[widget]
  }
}

export function moveSlot(order: Slot[], source: Slot, target: Slot) {
  const next = order.filter(slot => slot !== source)
  next.splice(order.indexOf(target), 0, source)
  return next
}

const required = ['trend', 'averages', 'swap']
const optional = ['preview', 'stats', 'goals', 'extensions']
const fields = [...required, ...optional, 'recent', 'order', 'large']
const slots = slotOrder(presets.Balanced)
function validSlots(value: unknown, order: boolean) {
  return Array.isArray(value) && value.length <= slots.length &&
    (!order || value.length === slots.length) && new Set(value).size === value.length &&
    value.every(slot => slots.includes(slot) && (order || slot !== 'timer'))
}

/** Accept only layout data. A file cannot choose a destination or change tool settings. */
export function validateLayout(value: unknown): Layout {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Expected a layout object.')
  const record = value as Record<string, unknown>
  if (Object.keys(record).some(key => !fields.includes(key)) ||
      ![0, 5, 10, 12].includes(record.recent as number) ||
      required.some(key => typeof record[key] !== 'boolean') ||
      optional.some(key => key in record && typeof record[key] !== 'boolean') ||
      ('order' in record && !validSlots(record.order, true)) ||
      ('large' in record && !validSlots(record.large, false))) {
    throw Error('Invalid layout. Choose a Cadence layout file or paste a shared layout.')
  }
  return value as Layout
}

export function arrange(layout: Layout, preview: boolean, sides: boolean) {
  const order = slotOrder(layout)
  const shown = order.filter((slot): slot is Widget => slot !== 'timer' && visible(layout, slot, preview))
  const split = sides ? order.indexOf('timer') : 0
  return {
    before: shown.filter(slot => order.indexOf(slot) < split),
    after: shown.filter(slot => order.indexOf(slot) >= split),
  }
}
