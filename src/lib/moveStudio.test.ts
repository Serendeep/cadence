import { expect, it } from 'vitest'
import { EVENTS } from './events'
import { interactiveExample } from './lessons'
import { algorithms, moveTimeline, exportSequence, recordedSequence, reconstruct, replayLesson, recognitionQuestion } from './moveStudio'
import { startingMoves } from './packMoves'

it('replays each line from its actual position and exports only the moves and labels', async () => {
  const record = await reconstruct('333', { setup: "R U2", moves: "U2 // top\n\nR’ // right\ny" })
  expect(record.count).toBe(2)
  expect(record.steps.map(s => s.name)).toEqual(['top', 'right', 'Step 3'])
  expect(record.result).toBe('Solved')
  expect(replayLesson(record, 1)).toMatchObject({ setup: 'R U2 U2', alg: "R'" })
  expect(replayLesson(record, -1)).toMatchObject({ setup: 'R U2', alg: "U2 R' y" })
  expect(exportSequence('333', record)).toContain("U2 // top\nR' // right")
})

it('preserves all captured moves even when a phase was skipped', async () => {
  const solve = { event: '333', sessionId: 1, date: 1, time: 1000, penalty: 'ok' as const, scramble: 'R U', moves: [{ m: "U'", t: 0 }, { m: "R'", t: 1000 }] }
  for (const method of ['cfop', 'roux'] as const) {
    const input = recordedSequence({ ...solve, method })
    expect(input.moves).toContain('//')
    const record = await reconstruct(solve.event, input)
    expect(replayLesson(record, -1).alg).toBe("U' R'")
    expect(record.result).toBe('Solved')
  }
  expect(recordedSequence({ ...solve, moves: undefined })).toEqual({ setup: 'R U', moves: '' })
})

it('flags the invalid line, blocked cuts, oversized input and repeats before playback', async () => {
  await expect(reconstruct('333', { setup: '', moves: 'R\nQ' })).rejects.toThrow('Line 2')
  await expect(reconstruct('sq1', { setup: '(2, 0)', moves: '/' })).rejects.toThrow('blocked slice')
  await expect(reconstruct('333', { setup: 'R', moves: 'U '.repeat(512) })).rejects.toThrow('512')
  await expect(reconstruct('333', { setup: '', moves: '(R U)999999' })).rejects.toThrow('invalid move')
  await expect(reconstruct('clock', { setup: '', moves: 'R' })).rejects.toThrow('invalid move')
})

it('provides a playable example for every event and resolves shared pack positions', async () => {
  for (const { id } of EVENTS) {
    const item = algorithms(id, [])[0]
    const record = await reconstruct(id, { setup: startingMoves(item)!, moves: item.alg! })
    expect(record.result, id).toBe('Solved')
  }
  const items = algorithms('333', [interactiveExample])
  expect(items.find(l => l.id === 'corner-return/insert')?.setup).toBe("R U' R'")
  expect(items.filter(l => l.title.startsWith('OLL '))).toHaveLength(57)
  expect(items.filter(l => l.title.startsWith('PLL '))).toHaveLength(21)
  expect(algorithms('222', [interactiveExample]).some(l => l.id.includes('/'))).toBe(false)
})

it('avoids giving two answers for the same position in a recognition quiz', async () => {
  const [first, second] = algorithms('333', [])
  const duplicate = { ...first, title: 'Same state', setup: "R R' " + startingMoves(first) }
  expect(await recognitionQuestion('333', [first, duplicate])).toBeUndefined()
  const question = await recognitionQuestion('333', [first, duplicate, second])
  expect(question?.choices).toHaveLength(2)
  expect(question?.choices).toContain(question?.answer)
})

it('measures recorded gaps only between matching consecutive moves', async () => {
  const solve = { event: '333', sessionId: 1, date: 1, time: 1300, penalty: 'ok' as const, scramble: 'R U', moves: [{ m: "U'", t: 500 }, { m: "R'", t: 1300 }] }
  const record = await reconstruct('333', recordedSequence(solve))
  const turns = moveTimeline(record, solve)
  expect(turns[0].gap).toBeUndefined()
  expect(turns[1]).toEqual({ move: "R'", gap: 800, time: 1300 })
  expect(moveTimeline(record)[1].time).toBeUndefined()
  expect(moveTimeline(record, { ...solve, scramble: 'U' })[1].gap).toBeUndefined()
  expect(moveTimeline(record, { ...solve, moves: solve.moves.toReversed() })[0].time).toBeUndefined()
})
