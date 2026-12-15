# Timer tools

Open **Extensions → Timer tools** and pick a puzzle or **All puzzles**. Each tool stays off until you enable it. Show the Extensions widget in your layout to use the tools.

## Practice

**Race a previous solve** lists the latest 12 attempts in this session. Choose a finished solve. After each new attempt the timer shows how much faster or slower you were. Choose **Five against median** after 12 attempts to race a fixed target for five solves. The median ignores DNFs. A DNF during the race counts as an attempt with no win. Changing sessions clears the target.

**Competition simulator** starts a fresh round with the next attempt. Choose a mean of three or a trimmed average of five. The standard timer applies 15 seconds of inspection during the round, except for blind events and typed times. The inspection preference returns after the last attempt. You can edit penalties and see the score change. End the round to clear the scorecard. The solves stay in the session.

**Custom statistic** uses the sample size in Custom average. Choose a trimmed average, mean, median of successful solves, or success rate. An unfinished window shows no score.

Use the [cross planner](cross-planner.md) on the current scramble or [Move studio](move-studio.md) to explore algorithms and reconstruct a solve.

## Stream the clock

Enable **OBS capture**, then select **Open OBS window** on the timer. Allow the popup. Add **Cadence timer capture** as a Window Capture source in OBS. Add a Chroma Key filter for green. Keep the capture window visible so the operating system can draw it.

The window receives the displayed time and a start timestamp over a local browser channel. It draws its own frames. The hidden timer setting also hides the running time there. Close the window to stop capturing. Typed input has no live clock.
