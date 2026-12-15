import { describe, expect, it } from 'vitest'
import { puzzles } from 'cubing/puzzles'
import { FACES, splitAlg } from './cube'
import { checkCross, planCross } from './crossPlanner'

describe('cross planner', () => {
  it('recognises solved crosses and counts a half turn once', () => {
    expect(planCross('U', 'D')).toEqual([''])
    expect(planCross('D2', 'D')[0]).toBe('D2')
    expect(splitAlg(planCross('R L2 F', 'D')[0])).toHaveLength(3)
  })

  it('rejects unsupported notation instead of replaying a different scramble', () => {
    expect(() => planCross('R M U', 'U')).toThrow('face turns')
    expect(() => planCross('R '.repeat(101), 'U')).toThrow('100')
  })

  for (const face of FACES) it('solves all four aligned edges on ' + face + ' with different openings', async () => {
    const scramble = "U R' B2 U' R F2 D L F' U2 L2 B L' F U2 D2 F R2 D' B2"
    // Check against the independent puzzle model used for playback. The four
    // positions that move on a face turn are exactly the edges of its cross.
    const solved = (await puzzles['3x3x3'].kpuzzle()).defaultPattern()
    const moved = solved.applyAlg(face).patternData.EDGES.pieces
    const start = solved.applyAlg(scramble)
    const plans = planCross(scramble, face)
    expect(plans.length).toBeGreaterThan(1)
    expect(new Set(plans.map(p => splitAlg(p)[0])).size).toBe(plans.length)
    const shortest = splitAlg(plans[0]).length
    expect(shortest).toBeLessThanOrEqual(8)
    for (const plan of plans) {
      const edges = start.applyAlg(plan).patternData.EDGES
      moved.forEach((piece, i) => {
        if (piece !== i) {
          expect(edges.pieces[i]).toBe(i)
          expect(edges.orientation[i]).toBe(0)
        }
      })
      expect(splitAlg(plan).length).toBeGreaterThanOrEqual(shortest)
      expect(splitAlg(plan).length).toBeLessThanOrEqual(shortest + 1)
    }
  })
})

it('checks alignment, half turns and alternate plans on every cross colour', () => {
  for (const face of FACES) {
    for (const plan of planCross("F2 U L' R", face)) {
      expect(checkCross("F2 U L' R", face, plan).solved).toBe(true)
    }
  }
  expect(checkCross('U2', 'U', 'U')).toMatchObject({ solved: false })
  expect(checkCross('U2', 'U', "U2'")).toMatchObject({ solved: true, count: 1 })
  expect(() => checkCross('U', 'U', 'M')).toThrow('face turns')
})
