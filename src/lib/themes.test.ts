import { expect, it } from 'vitest'
import { contrast, stickers, themeVariables } from './themes'
import { validateExtension, type ThemePack } from './extensions'

const theme: ThemePack = {
  kind: 'theme', version: 1, title: 'Ocean', id: 'ocean', base: 'graphite', accent: '#aabbff',
  design: { background: '#101020', surface: '#202030', text: '#ffffff', font: 'Mono', weight: 600, scale: 90, stickers },
}

it('round trips a theme using only known CSS variables and fonts', async () => {
  expect(contrast('#000000', '#ffffff')).toBe(21)
  expect(await validateExtension(JSON.stringify(theme))).toEqual(theme)
  expect(themeVariables(theme)).toMatchObject({ '--bg': '#101020', '--timer-font': 'var(--mono)', '--timer-scale': '0.9', '--sticker-F': stickers.F })
})

it('rejects low contrast, invalid faces, CSS injection and unsupported typography', async () => {
  for (const patch of [
    { text: '#282828' }, { surface: '#ffffff' }, { font: 'url(https://example.org)' }, { weight: 710 },
    { scale: 150 }, { script: 'x' }, { stickers: { ...stickers, U: 'url(x)' } }, { stickers: { U: '#ffffff' } },
  ]) await expect(validateExtension(JSON.stringify({ ...theme, design: { ...theme.design, ...patch } }))).rejects.toThrow()
})
