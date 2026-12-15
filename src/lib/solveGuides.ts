const step = (title: string, instructions: string) => ({ title, instructions })

const notation = step('Read the turns', "U, D, F, B, R and L mean up, down, front, back, right and left. Look straight at the named face. Turn clockwise for a plain letter, anticlockwise for a prime as in R', and halfway for R2. Keep the same front through a sequence.")
const corners = step('Insert the white corners', "Keep white down. Read the other two colours on a white corner. Turn the whole cube until its home is at bottom front right. Use U turns to put the corner just above it. Repeat R U R' U' until all three stickers match. If a white corner is trapped below, hold it at bottom front right and do that sequence once to lift it out. Repeat for all four corners.")
const twist = step('Turn yellow up', "Keep yellow on top. Put a twisted corner at top front right. Repeat R' D' R D two or four times until yellow faces up. Finish the last D. Turn only U to bring the next twisted corner to that spot. The lower layer looks wrong until you finish all the corners. Keep the same front throughout. Finally turn U to align the sides.")

const beginner = [
  notation,
  step('Gather four white edges', 'Start with the yellow centre up. Build four white petals around it. Before lifting an edge, turn U to free its landing spot. A white sticker facing down needs a half turn of the adjoining side. In the middle row, turn the face beside the white sticker to lift it. If white faces sideways in the top or bottom row, turn that face once to put the edge in the middle first.'),
  step('Match the cross', 'Turn U until the side sticker of a petal matches the centre below it. Turn that side halfway to send the white sticker down. Repeat for the other three petals. Check the four side colours against their centres. Keep white down for the rest of the solve.'),
  corners,
  step('Fill the middle row', "Find an upper edge with no yellow. Turn U to match its side sticker to a centre. Hold that centre in front. If the upper sticker matches the right centre, use U R U' R' U' F' U F. If it matches the left, use U' L' U L U F U' F'. If no usable edge is above, hold a wrong middle edge at front right and use the right sequence once to eject it. Repeat until two rows match on every side."),
  step('Make the yellow cross', "Look only at yellow edges on top. For a line, hold it left to right and use F R U R' U' F'. For an elbow, put its yellow arms at the back and left and use F U R U' R' F'. For a dot, use the line sequence once, then read the new shape. Stop when all four edges face up."),
  step('Match the yellow edges', "Turn U until at least two edges match the side centres. If all four match, continue. If two neighbours match, put them at the back and right by rotating the whole cube. R U R' U R U2 R' U swaps the front and left edges. If the two matches are opposite, do the same sequence once, then try the four U positions again."),
  step('Put the corners in their homes', "Check the three colours of each upper corner against the three centres around it. Ignore twists. Hold a correctly placed corner at top front right. Use U R U' L' U R' U' L once or twice to cycle the other three. If no corner is home, do it once from any side and check again."),
  twist,
]

