# Learn

Choose a puzzle in Learn, then choose a goal. On a phone, open **Browse lessons** first. Each goal has an ordered list of chapters. The count beside a goal shows how many chapters you have completed.

Open **Solving guide** for a walkthrough of the selected event. The [references](solve-references.md) include Square-1 shape diagrams and longer demonstrations. The large blindfolded guides cover practice sequences and leave advanced parity cases to the references.

For a chapter example, start with a solved puzzle. Select **Setup** and follow the moves. Switch to **Algorithm** to play the solution. Use the arrow buttons to step one move at a time. **Result** shows the final position. A lesson pack can also show a position without a solution.

**Highlight pieces** dims or masks stickers outside the exercise on supported cube chapters. Turn it off to check the whole puzzle. Use **Show net** to see hidden faces. Square-1 and Clock use a flat view.

## Choose a path

| Puzzle | What to practise |
| --- | --- |
| 2x2 | Build a face with Ortega, then read the bars on both layers. Compare the same top pattern over a solved layer for CLL and a bottom swap for EG. |
| 3x3 | Learn the CFOP cross, pairs and last layer. Track the next pair during insertion. Try two Roux blocks and the last six edges, or start ZZ with edge orientation and a line. |
| 4x4 | Build centres, pair wings and try Yau. Compare a flipped pair with two exchanged pairs. |
| 5x5 | Match the wings to each fixed middle edge. Check the last pair before the 3x3 stage. |
| 6x6 and 7x7 | Pair wings at the same distance from the middle. The flip example targets the outermost wings. |
| One-handed | Plan finger positions, spot regrips and practise an edge cycle. |
| Pyraminx | Align the tips. Build a V, insert the missing edge and read the last three edges. |
| Skewb | Follow Sarah's method. Compare the two triggers and trace a three-centre cycle. |
| Megaminx | Build the star and adjacent faces. Place the last star edges and practise corner twists. |
| Square-1 | Check the cut, restore cube shape and separate the layers. Compare a three-cycle with an opposite edge swap. |
| Clock | Follow linked hands, align the cross on each side and practise pin changes. |
| 3x3 blindfolded | Trace stickers, break cycles and rehearse a corner commutator. |
| 4x4 and 5x5 blindfolded | Memo centres and wings separately. Compare the two commutators one move at a time. |
| Fewest moves | Test blocks and inverse starts. Write a solution, cancel adjacent turns and try a corner insertion. The counter counts face and wide turns. Use the Timer editor to check the solution against a scramble. |

These are worked positions. Match the angle and affected pieces before using a sequence on another scramble. The method paths cover selected cases. The separate 3x3 and one-handed libraries include all 57 OLL and 21 PLL cases.

## Review and practice

**Recognition quiz** shows a position without its moves. Pick the sequence that solves it. In the OLL and PLL libraries, identify the case after a random top adjustment. Choose **Study answer** to replay it at the lesson angle. Quiz scores last until you leave the quiz.

After the last step, choose **Practise**. Rate three attempts to complete the chapter. A miss schedules a review in ten minutes. A clean attempt starts at one day. Each consecutive clean attempt doubles the interval up to 30 days. Quiz answers do not change this schedule.

**Timed practice** opens a separate 3x3 or one-handed drill session. In a case chapter you can practise that case alone. **Session timer** and **Session Insights** open the active session. Changing the puzzle in Learn leaves that session alone.

## Personal algorithms and collections

Open **My collections and algorithms**. Type a collection name or select an existing one. Filter the library by that name to review its chapters. Removing the last chapter removes the collection.

Enter an alternative in plain moves separated by spaces. Cadence checks the moves against the puzzle and the original setup. It requires the same final position, including the final turn. A valid OLL solution that leaves a different permutation will fail this check. Use **Original** to return to the written instructions.

The web app caches the lessons and puzzle models after its first successful service worker installation. Desktop bundles them with the app. Reviews stay in local storage on this device. Clearing site data removes them.

## Links and storage

