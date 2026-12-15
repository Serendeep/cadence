import { describe, expect, it } from 'vitest'
import { Alg } from 'cubing/alg'
import { puzzles } from 'cubing/puzzles'
import { EVENTS, twistyPuzzle } from './events'
import { example, lessons, parsePack } from './lessons'
import { recordAttempt, enabled } from './workshop'

describe('Learn', () => {
  for (const { id } of EVENTS) it('provides playable lessons for ' + id, async () => {
    const puzzle = await puzzles[twistyPuzzle(id)].kpuzzle()
    const path = lessons(id)
    expect(path.length).toBeGreaterThan(1)
    expect(new Set(path.map(l => l.id)).size).toBe(path.length)
    for (const lesson of path) {
      const alg = new Alg(lesson.alg)
      const solved = puzzle.defaultPattern()
      const start = solved.applyAlg(alg.invert())
      expect(start.isIdentical(solved)).toBe(false)
      expect(start.applyAlg(alg).isIdentical(solved)).toBe(true)
    }
  })
  it('accepts plain lesson packs and rejects duplicates, unsupported puzzles and extra fields', () => {
    expect(parsePack(JSON.stringify(example))).toEqual(example)
    for (const patch of [{ event: 'abc' }, { version: 3 }, { script: '' }, { lessons: [...example.lessons,...example.lessons] }, { lessons: [{ ...example.lessons[0], alg: 'R' }] }, { id: '__proto__' }]) {
      expect(() => parsePack(JSON.stringify({ ...example, ...patch }))).toThrow()
    }
  })
  it('keeps notes and resets the review interval on a miss', () => {
    const first = recordAttempt({ note: 'pair' }, true, 0)
    const second = recordAttempt(first, true, 0)
    expect(second.due).toBe(2 * first.due!)
    expect(recordAttempt(second, false, 1)).toEqual({ tries: 3, streak: 0, due: 600001, note: 'pair' })
  })
  it('respects explicit puzzle overrides', () => {
    const prefs = { enabled: { all: { beat: true }, '222': { beat: false } } }
    expect(enabled(prefs,'222','beat')).toBe(false)
    expect(enabled(prefs,'333','beat')).toBe(true)
  })
})
