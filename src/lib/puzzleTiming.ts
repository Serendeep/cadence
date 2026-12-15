import { isBlind } from './events'
import { mean, meanOf } from './stats'
import { DNF } from './time'
import type { Solve } from './types'

export const solutionLimit = 2000

/** Outer block turns. A wide turn counts once and a rotation costs nothing. */
export function parseSolution(text: string) {
  if (text.length > solutionLimit || !text.trim()) return null
  // cubing.js writes an inverted half turn as R2'. Both directions give the same position.
  const tokens = text.trim().split(/\s+/).map(token => token.replace(/2'$/, '2'))
  let count = 0
  for (const token of tokens) {
    if (/^[xyz][2']?$/.test(token)) continue
    if (!/^[URFDLB]w?[2']?$/.test(token)) return null
    count++
  }
  return count ? { solution: tokens.join(' '), count } : null
}

export async function solvesScramble(scramble: string, solution: string) {
  const { puzzles } = await import('cubing/puzzles')
  const cube = await puzzles['3x3x3'].kpuzzle()
  return cube.defaultPattern().applyAlg(scramble).applyAlg(solution)
    .experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true })
}

export function moveScore(s: Solve) {
  if (s.event !== '333fm' || !s.solution) return null
  const parsed = parseSolution(s.solution)
  if (!parsed) return null
  return s.penalty === 'dnf' ? DNF : parsed.count
}

export function moveStats(solves: readonly Solve[]) {
  const scores = solves.map(moveScore).filter(s => s != null)
  const best = scores.reduce((a, b) => Math.min(a, b), DNF)
  return { best: best === DNF ? null : best, mean: mean(scores), mo3: meanOf(scores, 3) }
}

export function blindPhases(s: Solve) {
  if (!isBlind(s.event) || s.splits?.length !== 2) return null
  const [memo, end] = s.splits
  if (memo <= 0 || memo >= end || end !== s.time) return null
  return { memo, execution: end - memo }
}

export function blindAccuracy(solves: readonly Solve[]) {
  const attempts = solves.filter(s => isBlind(s.event))
  const successes = attempts.filter(s => s.penalty !== 'dnf').length
  return attempts.length ? Math.round(100 * successes / attempts.length) : null
}

export function moveLabel(solve: Solve) {
  const count = moveScore(solve)
  return count === DNF ? 'DNF' : count == null ? 'No count' : String(count)
}