function reduce(size: number) {
  const width = size - 2
  const even = size % 2 === 0
  return [
    step('Set the centre colours', even
      ? 'Centres can move. Pick a corner as a colour key and hold it with its three colours facing their intended sides. Note the opposite pairs on your puzzle. Check this order again after the sixth centre.'
      : 'The fixed middle sticker names each face. Hold your first target on top. Make a bar through that sticker before adding parallel bars on either side.'),
    step('Build the first two centres', 'Make a row of ' + width + ' matching centre stickers. Line up the row on the front and lift it into the top with an inner slice. Store completed rows clear of the next slice. Build the opposite centre next. When a slice displaces the first centre, turn the new row halfway around the destination face, then undo the slice.'),
    step('Finish the other four', 'Hold the solved centres on the left and right. Build one row at a time between front and top. Use vertical inner slices so those two side centres stay intact. For the last two faces, line up a wanted sticker with a wrong one, lift the slice, turn the top to move the new sticker clear and return the slice. Check every row before pairing edges.'),
    step('Match wings by distance', 'Find two edge pieces of the same colour pair at equal distances from the nearest corner. These wings share an orbit. ' + (even
      ? 'Start with the two innermost wings. Pair the next orbit around them until the strip is complete.'
      : 'Use the middle edge to decide which colour faces up. Add one wing on each side before moving to the next orbit.')),
    step('Join and store an edge', "Bring matching pieces to the front left and front right edges on different horizontal slices. Slide one across to join them. Turn the joined edge up, replace it with an unfinished edge using U, reverse the lift and undo the slice. If the pieces occupy the same slice, use R U R' F R' F' R to flip the front right edge before pairing."),
    step('Finish the last two edges', "When no spare edge remains, put matching wings at front left and front right in the same slice. Slide the left one to the right, do R U R' F R' F' R and undo the slice. Recheck both edges. If a pair is reversed within a single edge, put that edge at top front and follow the wing repair below."),
    step('Repair a reversed pair', "For the wings nearest the corners use 2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2. The leading 2 selects only the second slice in from that side. " + (size >= 6 ? 'For the next pair in, change each leading 2 to 3. Keep the trailing 2 on half turns. ' : '') + 'Check both colours and all centres before continuing.'),
    step('Solve the reduced cube', 'Treat each centre as one sticker and each complete strip as one edge. Follow the beginner 3×3 guide using outer turns only. ' + (even
      ? 'If only one or three top edges face up at the yellow cross, apply the wing repair to every orbit of the same top front edge. Then read the cross again.'
      : 'If an odd number of edges face up on the last layer, check the wings against the middle piece of each edge before you continue.')),
    ...(even ? [step('Check for a final swap', 'If only two edge groups or two corners have traded places, use ' + (size === 4
      ? '2R2 U2 2R2 Uw2 2R2 Uw2 U2. Uw2 turns the top two layers halfway.'
      : '2R2 3R2 U2 2R2 3R2 3Uw2 2R2 3R2 3Uw2 U2. Turn the second and third slices separately. The wide turn 3Uw2 moves all three upper layers together.') + ' This exchanges the front and back top edges. Recheck the top and finish the 3×3 steps.')] : []),
  ]
}

const letters = step('Give stickers addresses', 'Keep white on top and green in front. Name each face in the same order each time, for example U L F R B D. Give each face four letters, A to D on the first, E to H on the second and so on. Read clockwise as you look at each face. Begin at the top left for corners and at the top for edges. Use a separate list for each piece type.')
const trace = step('Follow the buffer', 'Choose one starting sticker as the buffer. Read all colours on its piece. Find the slot for those colours and record the letter where the first sticker belongs. Inspect the sticker at that letter and repeat. Stop when the buffer piece returns. For another cycle, name one unsolved sticker to start it and record its return before leaving that cycle.')
const recall = step('Rehearse and check', 'Group letters in pairs. Give each pair a familiar image and put the images in order along a route you know. Practise a list with the cube visible first. Then look away, recite the list and execute it. After the attempt, find the first target you missed. Record whether you traced, recalled or turned it incorrectly.')

function bigBlind(size: 4 | 5) {
  return [
    letters,
    step('Separate the lists', size === 4
      ? 'Choose your centre colour order using a corner. Keep separate lists for the four centres per face, the two wings per edge and the corners. For wings, point to the exact slot on one side of the edge. The two pieces with the same colours have different homes.'
      : 'Use the fixed centres as your colour key. Make separate lists for the four diagonal centres on each face, the four centres beside the fixed sticker, the wings, the middle edges and the corners. Choose one buffer for each list.'),
    trace,
    step('Choose centre targets', 'Prefer an empty target of the right colour over a centre that already matches. If your buffer colour returns, mark that cycle complete. Count four targets or solved stickers of each colour in each centre group. A centre can only move to a slot in its own group.'),
    step('Practise one cycle', "Start sighted with 2R U 2R' 2U 2R U' 2R' 2U'. The leading 2 selects one inner slice. Mark which three centres changed. Reverse the sequence to send them back. For a target pair, set the three stickers in those positions in the right order, perform the cycle and undo the setup. Check that the other pieces returned."),
    step('Check leftovers', 'Set aside the final letter of any odd list. A three-piece cycle uses two targets. Check the effect of your parity sequence on every other list before using it. Practise the wing and centre cases separately until you can name the pieces they affect without looking.'),
    recall,
  ]
}

