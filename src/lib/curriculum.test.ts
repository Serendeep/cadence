import { expect, it } from 'vitest'
import { puzzles } from 'cubing/puzzles'
import { EVENTS, twistyPuzzle } from './events'
import { curriculum } from './curriculum'
import { startingMoves, validatePack } from './packMoves'
import { lessons } from './lessons'

for (const { id } of EVENTS) it('plays each chapter and preserves review IDs for ' + id, async () => {
  const paths = curriculum(id)
  const items = paths.flatMap(path => path.items)
  const ids = items.map(item => item.id)
  expect(paths.length).toBeGreaterThan(1)
  expect(new Set(ids).size).toBe(items.length)
  expect(ids).toEqual(expect.arrayContaining(lessons(id).map(item => item.id)))
  const solved = (await puzzles[twistyPuzzle(id)].kpuzzle()).defaultPattern()
  await validatePack(JSON.stringify({ version: 2, id: 'check', event: id, title: 'Check', lessons: items }))
  for (const item of items) {
    const start = solved.applyAlg(startingMoves(item)!)
    expect(start.isIdentical(solved), item.title).toBe(false)
    expect(start.applyAlg(item.alg!).isIdentical(solved)).toBe(true)
  }
})

it('isolates the Square-1 swap without twisting the equator', async () => {
  const item = curriculum('sq1').flatMap(p => p.items).find(l => l.id === 'parity')!
  const solved = (await puzzles.square1.kpuzzle()).defaultPattern()
  const start = solved.applyAlg(startingMoves(item)!)
  expect(start.patternData.WEDGES.pieces.filter((piece, i) => piece !== i)).toEqual([8, 2])
  expect(start.patternData.EQUATOR).toEqual(solved.patternData.EQUATOR)
})

it('leaves edges alone during the blind corner cycle', async () => {
  const item = curriculum('333bf').flatMap(p => p.items).find(l => l.id === 'commutators')!
  const solved = (await puzzles['3x3x3'].kpuzzle()).defaultPattern()
  const start = solved.applyAlg(startingMoves(item)!)
  expect(start.patternData.EDGES).toEqual(solved.patternData.EDGES)
  expect(start.patternData.CORNERS.pieces.filter((piece, i) => piece !== i)).toHaveLength(3)
})
