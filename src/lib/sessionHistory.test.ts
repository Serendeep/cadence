import 'fake-indexeddb/auto'
import { expect, test, vi } from 'vitest'
import { addSolve, createSession, db, deleteSolve, updateSolve } from './db'
import { observeHistory, type emptyHistory } from './sessionHistory'
import { appendStats, averageOf, rollingAverage, sessionStats } from './stats'
import { DNF } from './time'

test('incremental stats agree with rebuilding all windows, including DNFs and ties', () => {
  const values: number[] = []
  let stats = sessionStats(values)
  for (let i = 0; i <= 1050; i++) {
    values.push(i % 23 === 0 ? DNF : 10000 + (i * 139) % 500)
    stats = appendStats(stats, values)
    if (i < 13 || [49, 99, 999, 1050].includes(i)) {
      const expected = sessionStats(values)
      expect(stats).toEqual({ ...expected, mean: stats.mean, sd: stats.sd })
      for (const key of ['mean', 'sd'] as const) {
        if (expected[key] == null) expect(stats[key]).toBeNull()
        else expect(stats[key]).toBeCloseTo(expected[key], 7)
      }
    }
  }
})

test('the active cache follows single writes, equal timestamps, bulk edits, moves and deletes', async () => {
  const sessionId = await createSession('Current', '333')
  const other = await createSession('Other', '333')
  const base = { sessionId, scramble: 'F', event: '333', penalty: 'ok' as const, date: 3, time: 10000 }
  let history: typeof emptyHistory | undefined
  const fail = vi.fn()
  const stop = observeHistory(sessionId, (next) => { history = next }, fail)
  const check = (expected: number[]) => vi.waitFor(() => {
    expect(history?.values).toEqual(expected)
    expect(history?.stats.best).toEqual(sessionStats(expected).best)
  })
  try {
    await check([])
    const first = await addSolve(base)
    await check([10000])
    const original = history?.solves[0]
    const second = await addSolve({ ...base, time: 8000 })
    await check([10000, 8000])
    expect(history?.solves[0]).toBe(original)
    await updateSolve(second, { penalty: '+2', date: 1 })
    await check([10000, 10000])
    expect(history?.solves[0].id).toBe(second)
    await updateSolve(first, { sessionId: other })
    await check([10000])
    await db.solves.bulkAdd([{ ...base, time: 7000 }, { ...base, time: 9000 }])
    await check([10000, 7000, 9000])
    await deleteSolve(second)
    await check([7000, 9000])
    expect(fail).not.toHaveBeenCalled()
  } finally {
    stop()
    await db.delete()
  }
})

test('rolling averages recover when excess DNFs slide out of the window', () => {
  const values = Array.from({ length: 1100 }, (_, i) => i % 20 === 0 || i === 3 ? DNF : 10000 + i % 31)
  for (const n of [5, 12, 50, 100, 1000]) {
    const actual = rollingAverage(values, n)
    for (const i of [n - 1, n + 4, n + 20, values.length - 1]) {
      expect(actual[i]).toBe(averageOf(values.slice(0, i + 1), n))
    }
  }
})
