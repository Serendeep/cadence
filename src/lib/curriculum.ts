import { PLL_CASES, OLL_CASES } from './drills'
import { lessons, type Lesson } from './lessons'

export interface Path { name: string; items: Lesson[] }
const chapter = (id: string, title: string, alg: string, ...steps: string[]): Lesson => ({ id, title, alg, steps })
const cycle = "R' D' R U R' D R U'"
const commutator = chapter('commutators', 'Cycle three corners', cycle,
  "Find the three misplaced corners. Follow one sticker on each. All twelve edges start solved.",
  "Use R' D' R as the first sequence and U as the second. Play both, undo the first with R' D R, then undo U.",
  "Check every edge. Reverse the order of the two sequences and their inverses to cycle the corners the other way.")
const finish = chapter('pll', 'Permute the last layer', PLL_CASES.T,
  'The top has one colour. Find two matching corner stickers on the same side. Hold this pair on the left.',
  'Check the edges. This T case exchanges the left and right edges and the two right corners. If the swaps differ, compare the PLL library.',
  'Play the sequence. Line up the top with the centres. On a new solve, predict that final turn before you finish.')
const lookahead = chapter('lookahead', 'Find the next pair', "R U R' L' U' L",
  'Find the pair for the front right slot. Name both colours of the edge before you turn.',
  "Commit to R U R'. While your fingers insert the pair, track the pieces for the left slot. Pause after move three.",
  'Point to both pieces before you continue. Repeat at a speed that lets you turn without a pause.')
const orientation = chapter('oll', 'Orient the last layer', OLL_CASES['OLL 45'],
  'Hold the solved layers down. Look for a line of top colour on the two opposite edges. Hold it horizontally.',
  "Turn F, play R U R' U', then close with F'. Check that all four edges show the top colour.",
  'This example also solves the corners. If yours still need turns, count the top stickers on the corners and compare the OLL cases.')
const insertion = chapter('insert', 'Insert a three-cycle', cycle,
  'Imagine your partial solution leaves just these three corners. Write their sticker cycle in order. Check that the other pieces are solved.',
  'Try the corner cycle at the end first. To move it earlier, undo the last turn of your partial solution and track all three targets back through it.',
  'Find a cycle for those new targets. Restore the last turn, cancel adjacent inverses and replay the whole solution on the original scramble.')
const parity = chapter('parity', 'Repair PLL parity', '2R2 U2 2R2 Uw2 2R2 Uw2',
  'Check that every edge is paired and each centre has one colour. Two opposite edge pairs have traded places. Hold them at the front and back of the top.',
  'Turn only the inner right slice for 2R2. U2 turns the top layer alone. Uw2 turns both upper layers together.',
  'Recheck the centres and side bars. This sequence addresses a swap. A single flipped pair needs an orientation fix first.')

