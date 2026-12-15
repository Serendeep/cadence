import { expect, test } from 'vitest'
import { clockSteps } from './clock'
import { makeBackup, parseImport, solveFields, toCstimer } from './importExport'
import { blindAccuracy, blindPhases, moveScore, moveStats, parseSolution, solvesScramble } from './puzzleTiming'
import { initialTimer, timerReducer } from './timerMachine'
import type { Solve } from './types'

const session = { id: 1, name: 'FMC', order: 0, created: 0, event: '333fm' }
const old: Solve = { sessionId: 1, event: session.event, time: 60000, penalty: 'ok', scramble: 'U R', date: 1000 }
const fmc = { ...old, solution: "R' U'" }
const blind = { ...old, event: '333bf', splits: [20000, 60000] }

test('face and wide half turns each cost one, rotations cost zero', async () => {
  expect(parseSolution("  Rw2\nU' x2 y z' ")).toEqual({ solution: "Rw2 U' x2 y z'", count: 2 })
  expect(parseSolution("Rw2' U2' x2'")).toEqual({ solution: 'Rw2 U2 x2', count: 2 })
  for (const bad of ['', 'x y', 'R3', 'R2x', "U''", 'R (U)2', 'R XY', 'R '.repeat(1001)]) expect(parseSolution(bad)).toBeNull()
  expect(await solvesScramble('U R', "R' U' x")).toBe(true)
  expect(await solvesScramble('U R', 'R U')).toBe(false)
})

test('old durations never become move scores and DNF invalidates a mean of three', () => {
  expect(moveScore(old)).toBeNull()
  expect(moveStats([old, fmc, { ...fmc, solution: 'B' }, { ...fmc, penalty: 'dnf' }]))
    .toEqual({ best: 1, mean: 1.5, mo3: Infinity })
})

test('blind timing skips inspection, records one split, then stops or cancels', () => {
  const cfg = { holdMs: 0, inspection: true, blind: true }
  const ready = timerReducer(initialTimer, { type: 'press', at: 0 }, cfg)
  const memo = timerReducer(ready, { type: 'release', at: 1000 }, cfg)
  const execution = timerReducer(memo, { type: 'press', at: 21000 }, cfg)
  expect(timerReducer(execution, { type: 'release', at: 21100 }, cfg)).toBe(execution)
  expect(timerReducer(execution, { type: 'cancel' }, cfg)).toEqual(initialTimer)
  expect(timerReducer(execution, { type: 'press', at: 61000 }, cfg))
    .toEqual({ phase: 'stopped', result: { penalty: 'ok', time: 60000, splits: blind.splits } })
  expect(blindPhases(blind)).toEqual({ memo: 20000, execution: 40000 })
  expect(blindPhases({ ...blind, splits: [70000, 60000] })).toBeNull()
  expect(blindAccuracy([old, blind, { ...blind, event: '444bf', penalty: 'dnf' }])).toBe(50)
})

test('Clock turns move linked hands on both sides and y2 swaps faces', async () => {
  const [, first, flipped, final] = await clockSteps('UR1+ y2 ALL2-')
  expect(first.dials.slice(0, 9)).toEqual([0, 1, 1, 0, 1, 1, 0, 0, 0])
  expect(flipped.flipped).toBe(true)
  expect(flipped.dials[0]).toBe(11)
  expect(final.dials[0]).toBe(9)
  await expect(clockSteps('ALL8+')).rejects.toThrow()
})

test('backups and sync keep solutions, malformed extras leave legacy rows usable', () => {
  expect(solveFields(fmc)?.solution).toBe(fmc.solution)
  expect(solveFields({ ...fmc, solution: '<bad>' })?.solution).toBeUndefined()
  const restored = parseImport(JSON.stringify(makeBackup([session], [old, fmc])))
  expect(restored.solves.map(s => s.solution)).toEqual([undefined, fmc.solution])
  const exported = parseImport(JSON.stringify(toCstimer([session], [fmc])))
  expect(exported.solves[0].comment).toContain(fmc.solution)
  const bld = parseImport(JSON.stringify(toCstimer([{ ...session, event: blind.event }], [blind])))
  expect(bld.solves[0].splits).toEqual(blind.splits)
})
