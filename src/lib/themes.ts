import type { ThemePack } from './extensions'
import type { Face } from './cube'

export const stickers: Record<Face, string> = {
  U: '#f5f5f5', D: '#f4d23a', F: '#2fa84f', B: '#2f6fd6', R: '#d8343a', L: '#f08a24',
}
export const fonts = { Sans: 'var(--sans)', Mono: 'var(--mono)', System: 'system-ui, sans-serif' }
export interface Design {
  background: string
  surface: string
  text: string
  font: keyof typeof fonts
  weight: number
  scale: number
  stickers: Record<Face, string>
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const n = parseInt(hex.slice(i, i + 2), 16) / 255
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string) {
  const x = luminance(a) + 0.05, y = luminance(b) + 0.05
  return Math.max(x, y) / Math.min(x, y)
}

export const accentInk = (hex: string) => luminance(hex) > 0.179 ? '#000000' : '#ffffff'
const hex = (v: unknown) => typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v)

export function themeIssue(theme: ThemePack) {
  const { base, accent, design } = theme
  if (!['graphite', 'paper'].includes(base) || !hex(accent) ||
      accentInk(accent) !== (base === 'graphite' ? '#000000' : '#ffffff'))
    return 'Use a light accent on graphite or a dark one on paper.'
  if (design === undefined) return
  if (!design || typeof design !== 'object' || Object.keys(design).length !== 7 ||
      ![design.background, design.surface, design.text].every(hex) ||
      typeof design.font !== 'string' || !Object.hasOwn(fonts, design.font) ||
      !Number.isInteger(design.weight) || design.weight < 300 || design.weight > 700 ||
      !Number.isInteger(design.scale) || design.scale < 70 || design.scale > 115 ||
      !design.stickers || Object.keys(design.stickers).length !== 6 ||
      !Object.keys(stickers).every(face => hex(design.stickers[face as Face]))) return 'Check the theme colours and timer settings.'
  for (const bg of [design.background, design.surface]) {
    if (accentInk(bg) === accentInk(accent)) return 'Choose a background and surface that match the base.'
    if (contrast(bg, design.text) < 4.5) return 'Text needs at least 4.5:1 contrast on both surfaces.'
    if (contrast(bg, accent) < 3) return 'Accent needs at least 3:1 contrast on both surfaces.'
  }
}

export function themeVariables(theme: ThemePack) {
  const vars: Record<string, string> = { '--acc': theme.accent, '--acc-ink': accentInk(theme.accent) }
  const d = theme.design
  if (!d) return vars
  const mix = (percent: number) => 'color-mix(in srgb, var(--fg) ' + percent + '%, var(--bg))'
  Object.assign(vars, {
    '--bg': d.background, '--surface': d.surface, '--raised': d.surface, '--fg': d.text,
    '--line': mix(18), '--dim': mix(78), '--faint': mix(72),
    '--timer-font': fonts[d.font], '--timer-weight': String(d.weight), '--timer-scale': String(d.scale / 100),
  })
  for (const [face, colour] of Object.entries(d.stickers)) vars['--sticker-' + face] = colour
  return vars
}
