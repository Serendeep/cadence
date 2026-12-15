import { expect, it } from 'vitest'
import { attempts, raceDelta, summary } from './timerExtras'
import { DNF } from './time'
import type { Solve } from './types'

it('scores only the requested attempts and reflects edits to penalties', () => {
  const solve = (date: number): Solve => ({ date, sessionId: 4, time: date * 1000, scramble: '', event: '333', penalty: 'ok' })
  const solves: Solve[] = [solve(1), { ...solve(2), drill: 'oll' }, { ...solve(3), sessionId: 5 },
    solve(4), { ...solve(5), penalty: '+2' }, solve(6), solve(7)]
  const round = { started: 2, count: 3 as const, session: 4 }
  expect(attempts(solves, round)).toEqual([4000, 7000, 6000])
  solves[3].penalty = 'dnf'
  expect(summary('Mean', attempts(solves, round), 3)).toBe('DNF')
})

it('computes metrics over the requested window including DNFs', () => {
  const values = [1, 2000, 3000, 4000, 5000, DNF]
  expect(summary('Average', values, 5)).toBe('4.00')
  expect(summary('Median', values, 5)).toBe('3.50')
  expect(summary('Success rate', values, 5)).toBe('80%')
  expect(summary('Average', values, 12)).toBe('—')
})

it('reports wins, ties and failed attempts', () => {
  expect(raceDelta(4100, 5000)).toBe('−0.90')
  expect(raceDelta(5000, 5000)).toBe('Tie')
  expect(raceDelta(DNF, 5000)).toBe('DNF')
})
