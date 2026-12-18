import { isBlind } from './events'
import { moveScore } from './puzzleTiming'
import { solveValue } from './time'
import type { Session, Solve } from './types'

export function goalInput(event: string) {
  if (isBlind(event)) return { label: 'Successful solves out of five', min: 1, max: 5, step: 1 }
  if (event === '333fm') return { label: 'Maximum moves', min: 1, max: 999, step: 1 }
  return { label: 'Under this many seconds', min: 0.01, max: 86400, step: 0.01 }
}

export function validGoal(event: string, value: unknown) {
  const { min, max, step } = goalInput(event)
  if (typeof value !== 'number' || !(value >= min && value <= max)) return
  if (step === 1 ? Number.isInteger(value) : Number(value.toFixed(2)) === value) return value
}

export function goalProgress({ event, goal }: Session, solves: Solve[]) {
  if (goal == null) return
  const recent = solves.slice(-5)
  if (isBlind(event)) {
    const successes = recent.filter(s => s.penalty !== 'dnf').length
    return successes + '/5 successful · target ' + goal + '/5 · ' + recent.length + ' attempted'
  }
  const fmc = event === '333fm'
  const hits = recent.filter(s => fmc ? (moveScore(s) ?? Infinity) <= goal : solveValue(s) < Math.round(goal * 1000))
  const label = fmc ? goal + ' moves or fewer' : 'under ' + goal + 's'
  return label + (recent.length ? ' · ' + hits.length + ' of last ' + recent.length : '')
}
