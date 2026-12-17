import { PLL_CASES, OLL_CASES } from './algorithmCases'
export { PLL_CASES, PLL_NAMES, OLL_CASES, OLL_NAMES, OLL_GROUPS } from './algorithmCases'
import { Alg } from 'cubing/alg'
import { KPattern, type KPatternData } from 'cubing/kpuzzle'
import { cube3x3x3 } from 'cubing/puzzles'
import { experimentalSolve3x3x3IgnoringCenters } from 'cubing/search'
import type { DrillKind } from './types'

export const DRILL_NAMES: Record<DrillKind, string> = { f2l: 'F2L', lsll: 'Last slot', oll: 'OLL', pll: 'PLL' }

/** The cases a drill kind can narrow to, if any. */
export const DRILL_CASES: Partial<Record<DrillKind, Record<string, string>>> = { oll: OLL_CASES, pll: PLL_CASES }

// cubing.js 3x3x3 slots: edges 0-3 U layer, 4-7 D layer, 8 FR, 9-11 other middle edges; corners 0-3 U, 4 DRF, 5-7 other D
const LL = [0, 1, 2, 3]
const FREE: Record<DrillKind, { edges: number[]; corners: number[]; orient: boolean }> = {
  f2l: { edges: [...LL, 8, 9, 10, 11], corners: [0, 1, 2, 3, 4, 5, 6, 7], orient: true },
  lsll: { edges: [...LL, 8], corners: [...LL, 4], orient: true },
  oll: { edges: LL, corners: LL, orient: true },
  pll: { edges: LL, corners: LL, orient: false },
}
const AUF = ['', 'U', "U'", 'U2']
// drills keep the cross on D, where the solver holds it; in WCA orientation (white on U) that is every move mirrored by x2
const X2: Record<string, string> = { U: 'D', D: 'U', F: 'B', B: 'F', R: 'R', L: 'L' }

const pick = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]
const zeros = (n: number) => new Array<number>(n).fill(0)

function shuffled<T>(xs: readonly T[]): T[] {
  const out = [...xs]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 0 for an even permutation, 1 for odd. */
export function parity(perm: readonly number[]): number {
  const seen = perm.map(() => false)
  let cycles = 0
  for (let i = 0; i < perm.length; i++) {
    if (seen[i]) continue
    cycles++
    for (let j = i; !seen[j]; j = perm[j]) seen[j] = true
  }
  return (perm.length - cycles) % 2
}

/** Random orientations for `n` pieces whose sum is 0 mod `mod`. */
function orientations(n: number, mod: number): number[] {
  const out = Array.from({ length: n - 1 }, () => Math.floor(Math.random() * mod))
  return [...out, (mod * n - out.reduce((a, b) => a + b, 0)) % mod]
}

function place(slots: readonly number[], size: number, pieces: readonly number[], twists: readonly number[]) {
  const perm = Array.from({ length: size }, (_, i) => i)
  const orient = zeros(size)
  slots.forEach((s, i) => {
    perm[s] = pieces[i]
    orient[s] = twists[i]
  })
  return { pieces: perm, orientation: orient }
}

/** A solvable state with only the drill's pieces scrambled. */
export function randomDrillData(kind: DrillKind): Pick<KPatternData, 'EDGES' | 'CORNERS'> {
  const { edges, corners, orient } = FREE[kind]
  const CORNERS = place(corners, 8, shuffled(corners), orient ? orientations(corners.length, 3) : zeros(corners.length))
  const free = shuffled(edges)
  // edge and corner permutation parity must match; swapping two free edges fixes it
  const odd = parity(place(edges, 12, free, zeros(edges.length)).pieces) !== parity(CORNERS.pieces)
  const ep = odd ? [free[1], free[0], ...free.slice(2)] : free
  const EDGES = place(edges, 12, ep, orient ? orientations(edges.length, 2) : zeros(edges.length))
  return { EDGES, CORNERS }
}

const moves = (alg: Alg) => alg.toString().split(/\s+/).filter(Boolean)

async function solveToScramble(pattern: KPattern): Promise<string | null> {
  const scramble = moves((await experimentalSolve3x3x3IgnoringCenters(pattern)).invert())
  // a state one turn from solved is an AUF, not a drill
  return scramble.length <= 1 ? null : scramble.map((m) => X2[m[0]] + m.slice(1).replace("2'", '2')).join(' ')
}

/** A scramble, in WCA orientation, that leaves the cube ready for the drill; `cases` narrows an OLL or PLL drill to those cases. */
export async function drillScramble(kind: DrillKind, cases?: readonly string[] | null): Promise<string> {
  const kp = await cube3x3x3.kpuzzle()
  const table = DRILL_CASES[kind]
  const known = table ? (cases ?? []).filter((c) => c in table) : []
  for (;;) {
    const pattern = table && known.length
      ? kp.defaultPattern().applyAlg(`${pick(AUF)} ${new Alg(table[pick(known)]).invert()} ${pick(AUF)}`)
      : new KPattern(kp, { ...kp.defaultPattern().patternData, ...randomDrillData(kind) })
    const scramble = await solveToScramble(pattern)
    if (scramble) return scramble
  }
}
