import type { KPattern } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { detectCfop, METHOD_PHASES } from './cfop'
import { isFaceMove, splitAlg } from './cube'
import { OLL_CASES, OLL_GROUPS, PLL_CASES } from './drills'
import { eventById, twistyPuzzle, twistySupports } from './events'
import { lessons, resolveLesson, type Lesson, type Pack } from './lessons'
import { blocked, startingMoves } from './packMoves'
import { detectRoux } from './roux'
import { scrambledState } from './smartSolve'
import type { Solve } from './types'

export interface Sequence {
  setup: string
  moves: string
}

export function recordedSequence(solve: Solve): Sequence {
  const { scramble: setup, moves = [], method = 'cfop' } = solve
  const raw = { setup, moves: moves.map(turn => turn.m).join(' ') }
  if (!moves.length || moves.length > 512 || !moves.every(turn => isFaceMove(turn.m)) ||
    !eventById(solve.event).is3x3 || !splitAlg(setup).every(isFaceMove)) return raw
  const phases = (method === 'roux' ? detectRoux : detectCfop)(scrambledState(setup), moves)
  if (!phases) return raw
  const lines = phases.moveEnds.map((end, i) => {
    const turns = moves.slice(phases.moveEnds[i - 1] ?? 0, end)
    return turns.length ? turns.map(turn => turn.m).join(' ') + ' // ' + METHOD_PHASES[method][i] : ''
  })
  return { setup, moves: lines.filter(Boolean).join('\n') }
}

interface Step {
  name: string
  alg: string
  count: number
}

export interface Reconstruction {
  setup: string
  steps: Step[]
  count: number
  result: string
}

export async function reconstruct(event: string, input: Sequence): Promise<Reconstruction> {
  if (!twistySupports(event)) throw Error('This puzzle has no playback model.')
  if (input.setup.length > 4096 || input.moves.length > 8192) throw Error('Shorten the scramble or the move list.')
  const puzzle = await puzzles[twistyPuzzle(event)].kpuzzle()
  const start = puzzle.defaultPattern()
  let pattern = start
  let remaining = 512
  const notation = event === 'sq1' ? /^(?:\(-?[0-6],-?[0-6]\)|\/)$/
    : event === 'clock' ? /^(?:(?:UR|DR|DL|UL|U|R|D|L|ALL)[0-6][+-]|y2)$/
    : /^(?:[2-7]?[a-zA-Z]{1,3}[2-5]?'?|[RD](?:\+\+|--))$/
  const apply = (source: string, where: string) => {
    // Limit plain moves before handing any notation to cubing.js.
    const turns = splitAlg(source.replace(/,\s+/g, ',').replaceAll('’', "'"))
    if ((remaining -= turns.length) < 0) throw Error('Use up to 512 moves including the scramble.')
    for (const turn of turns) {
      if (event === 'sq1' && turn === '/' && blocked(pattern.patternData.WEDGES.pieces))
        throw Error(where + ' has a blocked slice. Align both layers before the slash.')
      try {
        if (!notation.test(turn)) throw Error()
        pattern = pattern.applyAlg(turn)
      } catch {
        throw Error(where + ' has an invalid move: ' + turn.slice(0, 25) + '. Use plain moves separated by spaces.')
      }
    }
    return { alg: turns.join(' '), count: turns.filter(turn => !/^[xyz]2?'?$/.test(turn)).length }
  }
  const setup = apply(input.setup, 'The scramble').alg
  const steps: Step[] = []
  for (const [i, line] of input.moves.split('\n').entries()) {
    const [moves, label] = line.split('//', 2)
    if (!moves.trim()) continue
    const name = label?.trim() || 'Step ' + (steps.length + 1)
    steps.push({ name, ...apply(moves, 'Line ' + (i + 1)) })
  }
  const count = steps.reduce((sum, step) => sum + step.count, 0)
  const cube = event === '222' || eventById(event).is3x3
  const solved = cube ? pattern.experimentalIsSolved({ ignoreCenterOrientation: true, ignorePuzzleOrientation: true }) : pattern.isIdentical(start)
  const result = solved ? 'Solved' : cube ? 'Unsolved' : 'Different from the starting model'
  return { setup, steps, count, result }
}

/** A single step starts where its predecessors left the puzzle. */
export function replayLesson(record: Reconstruction, index: number): Lesson {
  const { setup, steps } = record
  const step = steps[index]
  return {
    id: 'replay', title: step?.name ?? 'Full replay', steps: [],
    setup: step ? [setup, ...steps.slice(0, index).map(s => s.alg)].join(' ').trim() : setup,
    alg: step?.alg ?? steps.map(s => s.alg).join(' '),
  }
}

export function exportSequence(event: string, record: Reconstruction) {
  return [
    eventById(event).name + ' · ' + record.count + ' moves',
    'Scramble: ' + (record.setup || 'Solved'), '',
    ...record.steps.map(step => step.alg + ' // ' + step.name),
  ].join('\n')
}

export function algorithms(event: string, packs: Pack[]): Lesson[] {
  const items = lessons(event).filter(l => l.alg)
  if (eventById(event).is3x3) {
    for (const [title, alg] of Object.entries(OLL_CASES)) {
      const shape = Object.entries(OLL_GROUPS).find(([, numbers]) => numbers.includes(Number(title.slice(4))))?.[0]
      items.push({ id: 'oll-' + title, title: title + (shape ? ' · ' + shape : ''), alg,
        steps: ['Trace the stickers that match the top centre. Check the sides of each corner.'] })
    }
    for (const [id, alg] of Object.entries(PLL_CASES)) {
      items.push({ id: 'pll-' + id, title: 'PLL ' + id, alg,
        steps: ['Look for matching corner pairs and bars on the side faces. Turn the model to see the back.'] })
    }
  }
  for (const pack of packs.filter(p => p.event === event)) {
    for (const l of pack.lessons) {
      if (l.alg) items.push({ ...resolveLesson(pack, l), id: pack.id + '/' + l.id, title: pack.title + ' · ' + l.title })
    }
  }
  return items
}

export interface Question { choices: Lesson[]; answer: Lesson }

export async function recognitionQuestion(event: string, matches: Lesson[]): Promise<Question | undefined> {
  const puzzle = await puzzles[twistyPuzzle(event)].kpuzzle()
  const pool = [...matches]
  const choices: Lesson[] = []
  const states: KPattern[] = []
  // A named lesson and a numbered case may show the same puzzle.
  while (choices.length < 3 && pool.length) {
    const [item] = pool.splice(Math.floor(Math.random() * pool.length), 1)
    const position = puzzle.defaultPattern().applyAlg(startingMoves(item) ?? '')
    if (states.some(s => s.isIdentical(position)) || choices.some(l => l.title === item.title)) continue
    choices.push(item)
    states.push(position)
  }
  if (choices.length < 2) return
  return { choices, answer: choices[Math.floor(Math.random() * choices.length)] }
}

export function moveTimeline(record: Reconstruction, solve?: Solve) {
  const turns = record.steps.flatMap(step => splitAlg(step.alg))
  const moves = solve?.moves
  const timed = solve?.scramble.trim() === record.setup && moves?.length === turns.length &&
    moves.every(({ m, t }, i) => m === turns[i] && Number.isFinite(t) && t >= (moves[i - 1]?.t ?? 0))
  return turns.map((move, i) => ({
    move, time: timed ? moves[i].t : undefined,
    gap: timed && i > 0 ? moves[i].t - moves[i - 1].t : undefined,
  }))
}
