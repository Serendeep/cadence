import { applyAlg, crossSolved, isFaceMove, applyMove, FACES, solvedCube, splitAlg, type Face, type Sticker } from './cube'

// One sticker identifies an edge's position and orientation. Track only the
// four stickers of the chosen colour, in their original order.
const edges = solvedCube().filter(s => s.p.filter(Boolean).length === 2)
const location = (s: Sticker) => s.p.join(',') + ':' + s.n.join(',')
const slots = edges.map(location)
const turns = FACES.flatMap(face => [face, face + "'", face + '2']).map(move => {
  const to = applyMove(edges, move).map(s => slots.indexOf(location(s)))
  return {
    move,
    // Four five-bit positions fit in a single integer.
    apply: (state: number) => to[state & 31] | (to[(state >> 5) & 31] << 5) |
      (to[(state >> 10) & 31] << 10) | (to[state >> 15] << 15),
  }
})

// Breadth-first search backwards from the solved cross. Every turn has its
// inverse in the table. Stop after finding the distance of each first move.
function distances(goal: number, start: number) {
  const distance = new Int8Array(1 << 20).fill(-1)
  distance[goal] = 0
  const queue = new Uint32Array(24 * 22 * 20 * 18)
  queue[0] = goal
  let tail = 1
  for (let i = 0; i < tail; i++) {
    const current = queue[i]
    if (distance[start] >= 0 && distance[current] > distance[start]) break
    for (const turn of turns) {
      const next = turn.apply(current)
      if (distance[next] !== -1) continue
      distance[next] = distance[current] + 1
      queue[tail++] = next
    }
  }
  return distance
}

export function checkCross(scramble: string, face: Face, answer: string) {
  const moves = splitAlg(answer.replaceAll('’', "'")).map(move => move.replace(/2'$/, '2'))
  if (moves.length > 30) throw Error('Use up to 30 turns.')
  if (!moves.length || !moves.every(isFaceMove)) throw Error('Use face turns separated by spaces.')
  const state = applyAlg(applyAlg(solvedCube(), scramble), moves.join(' '))
  return { solved: crossSolved(state, face), moves: moves.join(' '), count: moves.length }
}

/** Up to three plans with distinct openings. A half turn counts as one move. */
export function planCross(scramble: string, face: Face): string[] {
  const goal = edges.reduce((state, sticker, i) => sticker.c === face ? (state << 5) | i : state, 0)
  let start = goal
  const moves = splitAlg(scramble)
  if (moves.length > 100) throw Error('Use up to 100 face turns.')
  for (const move of moves) {
    const turn = turns.find(t => t.move === move)
    if (!turn) throw Error('Use only face turns for the cross planner.')
    start = turn.apply(start)
  }
  if (start === goal) return ['']

  const distance = distances(goal, start)
  const plans: string[] = []
  for (const length of [distance[start], distance[start] + 1]) {
    for (const first of turns) {
      let state = first.apply(start)
      if (state === start || distance[state] !== length - 1) continue
      const plan = [first.move]
      while (state !== goal) {
        const turn = turns.find(t => t.move[0] !== plan.at(-1)![0] && distance[t.apply(state)] === distance[state] - 1)
        if (!turn) break
        plan.push(turn.move)
        state = turn.apply(state)
      }
      if (state === goal) plans.push(plan.join(' '))
      if (plans.length === 3) return plans
    }
  }
  return plans
}
