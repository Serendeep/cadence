import { expect, it } from 'vitest'
import { EVENTS } from './events'
import { example, interactiveExample, lessons, resolveLesson } from './lessons'
import { startingMoves, validatePack } from './packMoves'

const pack = (fields: object, event = '333') => JSON.stringify({
  ...example, version: 2, event, lessons: [{ ...example.lessons[0], ...fields }],
})

it('preserves old packs, shared setups and explicit solved starts', async () => {
  expect(await validatePack(JSON.stringify(example))).toEqual(example)
  const p = await validatePack(JSON.stringify(interactiveExample))
  for (const lesson of p.lessons) expect(startingMoves(resolveLesson(p, lesson))).toBe("R U' R'")
  expect(startingMoves({ ...example.lessons[0], alg: 'R', setup: '' })).toBe('')
  expect(startingMoves({ ...example.lessons[0], alg: 'R' })).toBe("R'")
})

for (const { id } of EVENTS) it('checks setup and playback for ' + id, async () => {
  for (const lesson of lessons(id)) {
    const raw = pack({ setup: startingMoves(lesson), alg: lesson.alg }, id)
    await expect(validatePack(raw)).resolves.toMatchObject({ event: id })
  }
})

it('rejects invalid states, oversized or repeating notation, and impossible moves', async () => {
  for (const fields of [{ state: 'missing' }, { state: 'constructor' }, { alg: 'Q' }, { setup: "R ".repeat(101) }, { alg: '(R U)99999' }, { setup: 5 }, { alg: 'R // U' }]) {
    await expect(validatePack(pack(fields))).rejects.toThrow()
  }
  await expect(validatePack(pack({ setup: '(2, 0)', alg: '/' }, 'sq1'))).rejects.toThrow()
  await expect(validatePack(pack({ setup: 'R' }, 'clock'))).rejects.toThrow()
  await expect(validatePack(pack({ setup: 'R', alg: 'U' }))).resolves.toBeTruthy()
})
