# Puzzle timing

## Fewest moves

Choose FMC in Timer. Select Start attempt, then type a solution. Cadence keeps the scramble in view and pauses background work until you save or cancel. Separate turns with spaces or line breaks. Each face or wide turn counts once, including half turns. For example, `R U2 Fw' x` costs three moves. Rotations use `x`, `y` or `z` and cost zero moves. Expand repeats and commutators before you paste them.

Check and save applies the solution to the scramble. If the cube stays scrambled, the editor keeps your text and the timer continues. A successful check saves the move count through the solution text. The duration ends when you press the button. This is practice scoring. Cadence does not enforce a competition time limit or judge whether a solution derives from the inverse scramble.

Solves shows the move count first. Open an attempt to read the solution, see the elapsed time or mark a DNF. Best and mean use successful solutions. The mean of three includes the last three scored attempts. A DNF makes that mean a DNF. Older attempts without a solution keep their time and show "No count".

## Blindfolded solves

For 3BLD, 4BLD and 5BLD, hold Space or the timer and release to start memo. Press Space or tap once to start execution. Press or tap again to finish. Escape cancels the attempt. All three events skip inspection.

With a Stackmat or GAN timer, press Space or tap after memo and stop on the device. If you skip the memo split or type a time, Cadence saves just the total. A connected smart cube does not start blind attempts.

Mark a failed attempt as DNF. Accuracy is the percentage of attempts without a DNF. The memo and execution times exclude penalties.

## Clock

With scramble previews on, the dials show the result of the scramble. Use the previous and next move buttons to step through it. The displayed side changes at `y2`. Flip shows the opposite side without changing the scramble. Open a Clock result in Solves to review it even when previews are off.

## Storage and export

Cadence keeps elapsed milliseconds in `Solve.time`. For FMC, `Solve.solution` holds the optional notation. For blind attempts, `Solve.splits` holds the memo end and the total in milliseconds. Sync and Cadence backups keep both fields. No database migration is needed.

The csTimer export puts FMC notation in the comment and keeps the duration in the time field. It includes the memo split in the csTimer time array. Use a Cadence backup to restore scored solutions. The csTimer importer treats comments as text.