Use `#/learn?event=333&lesson=lookahead` to open a chapter. Other 3x3 IDs include `cross`, `corner`, `pair`, `oll`, `last`, `pll`, `roux`, `cmll`, `lse`, `zz` and `eoline`. Existing case IDs keep their original spelling, such as `OLLOLL%2027` and `PLLT`. Pack chapters use `pack-id/lesson-id`. The existing `pack` and `solve` links still work.

Each `cadence:reviews:<event>` key contains a JSON object indexed by lesson ID. Keep the existing optional `note`, `saved`, `tries`, `streak` and `due` fields. Preserve these optional fields too.

| Field | Type | Meaning |
| --- | --- | --- |
| `opened` | number | Unix milliseconds when the chapter opened. The latest available chapter resumes unless a link selects another. |
| `step` | number | Zero-based step index. The step count opens practice. |
| `attempts` | boolean[] | Up to three results in the current set. True means clean. |
| `recognition` | boolean[] | The last five recognition answers for this case, oldest first. |
| `letters` | string | 24 distinct uppercase letters for a blindfold sticker scheme. |
| `pairResults` | array | Last 10 attempts per pair with recognition and execution in milliseconds and a clean flag. |
| `completed` | boolean | The learner has finished a set. Old entries use a positive streak when this field is absent. |
| `variants` | string[] | Personal move sequences, each up to 1,024 characters and 100 moves. |
| `collections` | string[] | Collection names, each up to 40 characters. |

## Recognition practice

Choose **Recognition quiz** for five questions. Cadence prioritises recent misses and avoids repeating a case until it runs out of fresh positions. A miss stays in rotation until two correct answers. Recognition results stay separate from timed solves and lesson completion. At the end, review individual missed positions. For OLL and PLL, **Time missed cases** starts a drill using only the cases you missed, in a separate drill session.

## F2L pair practice

Choose **F2L pair practice** on 3×3 or one-handed. Start solved, white up and green facing you. Apply the setup, then choose **Start recognition**. Press **Recognised** when you know the insertion. Finish with **Inserted** or **Missed**. Space activates the focused button. Both splits include the time you take to press the button.

The six setups cover left and right insertions with three other slots solved. Replay the solution after an attempt or repeat the same setup from solved. Each case keeps the last ten attempts. Misses count toward accuracy and only clean attempts contribute to the two averages.

## Blindfold memo

Choose **Blindfold memo** for corners on 3×3, 4×4 or 5×5 blindfolded. The 3×3 also has edges. These are sticker recall drills. They do not trace a scramble or cover wings and centres.

Use A–X or save 24 distinct letters for each puzzle and piece type. Enter four letters per face in U, L, F, R, B, D order. Read clockwise from the top left corner or top edge. Check the net before saving.

Choose 2, 4, 6 or 8 stickers. Advance one at a time and type the letters in order. Spaces between pairs are optional. Cadence scores each position and keeps the last five whole-sequence results at each length.

Both exercises save locally with Learn progress and travel in a JSON backup. They leave session averages unchanged.

## Method references

The 2x2 guide follows [J Perm's method families](https://jperm.net/2x2/faster). The Skewb chapters use [Sarah Strong's method](https://sarah.cubing.net/skewb/my-method.html) with the player's axis names. The large cube chapters use [Yau's stage order](https://speedcubing.org/pages/4-4-yau-method-tutorial-learn-3-2-3-edge-pairing) and the [inner slice parity sequence](https://rubik-cube.net/guide/5x5/). The last-layer examples use [Ranzha's Square-1 cases](https://ranzha.cubing.net/square-1/pll.html), [Pyraminx edge cycles](https://rubik.rossmel.com/en/cube/pyra) and the [Megaminx guide](https://speedcubing.org/pages/how-to-solve-a-megaminx).

## Collect scrambles from Solves

Choose **Solves → More → Collect scrambles**. Select attempts across pages, enter a new or existing collection name, then choose **Open in Learn**. The collection filter also includes any lessons with that name. On mobile, open **Browse lessons** to see the list.

Use **My collections** in a lesson to remove a tag. Collections refer to the original solves. Deleting a solve also removes its scramble from the list. Include those solves when moving your collections with a JSON backup.
