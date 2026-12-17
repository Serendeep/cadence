import { invertAlg } from './cube'

export const pairCases = [
  ["R U R'", 'Right insertion'],
  ["L' U' L", 'Left insertion'],
  ["F' U' F", 'Front insertion · right'],
  ["F U F'", 'Front insertion · left'],
  ["R U' R' U R U' R'", 'Pair and insert · right'],
  ["L' U L U' L' U L", 'Pair and insert · left'],
].map(([alg, title], i) => ({ id: 'pair-' + i, title, alg, setup: invertAlg(alg) }))

export function nextPair(previous?: string) {
  const available = pairCases.filter(item => item.id !== previous)
  return available[Math.floor(Math.random() * available.length)]
}

export interface PairResult { recognition: number; execution: number; clean: boolean }

export function pairStats(results: PairResult[]) {
  const clean = results.filter(r => r.clean)
  const average = (field: 'recognition' | 'execution') => clean.length
    ? Math.round(clean.reduce((sum, r) => sum + r[field], 0) / clean.length) : null
  return { clean: clean.length, recognition: average('recognition'), execution: average('execution') }
}

export const standardLetters = 'ABCDEFGHIJKLMNOPQRSTUVWX'
export const validLetters = (value: unknown) => typeof value === 'string' && /^[A-Z]{24}$/.test(value) && new Set(value).size === 24
export const memoFaces = ['U', 'L', 'F', 'R', 'B', 'D'] as const
export const memoSlots = { corners: [0, 2, 8, 6], edges: [1, 5, 7, 3] }
export type MemoPart = keyof typeof memoSlots

export function memoTargets(count: number) {
  const options = Array.from({ length: 24 }, (_, i) => i)
  return Array.from({ length: count }, () => options.splice(Math.floor(Math.random() * options.length), 1)[0])
}

export function recall(letters: string, targets: number[], input: string) {
  const expected = targets.map(i => letters[i]).join('')
  const actual = input.toUpperCase().replace(/\s/g, '')
  const correct = targets.filter((_, i) => expected[i] === actual[i]).length
  return { expected, actual, correct, clean: actual === expected }
}
