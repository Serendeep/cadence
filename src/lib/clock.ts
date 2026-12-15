/** Dials are in reading order on the side facing the solver, then the opposite side. */
export async function clockSteps(scramble: string) {
  const tokens = scramble.trim().split(/\s+/)
  if (tokens.length > 40 || tokens.some(t => !/^(?:y2|[UD][RL]|(?:[UD][RL]|[URDL]|ALL)[0-6][+-])$/.test(t))) {
    throw new Error('Invalid Clock scramble')
  }
  const { puzzles } = await import('cubing/puzzles')
  let pattern = (await puzzles.clock.kpuzzle()).defaultPattern()
  return ['', ...tokens].map(turn => {
    if (turn) pattern = pattern.applyMove(turn)
    const { DIALS, FRAME } = pattern.patternData
    return { turn, flipped: !!FRAME.orientation[0], dials: DIALS.orientation }
  })
}
