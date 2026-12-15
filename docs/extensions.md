# Extensions

Open **Settings → Extensions**. Choose **Install** beside a pack. Its row lists what Cadence will do with the data. Select an installed lesson title to open Learn. **Export** saves a JSON copy. **Remove** deletes the pack and clears its active settings. It keeps saved solves and lesson notes.

Use the switch beside a lesson pack to hide it in Learn and Move studio and pause automatic updates for that pack. The switch applies to the puzzle named on the pack. Your notes and progress stay on the device.

To apply a theme to one timing event, select that puzzle at the top of Extensions and choose **Apply**. **Reset** returns that puzzle to the global theme. Choose **All puzzles** to set the global theme. A puzzle-specific choice takes priority.

The catalogue includes [seven community packs at revision 4a3d659](https://github.com/Serendeep/cadence-extensions/tree/4a3d6595704314eb0718af9ca2d01de213d97275), licensed under GPL version 3. Cadence bundles them so you can install them offline. New catalogue entries ship with app updates.

## Updates

**Check for updates** downloads the installed community pack and applies valid changes. **Automatic updates** starts off. If you enable it, Cadence checks after startup and every 24 hours while open. It cancels checks during inspection and solves. A change of puzzle or lesson format requires approval. Use **Check for updates** to review the old and new access. A failed check leaves the installed copy in place.

Cadence requests only the bundled paths on the main branch of Serendeep/cadence-extensions at raw.githubusercontent.com. GitHub receives the request for that file. Cadence sends no credentials, referrer or solve data. It rejects redirects, limits each download to 65,536 bytes and times out after 10 seconds. It checks the ID, fields and puzzle moves before replacing a pack. Local imports and the bundled examples never request updates.

## Write a pack

Use **Add pack** to check a local JSON file and review its access. Each pack needs a unique ID of 1 to 40 lowercase letters, digits or hyphens. Start with a letter or digit. Titles allow up to 60 characters. Cadence accepts up to 32 packs of 65,536 bytes each. It rejects unknown fields. Packs cannot supply JavaScript, stylesheets or network requests.

- [Text lessons](../src/catalogue/packs/first-layer.json) add steps to Learn. [Interactive lessons](../src/catalogue/interactive/corner-return.json) can also play moves. See the [lesson format](user-guide.md#lesson-pack-format).
- [Tide](../src/catalogue/examples/tide.json) uses version 1 and kind `theme`. Choose a `base` of `graphite` or `paper`. Supply a six-digit hex `accent` with a leading hash. Use a light accent on graphite or a dark one on paper. Cadence chooses black or white button text. Choose **Apply** to use the theme. **Reset** restores your previous theme.
- [Pocket cube warmup](../src/catalogue/examples/pocket.json) uses version 1 and kind `puzzle`. Choose an [event ID](../src/lib/events.ts) and supply 1 to 32 legal `scrambles`. Each sequence allows 100 space-separated moves and 1,024 characters. Cadence checks them with the same puzzle model as interactive lessons.

**Practice** opens a separate timer session. Cadence picks a random scramble each time, so repeats are possible. Switch sessions to pause practice. Starting another pack or removing the active pack returns the old session to regular scrambles. The session keeps its solves.

## Add a puzzle generator

Install **Face-Turning Octahedron**, **Redi Cube** or **Kilominx** under Themes and puzzles. Select **Practice** to start a session. Cadence adds the puzzle to the puzzle menu and generates each scramble locally. The first scramble can take several seconds. Removing the pack keeps the session and its puzzle name.

Use [the octahedron example](../src/catalogue/examples/fto.json) to write a generator pack. Set `generator` to `true` and omit `scrambles`. The app accepts only the bundled models `fto`, `redi_cube` and `kilominx`. Each uses the scrambler in cubing.js. A pack cannot load a script.

## Test a pack

The [TypeScript SDK](../src/lib/extensions.ts) exports the JSON types and `validateExtension(raw)`. Await it with a JSON string. It returns a validated pack or throws an error. Use `permission(pack)` to read the access description. Run `npm test -- src/lib/extensions.test.ts` to check the examples and catalogue.

Cadence stores installed data in `cadence:workshop:1`. The existing `packs` array holds lessons. The `community` array lists catalogue IDs eligible for updates. The `autoUpdate` flag defaults to false. The `extras` array holds theme and puzzle files. Optional `themePack` stores the global theme ID. `themes` maps puzzle IDs to theme overrides and `hiddenPacks` stores disabled lesson pack IDs. Optional `practice` holds a puzzle pack ID in `id` and the local numeric `sessionId`. Backups omit the active practice session reference. Select Practice again after restoring. The receiving device keeps its update preference.
