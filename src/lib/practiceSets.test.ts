import { expect, it } from 'vitest'
import { applyAlg, crossSolved, isSolved, solvedCube } from './cube'
import { memoTargets, nextPair, pairCases, pairStats, recall, standardLetters, validLetters } from './practiceSets'

it('preserves the cross and three slots and returns each pair to solved', () => {
  for (const item of pairCases) {
    const state = applyAlg(solvedCube(), item.setup)
    expect(crossSolved(state, 'D')).toBe(true)
    const slots = [[-1,-1], [-1,1], [1,-1], [1,1]]
    const intact = slots.filter(([x, z]) => isSolved(state.filter(s => s.p[0] === x && s.p[1] <= 0 && s.p[2] === z)))
    expect(intact).toHaveLength(3)
    const result = applyAlg(state, item.alg)
    expect(isSolved(result)).toBe(true)
    expect(nextPair(item.id).id).not.toBe(item.id)
  }
})
it('counts misses but excludes them from both split averages', () => {
  expect(pairStats([{ clean: false, recognition: 90, execution: 200 }, { clean: true, recognition: 520, execution: 880 }]))
    .toEqual({ clean: 1, recognition: 520, execution: 880 })
  expect(pairStats([]).execution).toBeNull()
})
it('uses the saved scheme and scores by target position', () => {
  expect(new Set(memoTargets(8)).size).toBe(8)
  expect(validLetters(standardLetters)).toBe(true)
  expect(validLetters('A'.repeat(24))).toBe(false)
  expect(recall(standardLetters, [1, 0, 3, 2], 'ba dc').clean).toBe(true)
  expect(recall(standardLetters, [1, 0, 3, 2], 'BADX').correct).toBe(3)
})
