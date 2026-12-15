import { solveGuides } from './solveGuides'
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

it('isolates the flipped wings and opposite pair swap on 4x4', async () => {
  const solved = (await puzzles['4x4x4'].kpuzzle()).defaultPattern()
  const items = curriculum('444').flatMap(p => p.items)
  for (const [id, indices] of [['oll-parity', [2, 8]], ['parity', [0, 2, 8, 16]]] as const) {
    const start = solved.applyAlg(startingMoves(items.find(l => l.id === id)!)!)
    expect(start.patternData.CORNERS).toEqual(solved.patternData.CORNERS)
    expect(start.patternData.EDGES.pieces.flatMap((p, i) => p === i ? [] : [i])).toEqual(indices)
  }
})

it('restores every Skewb corner during the last centre cycle', async () => {
  const solved = (await puzzles.skewb.kpuzzle()).defaultPattern()
  const item = curriculum('skewb').flatMap(p => p.items).find(l => l.id === 'sarah-centres')!
  const start = solved.applyAlg(startingMoves(item)!)
  expect(start.patternData.CORNERS).toEqual(solved.patternData.CORNERS)
  expect(start.patternData.CENTERS.pieces.filter((piece, i) => piece !== i)).toHaveLength(3)
})

for (const event of ['444bf', '555bf']) it('isolates centre and wing cycles on ' + event, async () => {
  const solved = (await puzzles[twistyPuzzle(event)].kpuzzle()).defaultPattern()
  const items = curriculum(event).flatMap(p => p.items)
  for (const [id, orbit] of [['centre-cycle', event === '444bf' ? 'CENTERS' : 'CENTERS2'], ['wing-cycle', 'EDGES']]) {
    const start = solved.applyAlg(startingMoves(items.find(l => l.id === id)!)!)
    for (const [name, data] of Object.entries(start.patternData)) {
      if (name === orbit) expect(data.pieces.filter((piece, i) => piece !== solved.patternData[name].pieces[i])).toHaveLength(3)
      else expect(data).toEqual(solved.patternData[name])
    }
  }
})

it('includes a solving walkthrough for each standard event', () => {
  for (const { id } of EVENTS) expect(solveGuides[id]?.length, id).toBeGreaterThan(1)
})
