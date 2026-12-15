import { expect, test } from 'vitest'
import { knownEvents } from './events'
import { drillProgress, practice } from './practice'
import type { Solve } from './types'

function attempt(event: string, day = 0): Solve {
  return { event, date: new Date(2026, 3, 10 + day, 12).getTime(), time: 10000, penalty: 'ok', sessionId: 1, scramble: '' }
}

test.each(knownEvents.filter(e => e.id !== '333fm'))('$id links to a real lesson only with enough evidence', ({ id }) => {
  const rows = Array.from({ length: 12 }, () => attempt(id))
  rows[0].penalty = rows[1].penalty = 'dnf'
  expect(practice(id, rows)?.suggestion).toBeUndefined()
  rows[2].penalty = 'dnf'
  expect(practice(id, rows.slice(0, 11))?.suggestion).toBeUndefined()
  const advice = practice(id, rows)?.suggestion
  expect(advice?.href).toContain(`#/learn?event=${id}&lesson=`)
  expect(advice?.evidence).toContain('9 of your last 12')
})

test('slow finishes use penalties, a strict threshold and only the last twelve attempts', () => {
  const rows = Array.from({ length: 13 }, () => attempt('222'))
  rows[0].time = 50000
  rows[1].penalty = 'dnf'
  rows[2].time = rows[3].time = 14000
  rows[4].penalty = '+2'
  expect(practice('222', rows)?.suggestion).toBeUndefined()
  rows[4].time++
  expect(practice('222', rows)?.suggestion?.evidence).toContain('3 of 11')
})

test('periods use local days, omit drills and other events, and separate blind accuracy and raw memo', () => {
  const rows = [-56, -55, -28, -27, 0].map(day => attempt('333bf', day))
  rows[3].penalty = 'dnf'
  rows[4].penalty = '+2'
  const result = practice('333bf', [...rows.map(s => ({ ...s, splits: [4000, 10000] })), attempt('333'), { ...attempt('333bf'), drill: 'pll' }])
  expect(result?.prior).toMatchObject({ attempts: 2, finished: 2 })
  expect(result?.recent).toMatchObject({ attempts: 2, finished: 1, memo: 4000, execution: 6000, mean: 12000 })
  expect(practice('333bf', [{ ...rows[4], splits: [10001, 10000] }])?.all.recorded).toBe(0)
})

test('blind failures still have a denominator and a practice goal', () => {
  const rows = Array.from({ length: 12 }, () => ({ ...attempt('444bf'), penalty: 'dnf' as const }))
  expect(practice('444bf', rows)).toMatchObject({ all: { finished: 0, mean: null }, suggestion: { href: '#/learn?event=444bf&lesson=recall' } })
})

test('FMC compares only explicit completed scores', () => {
  const row = attempt('333fm')
  const scored = (n: number) => ({ ...row, solution: 'x Rw2 ' + 'U '.repeat(n - 1) })
  const rows = [{ ...row, solution: 'R bad' }, { ...row, solution: 'y' }, ...[28, 29, 30, 33].map(scored)]
  expect(practice('333fm', rows)?.suggestion).toBeUndefined()
  const report = practice('333fm', [...rows, scored(35), row, { ...scored(5), penalty: 'dnf' }])
  expect(report?.all).toMatchObject({ best: 28, scored: 5, meanMoves: 31 })
  expect(report?.suggestion?.href).toBe('#/learn?event=333fm&lesson=cancel')
})

test('drill progress compares complete blocks of the same kind only', () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({ ...attempt('333'), drill: 'pll' as const, time: i < 5 ? 5000 : 4000 }))
  rows[8].penalty = 'dnf'
  expect(drillProgress('333', [...rows, attempt('333'), { ...rows[0], drill: 'oll' }])).toMatchObject([
    { kind: 'pll', latest: { finished: 4, mean: 4000 }, previous: { finished: 5, mean: 5000 } },
    { kind: 'oll', latest: { attempts: 1 }, previous: null },
  ])
  expect(practice('333', rows)).toBeNull()
})
