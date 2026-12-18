# User guide

How to time solves, manage sessions, read Insights, learn and practise, and move your history in and out. Smart cubes and external timers have their own page: [Smart cubes and timers](smart-cubes.md).

## Timing a solve

1. Read the scramble at the top and scramble your cube. The cube net in the corner shows what it should look like.
2. Hold space, or touch and hold anywhere on a phone, until the time turns green.
3. Let go to start. Everything except the time fades out.
4. Press any key, or touch the screen, to stop.

The result appears with OK, +2, DNF and delete buttons. Penalties apply straight away. If you delete a solve by mistake, press Undo in the message that appears.

| Key | What it does |
| --- | --- |
| Space | Hold and release to start. With inspection on, press once to start inspecting. |
| Any key | Stops a running solve |
| Escape | Cancels inspection or a running solve; closes dialogs and the solve drawer |
| ← and → | In the solve drawer, move to the newer or older solve |

The arrow next to "Next scramble" goes back to the previous scramble. The copy button copies the current one.

### Motion and performance

In **Settings → Appearance**, enable **Reduce motion** for shorter transitions and immediate statistics updates. Cadence also follows your device’s reduced motion preference.

**Performance mode** reduces motion and shows live times in tenths of a second. Your final result still uses your selected decimal precision. **Settings → Timing → While solving** also lets you show whole seconds or hide the clock during a solve.

### Typing times in

To record times from another timer, choose input > Type times in, type the time and press Enter. Cadence reads times the way csTimer does:

| You type | Saved as |
| --- | --- |
| `1234` | 12.34 (digits alone fill from the right) |
| `12345` | 1:23.45 |
| `12.34`, `1:02.50` | as written |
| `12.34+` | 12.34 with +2 |
| `DNF` | a DNF |

### Inspection

Turn on Inspection in Settings, or tap "inspection off" above the scramble. Pressing space then starts the WCA 15 seconds.

- A voice calls out 8 and 12 seconds. Pick male, female or off.
- Starting after 15 seconds adds +2. After 17 seconds, the solve is a DNF.
- Blindfolded events skip inspection.

### Phases

A connected smart cube splits each solve into four phases on its own, named after the method in Settings > Timing > Method:

- CFOP: Cross, F2L, OLL, PLL
- Roux: First block, Second block, CMLL, LSE

A bar under the time shows how long each phase took. Timing with the keyboard, touch or an external timer gives no splits: a press always stops the timer.

### Other timing settings

| Setting | What it does |
| --- | --- |
| Hold to start | How long space or a touch must be held before the time turns green, from instant to one second |
| While solving | Shows the running time, only whole seconds, or nothing |
| Precision and preview | Two or three decimals, and whether the scramble preview is shown |
| Keep the screen on | Stops a phone or laptop from dimming or locking while Cadence is open |

## Sessions

Choose **Solves → More → Session goal** to track your last five attempts. For timed events, enter a time in seconds. A result must beat the target after penalties. For fewest moves, enter the maximum move count. For blindfolded events, choose how many successful attempts you want out of five. A DNF counts as a miss.

Progress appears in Solves and in the optional Goal timer widget. Click the goal in Solves to edit it. Save an empty field to clear it. When importing solves from a Cadence backup, a matching session keeps its existing goal.

