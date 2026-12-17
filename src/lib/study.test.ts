import { expect, it } from 'vitest'
import { puzzles } from 'cubing/puzzles'
import { curriculum } from './curriculum'
import { EVENTS, twistyPuzzle } from './events'
import { startingMoves } from './packMoves'
import { checkVariant, lessonStep, question, resume } from './study'
import { recordAttempt } from './workshop'

const items = curriculum('333').flatMap(p => p.items)
const reviews = { cross: { opened: 4, step: 1 }, roux: { opened: 10, step: 2 } }

it('prefers direct links and falls back to the latest available chapter', () => {
  expect(resume(items, reviews, new URLSearchParams('lesson=cross'))).toBe('cross')
  expect(resume(items, reviews, new URLSearchParams('lesson=removed'))).toBe('roux')
  expect(resume(items, {}, new URLSearchParams())).toBe('cross')
  expect(lessonStep(items[0], {})).toBe(0)
  expect(lessonStep(items[0], { step: 10 })).toBe(items[0].steps.length)
  expect(lessonStep(items[0], reviews.cross)).toBe(1)
})

it('preserves personal data when rating an attempt', () => {
  const personal = { ...reviews.cross, completed: true, variants: ['R2 F2'], collections: ['Warmup'] }
  expect(recordAttempt(personal, false, 1)).toMatchObject(personal)
})

it('checks variants against the original setup and guards the notation parser', async () => {
  await expect(checkVariant('333', items[0], 'R2 F2')).rejects.toThrow('original result')
  await expect(checkVariant('333', items[0], 'F F R R')).resolves.toBeUndefined()
  await expect(checkVariant('333', items[0], '(R)9999999')).rejects.toThrow()
  await expect(checkVariant('sq1', { ...items[0], setup: '', alg: '/' }, '(2,0) /')).rejects.toThrow()
})

for (const { id } of EVENTS) it('offers distinct quiz positions and avoids immediate repeats for ' + id, async () => {
  const pool = curriculum(id).flatMap(p => p.items)
  const solved = (await puzzles[twistyPuzzle(id)].kpuzzle()).defaultPattern()
  const positions = new Map(pool.map(l => [l.alg, solved.applyAlg(startingMoves(l)!)]))
  for (const [alg, start] of positions) {
    expect([...positions].filter(([, other]) => start.isIdentical(other)).map(([key]) => key)).toEqual([alg])
  }
  const { options, answer } = question(pool, pool[0].id)
  expect(answer.id).not.toBe(pool[0].id)
  expect(options).toContain(answer)
  expect(new Set(options.map(l => l.alg)).size).toBe(3)
})

it('prioritises missed cases without repeating positions within a quiz', () => {
  const pool = items.filter(l => l.alg).slice(0, 3)
  const [a, b, c] = pool
  const reviews = { [a.id]: { recognition: [false] }, [b.id]: { recognition: [false, true] } }
  expect(question(pool, undefined, reviews).answer.id).toBe(a.id)
  expect(question(pool, a.id, reviews, [a.id]).answer.id).toBe(b.id)
  expect(question(pool, b.id, reviews, [a.id, b.id]).answer.id).toBe(c.id)
  reviews[a.id].recognition.push(true, true)
  expect(question(pool, b.id, reviews).answer.id).toBe(c.id)
})
