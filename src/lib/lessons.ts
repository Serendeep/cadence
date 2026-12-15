import { knownEvents } from './events'

export interface Lesson {
  id: string
  title: string
  steps: string[]
  setup?: string
  state?: string
  alg?: string
}

export interface Pack {
  version: 1 | 2
  states?: Record<string, string>
  id: string
  event: string
  title: string
  lessons: Lesson[]
}

const text = (value: unknown, max: number) => typeof value === 'string' && value.trim() && value.length <= max
const slug = (value: unknown) => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(value)
const fields = (obj: object, allowed: string[]) => Object.keys(obj).every(k => allowed.includes(k))

/** Bound notation before parsing. No repeats, nested groups, comments or commutators. */
function notation(value: unknown, event: string): value is string {
  if (typeof value !== 'string' || value.length > 1024 || !value.trim() || /[\r\n]/.test(value)) return false
  const tokens = value.trim().replace(/, +/g, ',').split(/ +/)
  const move = event === 'sq1' ? /^(?:\(-?[0-6],-?[0-6]\)|\/)$/
    : event === 'clock' ? /^(?:(?:UR|DR|DL|UL|U|R|D|L|ALL)[0-6][+-]|y2)$/
    : /^(?:[2-7]?[a-zA-Z]{1,3}[2-5]?'?|[RD](?:\+\+|--))$/
  return tokens.length <= 100 && tokens.every(t => move.test(t))
}

export function parsePack(raw: string): Pack {
  if (new TextEncoder().encode(raw).length > 65536) throw Error('Use a pack under 64 KB.')
  const pack: Pack = JSON.parse(raw)
  const interactive = pack?.version === 2
  if (!pack || (!interactive && pack.version !== 1) || !slug(pack.id) || !knownEvents.some(e => e.id === pack.event) ||
    !text(pack.title, 60) || !fields(pack, ['version','id','event','title','lessons', ...(interactive ? ['states'] : [])]) ||
    !Array.isArray(pack.lessons) || !pack.lessons.length || pack.lessons.length > 32) throw Error('Check the pack format against the example.')
  if (pack.states !== undefined && (!pack.states || typeof pack.states !== 'object' || Array.isArray(pack.states) ||
    Object.keys(pack.states).length > 32 || Object.entries(pack.states).some(([id, moves]) => !slug(id) || !notation(moves, pack.event)))) {
    throw Error('Use up to 32 named states, each with a setup sequence.')
  }
  const ids = new Set<string>()
  for (const lesson of pack.lessons) {
    if (!lesson || !slug(lesson.id) || ids.has(lesson.id) || !text(lesson.title, 60) ||
      !fields(lesson, ['id','title','steps', ...(interactive ? ['setup','state','alg'] : [])]) || !Array.isArray(lesson.steps) || !lesson.steps.length ||
      lesson.steps.length > 10 || !lesson.steps.every(s => text(s, 500))) throw Error('Each lesson needs a unique ID, a title and 1–10 short steps.')
    if (lesson.state !== undefined && (!slug(lesson.state) || !Object.hasOwn(pack.states ?? {}, lesson.state) || lesson.setup !== undefined))
      throw Error(lesson.title + ' needs one valid state or setup.')
    if ((lesson.setup !== undefined && lesson.setup !== '' && !notation(lesson.setup, pack.event)) ||
      (lesson.alg !== undefined && !notation(lesson.alg, pack.event))) throw Error(lesson.title + ' needs plain moves separated by spaces, up to 100 per sequence.')
    ids.add(lesson.id)
  }
  return pack
}

export function resolveLesson(pack: Pack, lesson: Lesson): Lesson {
  return lesson.state ? { ...lesson, setup: pack.states![lesson.state] } : lesson
}

export const interactiveExample: Pack = {
  version: 2, id: 'corner-return', event: '333', title: 'Corner return',
  states: { lifted: "R U' R'" },
  lessons: [
    { id: 'trace', title: 'Trace the corner', state: 'lifted', steps: [
      'Play the setup on a solved cube. Follow the corner that leaves the bottom layer.',
      'Find the two colours beside its destination and point to the matching slot.',
    ] },
    { id: 'insert', title: 'Return the corner', state: 'lifted', alg: "R U R'", steps: [
      'Start from the same position. Predict where the corner will go after the first turn.',
      'Play the algorithm. Check the result, then hide the moves and try it yourself.',
    ] },
  ],
}

export const example: Pack = {
  version: 1, id: 'quiet-hands', event: '333', title: 'Quiet hands',
  lessons: [{ id: 'pause', title: 'Find the pause', steps: [
    'Solve slowly. When you pause, name the piece you were looking for.',
    'Repeat the scramble. Find that piece before you reach the pause.',
    'Try once more at a steady pace. Write down what helped.',
  ] }],
}

const guide = (id: string, title: string, alg: string, ...steps: string[]): Lesson => ({ id, title, alg, steps })

const corner = guide('corner', 'Insert a corner', "R U R'", 'Hold the incomplete layer on the bottom. Find the loose corner above the front face.', 'Turn the right face clockwise, move the top clockwise, then undo the right turn. Read each turn facing that side.', 'Check the three colours against the surrounding pieces. Reset the model and try from memory.')
const pair = guide('pair', 'Follow a pair', "U R U' R'", 'Look for a corner and edge sharing two colours in the top layer.', 'Track both pieces through the first U turn. Pause before the last move and predict their slot.', 'Repeat with your eyes on another top-layer piece as the pair goes in.')
const last = guide('last', 'Read the top face', "R U R' U R U2 R'", 'Count the corners showing the top colour. Note where the single matching corner sits.', 'Play slowly. A prime reverses a turn and 2 means a half turn. Watch the lower layers return.', 'Reset and reproduce the starting angle before trying the sequence without the text.')
const blind = (big: boolean) => [
  guide('trace', big ? 'Trace a wing' : 'Trace an edge', "R U R'", 'Pick one sticker on the upper right edge as your starting point. Keep the same front colour.', big ? 'Use the wing nearest the front. Follow its exact position, including which side of the edge it occupies.' : 'Read both colours. Point to the home of the first sticker, then inspect the sticker currently there.', 'Continue until the cycle closes. Give each target a letter and say the letters in pairs.'),
  guide('recall', 'Separate recall from execution', "R U R' U'", 'Study the model with the moves hidden. Name the affected corners in order.', 'Look away and recite the targets, then check against the model before turning.', 'Repeat with the same orientation. Mark clean only if both recall and execution were correct.'),
]
const paths: Record<string, Lesson[]> = {
  '333': [guide('cross', 'Build a matched cross', "F2 R2", 'Keep yellow on the bottom. Find the two yellow edges on top.', 'Check their other colours against the front and right centres. Turn each matching face halfway.', 'Look around the sides. Each arm of the cross should match its centre.'), corner, pair, last],
  '222': [corner, last, guide('predict','Plan the first layer', "R U2 R' F U F'", 'Find two adjacent corners with a matching side bar.', 'Predict where the other two corners will land after three moves. Check by stepping forward.', 'Reset and try the full layer without pausing.')],
  '333oh': [guide('grip', 'Keep a stable grip', "R U R' U'", 'Rest the cube lightly in one hand. Keep the front facing you.', 'Try the top turn with your index finger and the right turn with a finger that reaches comfortably.', 'Slow down until you can reverse both moves without shifting your palm.'), pair, last],
  '333fm': [guide('cancel', 'Cancel adjacent turns', "R F R'", "Write R U and U' F R' on separate lines.", "Join them and remove the adjacent U and U'. Compare the remaining three moves with the model.", 'Try simplifying a sequence from your own solution. Replay both versions to check the result.'), guide('block', 'Preserve a block', "R U F2", 'Find a group of pieces that already fit together.', 'Trace that group while stepping through the solution. Which faces can turn without splitting it?', 'Try two different starts and record the shorter continuation.')],
  pyram: [guide('tips','Align the tips', "u r' l", 'Compare each tip with the three stickers immediately below it.', 'Turn only the small tip until all three sides match. Lowercase letters mark tip turns.', 'Check the back before moving the larger layers.'), guide('edges','Track a base edge', "R U R'", 'Choose a base colour. Locate a loose edge with that colour.', 'Watch the large right layer open and close around the top turn.', 'Check which base edges stayed together throughout.')],
  skewb: [guide('axis','Find the turning axis', "R L R' L'", 'Find the corner at the centre of the first twist. Its diagonal is the axis.', 'Step through one twist and point out which centres moved.', 'Reset and predict the motion of the front centre before each twist.'), guide('centres','Trace a centre', "R U R' U'", 'Pick a centre that differs from the surrounding corners.', 'Follow its path through the four twists, keeping the puzzle orientation fixed.', 'Repeat without the diagram and check all six centres.')],
  minx: [guide('star','Match a five-edge star', "R2 F2", 'Choose the bottom centre. Find an edge that shares its colour.', 'Align the other colour with a neighbouring centre before bringing the edge down.', 'Check all five side colours. Count matched arms, then repeat from a new angle.'), pair],
  sq1: [guide('slice','Find a legal slice', '(1, 0) /', 'Locate the vertical cut. Before each slice, check that the gaps on both layers line up with it.', 'The first number moves the top and the second moves the bottom in 30° units. Step through the top move.', 'At the slash, rotate the right half 180°. Stop if a piece blocks the cut.'), guide('shape','Recover cube shape', '/ (3, 0) /', 'Compare the wide corners and narrow edges on both layers.', 'Watch how the first slice changes the order. Predict which pieces cross on the final slice.', 'Check that wide and narrow pieces alternate around both layers.')],
  clock: [guide('pins','Read the linked dials', 'UR3+ ALL2-', 'Find the upper-right pin. Watch which hands move together during UR.', 'Count three marks clockwise. Compare the linked hands with those that stayed still.', 'Watch ALL shift the face together. Check the hands against twelve.'), guide('align','Keep relative positions', 'U2+ ALL3+', 'Choose two hands in the upper row and count the gap between them.', 'Predict their gap after the U move and check by stepping forward.', 'Use the final turn to bring the aligned hands to twelve.')],
}
export function lessons(event: string): Lesson[] {
  if (['fto', 'redi_cube', 'kilominx'].includes(event)) {
    const piece = event === 'redi_cube' ? 'an edge' : event === 'fto' ? 'a centre' : 'a corner'
    return [
      guide('trace', 'Trace ' + piece, "R U R'", 'Find ' + piece + ' that moves on the first turn.', 'Watch its stickers during U. Predict its location after the last turn.', 'Undo the sequence one move at a time and check your prediction.'),
      guide('reverse', 'Plan a reversal', "F R U R' F'", 'Play the setup and pause. Identify the turn that exposed the top layer.', 'Find the two moves that undo the setup around the U turn.', 'Repeat without the model and compare the final position.'),
    ]
  }
  if (event.endsWith('bf')) return blind(event !== '333bf')
  if (paths[event]) return paths[event]
  const width = Number(event[0]) - 2
  return [
    guide('centres', 'Build a centre bar', "Rw U Rw'", 'Find a strip of ' + width + ' centre pieces of one colour. Ignore corners and outer edges for now.', 'Follow the two right layers together on Rw. Move the top face and restore the wide layers.', 'Check the opposite centre. Build the next strip without breaking the first.'),
    guide('wings', 'Pair matching wings', "Uw R U' R' Uw'", 'Choose two edge pieces with the same colour pair. Locate the slice containing each.', 'Follow the upper two layers through Uw. Track the edge that moves out before the slice returns.', 'Check the centres after restoring the slice. Repeat slowly with another pair.'),
    pair, last,
  ]
}