Use **More → Collect scrambles** to [practise selected attempts in Learn](learning.md#collect-scrambles-from-solves).

Each session belongs to one event and keeps its own averages.

The Solves page lists the current session's solves, newest first and grouped by day, with ao5 and ao12 for each. Pick another session from the menu at the top. "More" holds New session, Rename, Delete session, Import from csTimer, Archive and Merge into….

The session menu above the timer shows each session's event and solve count.

- Archive hides a session from that menu without deleting anything. Archived sessions sit under "Archived (N)" at the bottom; picking one there unarchives it. The open session always shows.
- Merge into… moves every solve of the current session into another session of the same event, then deletes the emptied session.

Changing the event above the timer switches to your session for that event, or makes one. If the current session has no solves yet, Cadence changes that session's event instead.

The averages beside the timer can cover the current session or every session of its event. Use the switch at the top of that panel, labelled with the session name and, for example, "All 3x3". A few details:

- The All view leaves out drill solves.
- ao100 and ao1000 appear once there are that many solves.
- Each device remembers its own choice.

The solve drawer opens when you click a solve. It shows the date, penalties, the phase bar, the scramble with a cube net and a comment field. Smart cube solves also get the full reconstruction and a 3D replay.

## Insights

Insights describes the current session, or every session of the same event with the switch at the top right. The top shows your solve counts, best single, averages and standard deviation. Below that:

- Progress shows individual solves and your choice of rolling ao5, ao12, ao50 or ao100. Hover or drag across the chart to inspect a solve. Larger histories offer the last 50 or 500 solves alongside the full history. Averages at the left edge still include earlier solves.
- Where your times land: how many solves fall in each time bucket. The highlighted bar holds your current ao12.
- Day by day: the daily mean and best over your last 60 practice days.
- Phase averages and PBs: phase averages when your solves have splits, and a timeline of personal bests.

## Learn

Choose a puzzle in Learn to explore it without switching your timing session. On a phone, use **Browse lessons** to open the list. The [learning guide](learning.md) explains how to follow a method, practise recognition and save personal algorithms. The 3×3 and one-handed libraries also contain 57 OLL cases and 21 PLL cases.

Choose **F2L pair practice** on 3×3 or one-handed to time recognition and insertion separately. For blindfolded events, **Blindfold memo** lets you practise sticker recall with your own letter scheme. Both work without a smart cube and keep practice results separate from solve averages.

Use the arrows for one move at a time, or Play for the whole sequence. Reset returns to the example position. Hide moves to test recognition. At the end of the steps, rate three attempts. A miss schedules another review in ten minutes. Each consecutive clean attempt doubles the review interval from one day up to 30 days. Open **Due** to find reviews.

**Save** bookmarks a lesson. Use **Notes** for a reminder. To revisit a particular scramble, open its solve and choose **Practise this scramble**. Saved or practised scrambles are available under Previous scrambles while the original solve exists.

### Editing a theme

Go to **Settings → Appearance → Edit theme**. Start with a preset or an installed theme. Change the colours and check the sample timer. **Preview across settings** temporarily applies valid changes. **Cancel** or leaving Appearance restores the previous look.

Expand **Timer and 3×3 sticker colours** to adjust font, size, weight and the six colours of the flat cube net. The animated puzzle viewer uses its own colours. Timer size stays within the available width.

Choose one puzzle or all puzzles. A puzzle-specific choice takes precedence. **Update theme** changes every puzzle that uses that theme. Use **Save a copy** for an independent version. **Export JSON** shares the design without solve history. Import it under **Extensions → Add or share**. Saved custom themes travel in full backups. Choose the System swatch to follow the device's light or dark setting.

### Layout and extensions

In **Settings → Layout**, choose a puzzle and screen size. Wide layouts apply from 1200 × 700 pixels. Compact layouts place extra information below the time. Minimal hides optional panels, Balanced restores the default layout, and Detailed adds more recent results. The smart cube view has its own layout.

In **Extensions → Timer tools**, choose All puzzles to set defaults, or one puzzle to override them. The metronome starts when you press Play below the timer. Target time compares the latest result with your goal. Custom average uses the last configured number of solves. Five-solve rounds group results in session order and show the average at the end of each group. The [timer tools guide](timer-tools.md) covers the competition simulator, race targets, statistics, OBS capture, cross planner and Move studio.

The [layout editor](layouts.md) lets you move, hide and resize widgets. The [extension guide](extensions.md) explains the catalogue, permissions and pack format. See [puzzle timing](puzzle-timing.md) for Clock, blindfolded attempts and fewest moves.

Open **Extensions → Library** and choose **Install** beside a community pack. Select its title to open Learn. Open **Add or share** to preview a public JSON link, copy a shareable preview link or import a local file. Use **Add a library** for a whole collection, or **Create a library** to share selected packs. See [Extensions](extensions.md) for the formats, update controls and starter repository.

### Interactive lessons

In **Extensions → Add or share → Create a lesson**, choose a puzzle, enter a title and add one step per line. Paste a setup or select **Use last scramble** to copy the last result from the active session. Preview the lesson, then install it locally or export it to share. Exporting a scramble shares its moves, without the solve time, notes or session history.

**Setup** plays from a solved puzzle. **Algorithm** starts from the prepared position. **Result** shows the position after both sequences. A setup without an algorithm gives you a position to inspect. Switch between the 3D model and **Show net** where supported. Clock and Square-1 use flat diagrams.

### Lesson pack format

Cadence v0.2.0 accepts version 1 text packs. The interactive importer also accepts version 2. Choose **Download example** for a working JSON file or try this 3×3 example.

```json
{
  "version": 2,
  "id": "corner-return",
  "event": "333",
  "title": "Corner return",
  "states": { "lifted": "R U' R'" },
  "lessons": [
    {
      "id": "trace",
      "title": "Spot the corner",
      "state": "lifted",
      "steps": ["Find the corner that left the bottom layer."]
    },
    {
      "id": "insert",
      "title": "Put it back",
      "state": "lifted",
      "alg": "R U R'",
      "steps": ["Predict where the corner will land.", "Play the algorithm and check."]
    }
  ]
}
```

- Define reusable positions in `states` as moves from solved. Each lesson can reference one with `state` or specify its own `setup`. Use only one of those fields.
- With just `alg`, Cadence builds the starting position by reversing the algorithm. Use `"setup": ""` to start solved. An algorithm may end in a partially solved position.
- Use up to 100 space-separated moves per sequence, within 1,024 characters. Write out repetitions. Square-1 uses pairs and slashes such as `(1, 0) /`. Clock uses moves such as `UR3+ ALL2-`.
- Each file has one [event ID](../src/lib/events.ts), up to 32 states and 1–32 lessons. Each lesson has 1–10 steps, each up to 500 characters. Titles allow 60 characters. Use 1–40 lowercase letters, digits or hyphens for IDs, starting with a letter or digit. Keep files within 64 KiB.
- Choose **Add pack**, select the file and inspect the lesson selector before choosing **Install pack**. Cadence checks all sequences against the puzzle. A pack cannot run scripts.

Layouts, tools, lesson packs, progress and notes stay on your device. Save a full Cadence backup before clearing data. A csTimer export contains only solve history.

## Suggested practice

Insights shows practice suggestions when enough evidence is available for the selected session or event. Switch back to the same scope to check progress on a suggestion.

### What it looks for

Each check runs only once there is enough data to trust.

- **A slow phase.** Needs 60 or more solves with smart cube splits from your current method. Cadence compares your last 20 with your best stretch of 20, and flags any phase more than 0.3 s slower. CFOP and Roux splits are never compared, and switching method ends a phase you were working on.
- **Slow solves.** Over your last 50 solves (25 at least), how much the solves more than 20% above your median raise your mean.
- **Warm-up.** Across sittings of 10 solves or more, whether your first 3 solves are slower than the rest. A sitting ends at a break of 10 minutes.
- **Fatigue.** Across sittings of 30 solves or more, whether your last 10 are slower than the middle.

### Working on a finding

The finding that would save the most time per solve comes first, with a short drill.

Press Work on this and Cadence notes where you started. From then on it shows the before and after, for example `F2L: 10.60 → 9.80 s over 24 solves`, until you press Done with this. The finding you work on syncs with your other settings.

### Drills

On 3×3 and one-handed, a slow F2L, OLL or PLL also gets a Practise this button, and F2L gets Last slot only too. Each opens the timer in drill mode, with scrambles that leave everything before that phase solved:

| Drill | Already solved |
| --- | --- |
| F2L | the cross |
| Last slot | the cross and three pairs |
| OLL | F2L |
| PLL | F2L and OLL |

Scramble with white on top and green in front as usual. The drilled pieces end up on the bottom, so turn the cube over to start. A bar above the scramble shows the drill, how many solves you have done and their mean.

For OLL and PLL, Cases lets you choose which cases come up. OLL cases are grouped by shape, such as Dot, Fish or Small L, and you can turn a whole group on or off. With no case picked, any case can come up.

Drill solves go to their own session, such as `3x3 drills`. Suggested practice and the "All 3x3" view leave them out, so practice never changes your stats. End drill takes you back to the session you were in.

Drill mode belongs to the device it was started on and does not sync. The drill solves themselves do.

## Bringing your history over from csTimer

1. In csTimer, open Export and choose Export to file.
2. In Cadence, open Settings. Click Choose file under Import from csTimer, or drop the file anywhere on the Settings page.
3. Check the preview. It lists every session in the file, how many solves each adds, and whether it tops up a session you already have or becomes a new one.
4. Click Import. Cadence opens the biggest imported session.

Re-importing is safe. Solves you already have (same finish time, time and scramble) are skipped, and a session with the same name and event as one of yours is topped up rather than duplicated. So you can keep timing in csTimer for a while and import a fresh export now and then.

A Cadence backup file imports the same way.

## Backups and export

Settings > Your data > Export saves either a full Cadence backup (`.json`) or a file in csTimer's format, so your solves can go back to csTimer.

A Cadence backup includes sessions, solves, layouts, extension settings, lesson packs, bookmarks, notes and review schedules. Keep the file private. The csTimer export contains solve history.

Open **Settings > Your data** and choose the backup file. Cadence skips duplicate solves. Select **Restore layouts** in the preview to restore preferences and learning data too. Matching entries in the backup replace the local ones. Other packs and notes stay on the device. You can restore preferences even when every solve is already present. Earlier backups still import solve history. The receiving device keeps its automatic update setting. Start a puzzle pack practice session again after restoring.

The desktop app also backs up on its own. Once a day while it runs, it saves `cadence-backup-YYYY-MM-DD.json` to a `backups` folder inside its data folder. It keeps the newest seven. Settings > Your data > Automatic backups > Open folder shows them, and any of them imports like an exported backup.

In a browser, Cadence asks for persistent storage so the browser is less likely to clear your solves. Signing in to sync or installing the app is still the safer way to keep them.

Settings > Your data > Delete everything removes all sessions and solves from this device. If you are signed in, it signs this device out first, so the copy in your account stays.

## Sync

Sign in under Settings > Account with your World Cube Association account. You don't need to have competed; any WCA website account works.

Once you're signed in, Cadence syncs:

- a couple of seconds after each change
- when the app comes back to the foreground
- when the device goes online again
- every five minutes

The account row shows when it last synced, and Sync now runs one straight away.

What syncs: sessions, solves, penalties, comments, smart cube moves and rotations, and settings such as theme, inspection and method.

What stays on each device: settings that describe the device rather than you. That's the input (keyboard, Stackmat, smart cube), the session currently open, and Share diagnostics.

When devices disagree, the later change wins. One exception protects your solves: if you delete a session on one device while another device has unsynced solves in it, those solves are kept and the session comes back.

Signing out keeps your solves on the device. Delete synced data erases the copy kept for syncing and signs out every device; each device keeps the solves it already has.

## Installing and updates

See [Install](../README.md#install) in the README for phones, browsers and the desktop apps.

Open **Settings → About → Check for updates** to check manually. If an update is already available, the button shows **Reload** in the browser, **Restart** after a desktop download, or **Download** for desktop packages you update yourself.

Update prompts wait until your solve ends. If you dismiss one, you can still apply the update from **Settings → About**. If a check fails, reconnect and try again there.

After an update, the timer offers a short What's new list that opens only if you tap it. The same list, the version you run, and links to star or share the project are under Settings > About.

Once you have used Cadence for a while (100 solves over 3 days, then 300 solves), it asks once each whether you would star it and share it. Closing either message means it never asks again.