export function curriculum(event: string): Path[] {
  const base = lessons(event)
  const path = (name: string, ...items: Lesson[]): Path => ({ name, items })
  const basics = path('Learn the basics', ...base)
  if (event === '222') return [basics,
    path('Solve both faces with Ortega',
      chapter('ortega', 'Orient the opposite face', OLL_CASES['OLL 26'],
        'Build one face. Adjacent side colours can differ. Keep that face down and count the corners with the opposite colour facing up.',
        'Match the single top sticker and the direction of the three side stickers to the model. The mirror case needs a different sequence.',
        'Turn through the example. With both faces oriented, inspect the side bars on both layers.'),
      chapter('pbl', 'Permute both layers', PLL_CASES.Jb,
        'Count adjacent matching colours on each layer. Four bars mean a solved layer. One bar means an adjacent swap. No bars mean a diagonal swap.',
        'This example has a solved bottom and one top bar. Match the bar to the model before you play the J permutation.',
        'Align both layers. If the bottom also has a swap, choose a two-layer case instead.')),
    path('Finish in one look',
      chapter('cll', 'Read CLL', OLL_CASES['OLL 27'],
        'Solve a full layer. Check all four side bars before you read the top.',
        'Group the top by orientation. For this Sune, locate the one upward sticker, then compare the adjacent side colours with the model.',
        'Use the sequence only for this colour relationship. Check that it solves both the orientation and the order of the corners.'),
      chapter('eg', 'Choose an EG family', 'x2 ' + PLL_CASES.T + ' x2',
        'Build a face and inspect its four side bars. Use CLL for four bars, EG-1 for one bar or EG-2 for none.',
        'This EG-1 example has an adjacent swap below and a solved top. Locate the bottom bar. The example uses a half rotation to expose the swap.',
        'Copy the angle and play the T permutation between rotations. For a twisted top, match its CLL pattern as well as the bottom bar.'))]
  if (event === '333') return [
    path('Solve with CFOP', ...base.slice(0, 3), orientation, base[3], finish),
    path('Reduce pauses', lookahead),
    path('Build blocks with Roux',
      chapter('roux', 'Build two side blocks', "R U R'",
        'Build a 1 by 2 by 3 block on the lower left. Match the down-left edge, then add a corner and edge at each end.',
        'Keep the left block intact. Build the matching block on the right. In this example only the front right slot needs work.',
        'Check the two side rectangles. The down-front and down-back edges can stay unsolved.'),
      chapter('cmll', 'Solve the top corners', PLL_CASES.T,
        'Keep the blocks down. Read the top corners without using the edges. This case has four top stickers facing up and an adjacent corner swap.',
        'Hold the matching pair on the left. Follow the corners through the T permutation. The middle slice is free in CMLL.',
        'Check the two blocks and the order of all four corners before solving the last six edges.'),
      chapter('lse', 'Finish the last six edges', "M2 U2 M2 U2",
        'Orient the six remaining edges with middle and top turns. Look for up or down colours on the up and down faces. Then place the upper left and right edges.',
        'Here those two edges are home. Trace the four remaining edges. M2 turns the vertical middle slice halfway.',
        'Pause after each U2 turn and check the blocks. Finish by matching the top corners and middle centres.')),
    path('Orient edges with ZZ',
      chapter('zz', 'Read edge orientation', 'F',
        'Fix your front and top colours. For an edge in the top or bottom layer, look at its up or down sticker. A left or right colour there means a bad edge.',
        'A front or back colour there is bad if its partner is an up or down colour. For a middle edge, bring it up with R or L to test it, then undo the turn.',
        'Find the four bad edges around the front. Turn F once and check them again.'),
      chapter('eoline', 'Build the line', 'F2 B2',
        'After orientation, locate the down-front and down-back edges. Match each to its side centre.',
        'Use half turns on front and back to bring them down. Quarter turns on those faces would change orientation.',
        'Build the side blocks with left, right and top moves. Finish with corner orientation and a last-layer permutation.'))]
  if (event === '333oh') return [basics, path('Cut one-handed regrips',
    chapter('regrips', 'Plan a grip change', PLL_CASES.Ua,
      'Start with the solved side at the back of this edge cycle. In your left hand, anchor the lower left corner between thumb and fingers.',
      'Test the first four moves. Use your index for top flicks and your little finger for right turns if comfortable. Mirror the grip for left turns in the other hand.',
      'Note the move where you lose contact. Adjust your starting grip and repeat slowly. Stop if your hand hurts.'), lookahead, orientation, finish)]
  if (event === '333fm') return [basics, path('Shorten a solution',
    chapter('inverse', 'Search the inverse', "R U F2",
      "Read the setup. Reverse its order and invert each move to get the inverse scramble. Half turns stay the same.",
      'Try a short block on the inverse scramble. Invert that continuation and keep it at the end of your written solution.',
      'For a full inverse solve, invert the entire answer. Replay it on the original scramble and count face turns.'), insertion)]
  if (event.endsWith('bf')) {
    const big = event !== '333bf'
    const pieces = event === '555bf' ? 'Separate diagonal centres, plus-shaped centres, wings and middle edges.' : 'Keep centres and wings in separate lists.'
    return [path('Memorise sticker cycles', ...base,
      chapter('memo', 'Break a closed cycle', PLL_CASES.Aa,
        'Use a bottom corner as your buffer. It is solved, yet three top corners still need to move. Choose a sticker on one of them and record its letter.',
        'Follow each sticker to its home. Record the starting letter again to return to the buffer. Read the letters in pairs.',
        'Recall without looking. Trace once more to check the order. Mark twists and flips separately.')),
      path('Execute from memory', ...(big ? [chapter('orbits', 'Separate piece types', "Rw U Rw' U'",
        pieces + ' Start each list with a fixed buffer. Use the same front colour for every list.',
        'Track a centre through the wide turn. Compare its distance from the middle before and after the move. Trace a wing on a separate pass.',
        'Undo the setup sighted. Recall each list separately before combining them. Check for an unpaired target in each list.')] : []),
        commutator, chapter('odd', 'Check odd target counts', PLL_CASES.T,
          'Trace the two swapped corners and the two swapped outer edge groups. On a larger cube, trace each wing separately.',
          'A three-cycle consumes two targets. Set aside any final single target. On a 3x3 the corner and edge permutation parities agree.',
          'The T permutation fixes this exact combined swap. Match the targets before execution. On big cubes, check centres and each wing orbit separately.'))]
  }
  if (event === 'pyram') return [basics, path('Solve the last four edges',
    chapter('l4e', 'Build a V for L4E', "R U R'",
      'Match the three centres around a base colour. Insert two base edges that meet at a vertex. Check the side colours of this V.',
      'Leave the third slot open. Locate its edge among the four remaining edges. Check which side shows the base colour.',
      'Match the example and open the right layer, turn the top and close it. If three edges remain, align the top centre before reading their cycle.'),
    chapter('l3e', 'Cycle the last three', "R U R' U R U R'",
      'Hold the finished base down. Check whether each loose edge can reach its home by a top turn without a flip.',
      'Follow one edge to determine the direction. Play the sequence with three clockwise top turns for the case shown.',
      'For the reverse cycle, invert the sequence. Check all four tips against their centres.'))]
  if (event === 'skewb') return [basics, path("Use Sarah's method",
    chapter('sarah', 'Orient the remaining corners', "R' L R L'",
      'Solve one centre and its four corners. Check that the side stickers agree in pairs. Hold this face down.',
      'Locate the opposite colour on each remaining corner. Match the model. The sledgehammer alternates right and left twists around diagonal axes.',
      'Check the corners again. Locate the opposite centre and bring it between them before the last four centres.'),
    chapter('hedge', 'Reverse the centre cycle', "L R' L' R",
      'Compare the three centres that move with the previous example. Point to the home of each one.',
      'Play the inverse sledgehammer. Trace the corners as well. A single trigger can disturb corners.',
      'For the last four centres, practise a trigger, a cube rotation and a second trigger. Check that the corners return before you count a clean solve.'))]
  if (event === 'minx') return [basics, path('Finish the Megaminx',
    chapter('s2l', 'Extend the solved faces', "R U R'",
      'Check the star and the five surrounding pairs. Choose a neighbouring centre with two solved edges beside it.',
      'Build a small star around that centre. Insert the matching corner and edge into the gap as shown. One click is a fifth of a turn.',
      'Work around the puzzle. Leave the opposite face open as your working layer until only its five pairs remain.'),
    chapter('minx-last', 'Orient the final star', "F R U R' U' F'",
      'Keep the last face on top. Count edges with the top colour facing up. Compare the gaps between those edges to the model.',
      'Open the front, do the four right and top turns, then close the front. Check all five arms before you move corners.',
      'On a full solve, orient the corners, then put the corners in order. Trace the final edge cycles against the five side centres.'))]
  if (event === 'sq1') return [basics, path('Finish Square-1',
    chapter('permutation', 'Read a three-edge cycle', '/ (3,0) / (1,0) / (0,-3) / (-1,0) / (-3,0) / (1,0) / (0,3) / (-1,0)',
      'After cube shape, separate the top and bottom colours. Order the corners on each layer. Use their side colours to find the homes of the narrow edges.',
      'Track the three misplaced edges. Match their direction to the model and check both cuts before each slash.',
      'Check the middle band and align the layers. If only two edges trade places, try the parity chapter.'),
    chapter('parity', 'Swap opposite edges', '/ (3,3) / (-1,0) / (2,-4) / (4,-2) / (0,-2) / (-4,2) / (1,-5) / (3,0) / (3,3) / (3,0)',
      'Align all corners. This parity case leaves two opposite top edges exchanged. Match their positions and the direction of the middle band.',
      'Step through each slash. The layers leave cube shape partway through. If a cut is blocked, check the sign of the last bottom turn.',
      'After the last slash, turn the top three units. Check both layers and the middle band.'))]
  if (event === 'clock') return [basics, path('Plan Clock execution',
    chapter('cross', 'Build the first cross', 'U2+ R3- D1+ L2- ALL1+',
      'Read the four hands beside the centre. Raise the two upper pins for U. Turn until the centre matches the hand below it.',
      'Move around the face. With the right pins up, match the centre to the left hand. Keep each matched hand linked to the centre on later turns.',
      'Once the cross agrees, raise all pins and turn to twelve. Flip around the vertical axis and repeat on the other face.'),
    chapter('execution', 'Set the corners', 'UR2+ UL3- ALL2+',
      'Work on the second face with its cross aligned. Raise just the upper right pin. Turn its wheel until the linked group matches the target you plan to align.',
      'For a full solve, keep one corner disconnected by lowering just its pin. Move the other hands together until the centre matches that corner.',
      'Reconnect the matched corner and disconnect the next one. When all hands agree, turn all to twelve. Check the back.'))]
  const even = event === '444' || event === '666'
  return [path('Reduce to a 3x3', base[0], base[1],
    chapter('pairing', 'Store a paired edge', "Uw R U' R' Uw'",
      even ? 'Use a solved corner to check the colour order of the movable centres. Find two wings with the same colours at equal distances from the middle.' :
        'Use the fixed middle edge as your colour reference. Match wings at equal distances on either side.',
      'Line up the wings in different slices. Slice to join them. Move the pair into the top layer and replace it with an unsolved edge before restoring the slice.',
      'Check all six centres. On larger cubes, repeat for each wing orbit. Count twelve complete edges before switching to outer turns.'),
    base[2], base[3], finish),
    path('Plan the cross with Yau',
      chapter('yau', 'Reserve three cross edges', 'F2',
        'Solve two opposite centres. Pair three cross edges and place them around the first centre in the order shown by a solved corner.',
        'Keep the empty slot available as you build the other four centres. Match the fourth cross edge to its centre and bring it down as shown.',
        'Pair the other eight edges without breaking the cross. On 4x4, practise storing three pairs, then two, then the final three.')),
    path('Recognise parity', ...(event === '444' ? [
      chapter('oll-parity', 'Flip one edge pair', "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2",
        'Find the single reversed pair. Put it at the front of the upper layer. Check that the two wings agree with each other.',
        'Turn both right layers for Rw and both left layers for Lw. Pause at each half turn to check your grip.',
        'Check the centres and the two stickers on top. Finish orientation before you test for a swap.'), parity] : []),
      chapter('wings-parity', 'Check the last two edges', "Rw U Rw'",
        'Use the wide turn to see which wings share a slice. Reset. Compare both colours of every wing in the last two edges.',
        'If both groups contain mixed colours, finish pairing before you diagnose parity. A reversed wing pair in one orbit needs a fix for that slice depth.',
        even ? 'After reduction, an odd count of oriented top edges indicates orientation parity. Two exchanged edge groups indicate permutation parity. Check the width before applying a fix.' :
          'Match each wing to the fixed middle edge. Once all wings agree, the middle edges follow ordinary 3x3 parity.'))]
}