export const solveGuides: Record<string, { title: string; instructions: string }[]> = {
  '333': beginner,
  '222': [
    notation,
    step('Use a corner as your colour key', 'Hold a white corner at bottom back left with white facing down. Its two side stickers tell you which colours belong on the left and back. Find another white corner that shares a side colour. Put it beside the first so that those two side stickers match.'),
    corners,
    step('Check the entire bottom layer', 'White should fill the bottom and each of the four sides should have a matching lower pair. Use these pairs in place of centres to decide which upper corner belongs above each slot.'),
    step('Place the upper corners', "Ignore twists. To swap two neighbours, hold them on the upper right and use R U R' U' R' F R2 U' R' U' R U R' F'. Rotate the whole cube about the vertical axis to choose another pair. Move one corner to its home, then sort the other three along the remaining sides without moving that corner."),
    twist,
  ],
  '333oh': [
    step('Plan your grip', 'Choose the hand you will use for the whole attempt. Test the first two turns slowly before timing. If a turn needs a grip change, decide where to make it before starting. Practise one cross and one corner at a time before linking them.'),
    ...beginner,
    step('Review one pause', 'Repeat the section that interrupted your grip. Try rotating the puzzle before the sequence, then try keeping the front fixed. Keep the version you can repeat without dropping the cube.'),
  ],
  '444': reduce(4),
  '555': reduce(5),
  '666': reduce(6),
  '777': reduce(7),
  '333bf': [
    letters,
    step('Pick the two buffers', 'Use the up sticker of the upper right edge and the left sticker of the upper back left corner. Trace the edges and corners separately. A sticker address names a particular side of a piece. The two stickers on an edge have different letters.'),
    trace,
    step('Handle a flip or twist', 'If a piece is in its own slot but faces the wrong way, break into it like a separate cycle. Record the entry sticker and then the sticker its colour points to. Leave the buffer itself out of the list. Recheck the trace if one list has an odd count and the other has an even count.'),
    step('Execute the edge letters', "Bring each target sticker to the up side of the upper left edge. Practise setups with L, D and the two-layer turns Lw and Dw. Use R U R' U' R' F R2 U' R' U' R U R' F'. Undo your setup in reverse order. Repeat for each edge letter."),
    step('Check parity before corners', "For these buffers and swaps only, if both lists have odd lengths, do R U' R' U' R U R D R' U' R D' R' U2 R' U' once between the lists. Skip it if both counts are even."),
    step('Execute the corner letters', "Use D, F and R turns to bring the named sticker to the underside of the bottom front right corner. Do R U' R' U' R U R' F' R U R' U' R' F R. Undo the setup. Check each target sighted before trying a full list from memory."),
    recall,
  ],
  '444bf': bigBlind(4),
  '555bf': bigBlind(5),
  '333fm': [
    step('Save a complete solution', 'Write down the scramble separately. Solve it once with a method you know and record your turns. Reset, apply the scramble and replay only your answer. Keep this verified solution while you experiment.'),
    step('Compare block starts', 'Find two adjacent pieces that already match. Extend them to a corner with two edges. Add a third edge and the next corner to make a larger block. Try a different start and compare both the move count and what remains unsolved.'),
    step('Try the inverse', 'Reverse the scramble and invert each turn. Solve that position, then reverse and invert your answer before testing it on the original scramble. Keep the two move lists separate.'),
    step('Shorten the joins', "Remove adjacent inverse turns. Replace two identical quarter turns with a half turn. Opposite faces commute, so R L R' becomes L. For a three-corner finish, test the cycle at several points in the answer and check which setup cancels the most turns."),
    step('Verify the answer', 'Start again on a solved cube. Apply the original scramble, then your written moves with no extra alignment turns. Check all six faces. Count each outer or wide face turn once, even a half turn. Whole-cube rotations do not add moves.'),
  ],
  pyram: [
    step('Match the tips', 'Point one vertex up and face a triangle towards you. Turn each small tip to match the stickers below it. A capital letter turns the tip together with the next layer. Read the direction while looking straight at that vertex.'),
    step('Choose a base', 'Pick a colour and find the one vertex whose centre pieces lack it. Put that vertex on top. Turn the other three large corners until the bottom shows three centre stickers in your colour.'),
    step('Insert the base edges', "Hold the empty base slot between left and right at the front. Bring its edge to the upper layer. R U R' drops the upper back edge into the slot. L' U' L inserts it with the other orientation. Use U turns to stage the edge. If it lands flipped, undo the insertion and try the other one. Either insertion also ejects an edge trapped below."),
    step('Place the last three edges', "Turn U to match the upper centre stickers to the side colours. Ignore flips and find each remaining edge by its two colours. R U R' U R U R' sends the upper left edge to the upper right, the right to the back and the back to the left. Do it twice for the reverse cycle."),
    step('Flip two edges', "If two edges are home but flipped, hold them on the two sloping sides of the front triangle. Do R' L R L' U L' U' L. Check all three lower edges and each small tip."),
  ],
  skewb: [
    step('Make a first face', 'Pick a centre with a matching corner. Add the other corners one at a time. Each neighbouring pair must show the same colour along its shared side. If the last corner points the wrong way, take it out, turn it on a different axis and restore the piece you moved.'),
    step('Read the axes', "Hold the finished face up. In these lessons D turns around the lower front right corner and R around the lower back right. Each twist is one third of a full turn as seen from that corner. Practise D' R D R' and its inverse R D' R' D on the model."),
    step('Orient the bottom corners', "Ignore the square centres. Match the bottom stickers to the corner example in Sarah's method. Try the four viewing angles with the solved face up. For the mirror case, use the inverse. If only two corners need a twist, try D' R D R', rotate the puzzle a quarter turn around its vertical axis, then repeat. Check the corners before moving on."),
    step('Put the bottom centre in place', "Hold its centre on the left. Do D' R D R', rotate the whole puzzle halfway about its vertical axis, then repeat the four turns and rotate back. This sends left to bottom, bottom to right and right to left while restoring every corner."),
    step('Finish the side centres', 'Turn the puzzle so the two solved opposite centres face front and back. The same sequence now cycles three of the four remaining centres. Keep a correct centre on top. Run the cycle once or twice to line up the other three. If none match, choose an angle that sends one centre home first.'),
  ],
  minx: [
    step('Build the first star', 'Find five edges carrying the first colour. For each one, move the other sticker to its matching side centre. Turn that side to place the edge beside the first centre. Look around the five side faces to check the star. One turn on this puzzle is one click, or 72 degrees.'),
    step('Fill five slots', "Hold the star down. For each gap, find the corner carrying the two adjacent side colours and the star colour. Position it above its slot and use R U R' to insert it when the sticker angle matches. Pair it with the edge carrying the same two side colours. If a pair is trapped in a wrong slot, open the slot, turn the loose piece away and close it."),
    step('Work around the middle', 'Choose a neighbour of the star with two edges already matched. Complete its smaller star and fill the gaps between the arms. Move around the puzzle one face at a time. Reserve the opposite face as a place to park loose pieces. Before proceeding, check that only its five edges and five corners remain.'),
    step('Turn the final edges up', "Keep the last face up. F R U R' U' F' flips the edges that start at the front and back right of the top ring. Put two wrongly facing edges there when possible. For two neighbouring wrong edges, put one at the front and the other on the right, apply the sequence and read the new pattern."),
    step('Cycle the edges', "Match side stickers with centres. R U R' U R U3 R' cycles the right, back left and back right edges. Front and left stay in place. Turn the puzzle to keep matched edges out of the cycle. Run the cycle twice for the reverse direction. Use U turns to check for a better alignment between cycles."),
    step('Place the corners', "Read each corner by its three colours. U' R' U L U' R U L' moves the front right corner to front left, front left to back left and back left to front right. Keep the two corners you want to preserve out of that group. Use the cycle twice to reverse it. Ignore twists until every corner is home."),
    step('Twist the corners', "Regrip so the final face is just below the front right edge. Work on the corner at the lower end of that edge. Repeat R U R' U' in pairs until its sticker matches the final face. Turn only that face between corners. Keep the same grip and finish all five positions before lining up the sides."),
  ],
  sq1: [
    step('Find a legal cut', 'A narrow edge takes one unit and a wide corner takes two. A pair of numbers gives top and bottom turns in units of 30 degrees. Positive means clockwise looking directly at that layer. A slash turns the right half over. Both ends of the cut must fall in gaps on both layers. Never force a blocked cut.'),
    step('Collect the corners', 'If both layers already alternate corners and edges, keep that shape. Otherwise, find or build three adjacent corners that fill half a layer. Park them on the lower left. Keep that half still while you make another group of three upstairs. Slice the groups together to put six corners below.'),
    step('Return to two squares', 'Count the narrow pieces along the shorter gap between the two remaining top corners. This gives five possible cases, zero through four. Match that gap and the direction of the cut to a cube shape diagram. Follow its slices until each layer alternates four wide and four narrow pieces. Align the sides before sorting colours.'),
    step('Separate the corners', 'Keep the layers square after each exchange. Park two bottom-colour corners on the lower left. Pair the other two above, line them up on the right and slice them down. If the middle band has a step, use / (6,0) / (6,0) / (6,0) to straighten it.'),
    step('Separate the edges', 'Bring a misplaced top edge to the front and a misplaced lower edge to the right. Use (1,0) / (0,-3) / (-1,2) / (1,1) / (0,-3) / (0,3) / (-1,0). This exchanges the two targets and swaps two other top edges. Repeat until each face has one colour.'),
    step('Place the corners', 'Match the side colours of adjacent corners. With the puzzle square, (1,0) / (3,0) / (-3,0) / (3,0) / (3,0) / (6,0) / (-1,0) swaps the top front right and back left corners and the two lower right corners. Turn the layers to choose those pairs. Turn the puzzle over to put the diagonal swap on the other layer.'),
    step('Place the edges', 'Line up both corner layers. Compare the loose edges with the three-edge cycle in the lesson. Turn a layer to position its targets, perform the cycle in the required direction, then undo the setup. When only a single swap remains, use the parity lesson to exchange opposite edges, then finish the remaining cycles.'),
  ],
  clock: [
    step('Find the next hand', 'A raised pin links the four hands around it. Turn a wheel beside a raised pin. With only the two top pins raised, the centre moves with the upper and middle rows. The bottom middle hand stays still. Read how many marks separate it from the centre.'),
    step('Match the first cross', 'Raise only the top two pins and turn until the centre matches the bottom middle hand. Switch to just the right two pins and match the left middle hand. Use the lower two pins to match the top middle hand, then the left two for the right middle hand. Each matched hand now follows the centre.'),
    step('Turn the first cross to twelve', 'Raise all pins and turn until the five cross hands point to twelve. Ignore the corners. Flip the puzzle around its vertical axis. Use the same four pin pairs on this side. Stop when the five hands agree.'),
    step('Match all corners', 'Lower only the pin at the top left. Turn a wheel beside any raised pin until the centre matches the stationary top left hand. Raise that pin and lower the next one. Repeat for the other three corners. Keep exactly one pin down during each turn.'),
    step('Finish and check', 'Raise all four pins. Turn all nine hands together to twelve. Check the reverse side too. If a hand missed by one mark, repeat the step that isolates that hand before turning the whole face again.'),
  ],
}
