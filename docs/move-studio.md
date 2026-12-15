# Move studio

Enable **Move studio** in **Settings > Extensions** for one puzzle or all puzzles. Open it below the standard timer. You can practise with a keyboard and mouse or a touch screen.

## Replay a solve

The editor opens the last solve for the current puzzle. Cadence fills in captured smart cube turns and labels the phases it can detect. For a manual solve, enter the moves yourself. **Current scramble** loads the timer scramble. **Try an example** loads a short sequence with a matching starting position.

Enter one step per line. Put a name after two slashes. For example, start with the scramble `R U2` and enter these moves.

```text
U2 // Top
R' // Right
```

Choose **Full replay** or select a step. Each step starts where the previous step ended. Use the playback controls to slow down or inspect a single move. **Result** shows the final position of the selected sequence. The status beside the step selector describes the whole reconstruction.

Cadence accepts up to 512 moves including the scramble. Separate moves with spaces. Write out repeats and commutators. The count excludes the scramble and whole puzzle rotations. A half turn counts once. On Square-1, a pair and a slash count separately. This count describes the written sequence. For puzzles other than 2×2 and 3×3, the final check compares the exact model position, so a change of orientation can affect the result.

Choose **Export text** to save or share the scramble, steps and labels. Loading another sequence or closing the dialog discards edits. Your original solve stays unchanged.

## Recognise a case

Open **Algorithm explorer** and search for a title, shape or move sequence. The list includes examples for your puzzle, algorithms in installed lesson packs and the 3×3 last layer cases for 3×3 events.

Select a case to play it. Choose **Quiz me** to identify a position among the filtered cases. After you answer, Cadence shows the case and its moves. **Edit moves** replaces the current reconstruction with that example.
