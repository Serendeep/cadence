import { puzzles } from 'cubing/puzzles'
import { twistyPuzzle } from './events'
import type { Lesson } from './lessons'
import type { Review } from './workshop'
import { startingMoves, validatePack } from './packMoves'

export function resume(items: Lesson[], reviews: Record<string, Review>, query: URLSearchParams) {
  const pack = query.get('pack')
  const target = items.find(l => l.id === query.get('lesson')) ??
    items.find(l => pack && l.id.startsWith(pack + '/'))
  if (target) return target.id
  if (query.has('solve')) return items[0].id
  return items.reduce((best, l) => (reviews[l.id]?.opened ?? 0) > (reviews[best.id]?.opened ?? 0) ? l : best).id
}

export function lessonStep(item: Lesson, review: Review) {
  return Math.max(0, Math.min(item.steps.length, Math.trunc(review.step ?? 0)))
}

export async function checkVariant(event: string, item: Lesson, alg: string) {
  const setup = startingMoves(item)
  await validatePack(JSON.stringify({
    version: 2, id: 'variant', title: 'Variant', event,
    lessons: [{ id: 'check', title: 'Variant', steps: ['Check moves.'], setup, alg }],
  }))
  const start = (await puzzles[twistyPuzzle(event)].kpuzzle()).defaultPattern().applyAlg(setup!)
  if (!start.applyAlg(alg).isIdentical(start.applyAlg(item.alg!))) {
    throw Error('Match the original result, including the final turn.')
  }
}

function shuffled<T>(items: T[]) {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// Built-in cases have inverse setups. Imported positions can have arbitrary end states.
export function question(items: Lesson[], previous?: string, reviews: Record<string, Review> = {}, seen: string[] = []) {
  const unique = [...new Map(items.filter(l => l.alg).map(l => [l.alg, l])).values()]
  const choices = unique.filter(l => l.id !== previous)
  const fresh = choices.filter(l => !seen.includes(l.id))
  const priority = (l: Lesson) => {
    const history = reviews[l.id]?.recognition ?? []
    if (!history.length) return 1
    if (!history.at(-1)) return 3
    return history.slice(-2).every(Boolean) ? 0 : 2
  }
  const answer = shuffled(fresh.length ? fresh : choices).sort((a, b) => priority(b) - priority(a))[0]
  const others = shuffled(unique.filter(l => l !== answer)).slice(0, 2)
  const offset = /^(OLL|PLL)/.test(answer.id) ? shuffled(['', 'U', "U'", 'U2'])[0] : ''
  const setup = [startingMoves(answer), offset].filter(Boolean).join(' ')
  return { answer, setup, options: shuffled([answer, ...others]) }
}
