import { blindPhases, moveScore } from './puzzleTiming'
import { isBlind } from './events'
import { lessons } from './lessons'
import { median } from './stats'
import { formatMs, solveValue } from './time'
import type { Solve } from './types'

function summary(rows: readonly Solve[]) {
  let finished = 0, total = 0, scored = 0, moves = 0, best = Infinity
  let memo = 0, execution = 0, recorded = 0
  for (const s of rows) {
    if (s.penalty === 'dnf') continue
    finished++
    total += solveValue(s)
    const n = moveScore(s)
    if (n != null) {
      scored++
      moves += n
      best = Math.min(best, n)
    }
    const split = blindPhases(s)
    if (split) {
      recorded++
      memo += split.memo
      execution += split.execution
    }
  }
  return {
    attempts: rows.length, finished, mean: finished ? total / finished : null,
    scored, meanMoves: scored ? moves / scored : null, best: scored ? best : null,
    recorded, memo: recorded ? memo / recorded : null, execution: recorded ? execution / recorded : null,
  }
}

const drills: Record<string, string> = {
  fto: 'trace', redi_cube: 'reverse', kilominx: 'trace',
  '333': 'pair', '333oh': 'grip', '222': 'predict',
  '444': 'wings', '555': 'centres', '666': 'wings', '777': 'centres',
  pyram: 'edges', skewb: 'axis', minx: 'star', sq1: 'shape', clock: 'pins',
}

function suggestion(event: string, rows: Solve[]) {
  const link = (id: string, evidence: string, goal: string) => {
    const lesson = lessons(event).find(l => l.id === id)
    return lesson && { evidence, goal, title: lesson.title, href: `#/learn?event=${event}&lesson=${id}` }
  }
  if (event === '333fm') {
    const scores: number[] = []
    for (let i = rows.length - 1; i >= 0 && scores.length < 5; i--) {
      const moves = moveScore(rows[i])
      if (moves != null && Number.isFinite(moves)) scores.push(moves)
    }
    if (scores.length < 5) return
    const mid = median(scores)!
    const high = scores.filter(n => n >= mid + 3).length
    if (high >= 2) return link('cancel', `${high} of your last 5 scored solutions took at least 3 moves above the median of ${mid}.`, `Aim for 4 of the next 5 at ${mid + 2} moves or fewer.`)
    return
  }
  if (rows.length < 12) return
  const recent = rows.slice(-12)
  const finished = recent.filter(s => s.penalty !== 'dnf').map(solveValue)
  if (finished.length <= 9) {
    return link(isBlind(event) ? 'recall' : drills[event], `You finished ${finished.length} of your last 12 attempts.`, 'Aim for 10 finishes in your next 12 attempts.')
  }
  if (isBlind(event)) return
  const cap = median(finished)! * 1.2
  const slow = finished.filter(v => v > cap).length
  if (slow >= 3) return link(drills[event], `${slow} of ${finished.length} finishes in your last 12 attempts exceeded ${formatMs(cap)}, 20% above the median.`, `Aim for 10 of the next 12 at ${formatMs(cap)} or faster.`)
}

/** Use the last recorded day so an archived session keeps its comparison. */
export function practice(event: string, solves: readonly Solve[]) {
  const rows = solves.filter(s => !s.drill && s.event === event)
  const last = rows.at(-1)
  if (!last) return null
  const boundary = new Date(last.date)
  boundary.setHours(0, 0, 0, 0)
  const start = boundary.setDate(boundary.getDate() - 27)
  const previous = boundary.setDate(boundary.getDate() - 28)
  const split = rows.findIndex(s => s.date >= start)
  return {
    all: summary(rows), end: last.date,
    recent: summary(rows.slice(split)),
    prior: summary(rows.slice(rows.findIndex(s => s.date >= previous), split)),
    suggestion: suggestion(event, rows),
  }
}

/** Keep the drill session's different scramble types separate. */
export function drillProgress(event: string, solves: readonly Solve[]) {
  const groups = new Map<NonNullable<Solve['drill']>, Solve[]>()
  for (const s of solves) {
    if (!s.drill || s.event !== event) continue
    const group = groups.get(s.drill) ?? []
    group.push(s)
    groups.set(s.drill, group)
  }
  return [...groups].map(([kind, rows]) => ({
    kind, latest: summary(rows.slice(-5)), previous: rows.length >= 10 ? summary(rows.slice(-10, -5)) : null,
  }))
}
