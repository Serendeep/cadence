import { describe, expect, it } from 'vitest'
import { arrange, defaultLayout, layoutKey, moveSlot, presets, slotOrder, validateLayout, type Layout } from './layouts'

describe('timer layouts', () => {
  it('keeps existing keys and isolates smart cube, puzzle and compact edits', () => {
    expect(layoutKey('333', 'wide')).toBe('333:wide')
    const keys = ['333', '333oh'].flatMap(event =>
      (['compact', 'wide'] as const).flatMap(screen => [layoutKey(event, screen), layoutKey(event, screen, true)]))
    expect(new Set(keys).size).toBe(8)
    expect(arrange(defaultLayout('compact'), true, false).after).toEqual(['extensions', 'averages', 'stats'])
    const clock = defaultLayout('compact', false, 'clock')
    expect(arrange(clock, true, false).after).toContain('preview')
    expect(arrange(clock, false, false).after).not.toContain('preview')
    expect(arrange(defaultLayout('wide', true), true, false).after).toEqual(['extensions', 'averages'])
  })

  it('honors old swaps and inherits preview and statistics until overridden', () => {
    const old = validateLayout({ recent: 5, trend: true, averages: false, swap: true })
    expect(arrange(old, true, true)).toEqual({ before: ['preview', 'trend'], after: ['recent', 'extensions'] })
    expect(arrange({ ...old, preview: false, stats: true }, true, true).before).toEqual(['trend', 'stats'])
  })

  it('moves across the clock and retains hidden positions when a widget returns', () => {
    const layout = presets.Balanced
    const order = moveSlot(slotOrder(layout), 'recent', 'timer')
    expect(arrange({ ...layout, order }, false, true).after[0]).toBe('recent')
    const moved = moveSlot(order, 'stats', 'recent')
    expect(arrange({ ...layout, order: moved, recent: 0 }, false, false).after).toEqual(['extensions', 'stats', 'trend', 'averages'])
    expect(arrange({ ...layout, order: moved }, false, false).after[2]).toBe('recent')
    expect(slotOrder(layout)[0]).toBe('recent')
  })

  it('round trips every preset and resized widgets through JSON', () => {
    for (const layout of Object.values(presets)) {
      const custom: Layout = { ...layout, order: slotOrder(layout), large: ['recent', 'stats'] }
      expect(validateLayout(JSON.parse(JSON.stringify(custom)))).toEqual(custom)
    }
    expect(arrange(presets.Minimal, true, true)).toEqual({ before: [], after: [] })
  })

  it('rejects invalid counts, incomplete orders, duplicates, unknown fields and tool preferences', () => {
    const order = slotOrder(presets.Detailed)
    for (const patch of [
      { recent: 100 }, { recent: '5' }, { trend: 1 }, { goals: null }, { order: [] },
      { order: ['clock', ...order.slice(1)] }, { order: ['timer', ...order.slice(1)] },
      { large: ['timer'] }, { large: ['stats', 'stats'] }, { large: 'stats' },
      { enabled: {} }, { packs: [] }, { layouts: {} }, JSON.parse('{"__proto__":{}}'),
    ]) expect(() => validateLayout({ ...presets.Detailed, ...patch })).toThrow()
    for (const value of [null, [], {}, 'bad']) expect(() => validateLayout(value)).toThrow()
  })
})
