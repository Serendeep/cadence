import { averageOf, meanOf, median } from './stats'
import { DNF, formatMs, solveValue } from './time'
import type { Solve } from './types'

export const metrics = ['Average', 'Mean', 'Median', 'Success rate'] as const
export type Metric = typeof metrics[number]

export function summary(metric: Metric, values: readonly number[], n: number) {
  if (values.length < n) return '—'
  const window = values.slice(-n)
  if (metric === 'Success rate') return Math.round(100 * window.filter(Number.isFinite).length / n) + '%'
  if (metric === 'Median') return formatMs(median(window))
  return formatMs(metric === 'Mean' ? meanOf(window, n) : averageOf(window, n))
}

// A round starts at the user's next attempt, independent of the session's size.
export interface Round {
  session: number
  started: number
  count: 3 | 5
}

export function newRound(session: number, count: Round['count']): Round {
  return { session, count, started: Date.now() }
}

export function attempts(solves: readonly Solve[], round: Round) {
  const values: number[] = []
  for (let i = solves.length - 1; i >= 0 && solves[i].date >= round.started; i--) {
    const s = solves[i]
    if (s.sessionId === round.session && !s.drill) values.push(solveValue(s))
  }
  return values.reverse().slice(0, round.count)
}

export function raceDelta(last: number, target: number) {
  if (last === DNF) return 'DNF'
  if (last === target) return 'Tie'
  return (last < target ? '−' : '+') + formatMs(Math.abs(last - target))
}
