import { Alg } from 'cubing/alg'
import { puzzles } from 'cubing/puzzles'
import { eventById, twistyPuzzle } from './events'
import { parsePack, resolveLesson } from './lessons'
import type { Lesson } from './lessons'

export function startingMoves(lesson: Lesson) {
  return lesson.setup ?? (lesson.alg ? new Alg(lesson.alg).invert().toString() : undefined)
}

/** The Square-1 model represents a corner as two adjacent 30-degree wedges.
 * Check both ends of each cut before the model can split a physical corner. */
export function blocked(pieces: number[]) {
  return [[11, 0], [5, 6], [23, 12], [17, 18]].some(([i, j]) => {
    const a = pieces[i], b = pieces[j]
    const first = Math.min(a, b)
    return Math.abs(a - b) === 1 && first % 3 === (first < 12 ? 0 : 1)
  })
}

export async function validatePack(raw: string, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const pack = parsePack(raw)
  if (pack.version === 1) return pack
  const puzzle = await puzzles[twistyPuzzle(pack.event)].kpuzzle()
  const check = (title: string, lesson: Lesson) => {
    let pattern = puzzle.defaultPattern()
    try {
      for (const moves of [startingMoves(lesson), lesson.alg]) {
        if (!moves) continue
        for (const move of new Alg(moves).expand().childAlgNodes()) {
          if (pack.event === 'sq1' && move.toString() === '/' && blocked(pattern.patternData.WEDGES.pieces)) {
            throw Error('Blocked slice')
          }
          pattern = pattern.applyAlg(new Alg([move]))
        }
      }
    } catch {
      throw Error('Check the setup and algorithm for “' + title + '”. They must be legal on ' + eventById(pack.event).name + '.')
    }
  }
  const states = Object.entries(pack.states ?? {}).map(([title, setup]) => ({ id: title, title, setup, steps: [] }))
  const entries = [...states, ...pack.lessons.map(lesson => resolveLesson(pack, lesson))]
  for (const [i, lesson] of entries.entries()) {
    if (signal && i % 4 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0))
      signal.throwIfAborted()
    }
    check(lesson.title, lesson)
  }
  return pack
}
