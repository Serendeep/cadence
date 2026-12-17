# Extensions

Open **Extensions → Library** in the main menu. The original **Settings → Extensions** view still works. Choose **Install** beside a pack. Its row lists what Cadence will do with the data. Select an installed lesson title to open Learn. **Export** saves a JSON copy. **Remove** deletes the pack and clears its active settings. It keeps saved solves and lesson notes.

Use the switch beside a lesson pack to hide it in Learn and Move studio and pause automatic updates for that pack. The switch applies to the puzzle named on the pack. Your notes and progress stay on the device.

To apply a theme to one timing event, select that puzzle at the top of Extensions and choose **Apply**. **Reset** returns that puzzle to the global theme. Choose **All puzzles** to set the global theme. A puzzle-specific choice takes priority.

The catalogue includes [seven community packs at revision 4a3d659](https://github.com/Serendeep/cadence-extensions/tree/4a3d6595704314eb0718af9ca2d01de213d97275), licensed under GPL version 3. Cadence bundles them so you can install them offline. New catalogue entries ship with app updates.

## Race your median

In **Extensions → Timer tools**, enable **Race a previous solve**. After 12 solves in a timed session, choose **Race a solve → Five against median** below the timer. The target stays fixed at the median of successful times in those 12 attempts. Each of the next five attempts counts. Ties and DNFs earn no win. Changing sessions or leaving the timer ends the race.

## Add a library

Open **Extensions → Library → Add a library**. Paste a public repository URL such as `https://github.com/you/cadence-extensions` or a direct HTTPS link to a library file. Repository URLs use `library.json` on the main branch. For another branch or a pinned commit, use the GitHub file link.

**Preview library** fetches and checks the collection. **Save library** makes a local copy. Search by name, puzzle, type or author. Check the source URL before trusting an author name. Profiles and screenshots in custom collections open separately when selected.

Choose **Review → Install extension** for a pack. **Refresh** checks for changes when you ask. A refreshed library leaves installed copies alone. If a pack ID matches an existing one, use **Compare** to inspect both copies and their access. Export your old copy before choosing **Replace installed copy**. Official community installs and changes to type or puzzle require a separate ID or manual removal.

**Copy library link** creates a Cadence link that fills in the source field. Opening it makes no request to that host. **Remove library** deletes the saved catalogue and keeps installed extensions. Cadence backups include saved libraries and their public URLs. Each device can save up to six libraries. A library may include up to 32 packs within 64 KiB.

## Create and share a library

- **From Cadence**, open **Extensions → Library → Create a library**. Name the collection, enter an author and version, and choose installed packs. Download `library.json` and host it at a public HTTPS URL with CORS enabled. The file includes the selected pack contents, including any setups or scrambles inside them. Check for private details before sharing.
- **From GitHub**, [fork the starter library](https://github.com/Serendeep/cadence-extensions/fork), edit `collection.json` and the pack files, then run `node build.mjs`. Commit the generated `library.json` with the sources. Change the author, profile and name for your fork.
- Each entry has a release number such as `1.0.0`, a short description, a pack and an optional screenshot filename next to the library file. Keep IDs stable for updates. Use a new ID to publish a variation alongside the original.

Try **Cross ladder** in a separate practice session. **Track an F2L pair** and **Ortega face recognition** add interactive lessons for 3×3 and 2×2.

## Share one extension

1. [Fork the lesson collection](https://github.com/Serendeep/cadence-extensions/fork) or [fork Cadence](https://github.com/Serendeep/cadence/fork) for the [theme and puzzle examples](../src/catalogue/examples).
2. Edit a JSON file in your fork. Give it a new ID and title. Commit the change and copy the GitHub file URL. Use a commit permalink to pin a specific version.
3. In **Extensions → Add or share**, paste the URL and choose **Preview extension**. Review the host, title and access before installing. **Copy preview link** creates a Cadence link you can send to others. Opening it only fills in the URL.
4. To host your own file, use a direct public HTTPS URL with CORS enabled for public reads. Redirects, credentials in the URL, query parameters and fragments are rejected. The host sees the download request. Use a file import if you prefer to stay offline.

Custom links support the same validated lesson, theme and puzzle formats as files. They cannot load executable plugins. Cadence saves the installed data locally. To replace it, export a copy, remove the existing ID and preview the revised file.

## Updates

**Check for updates** downloads the installed community pack and applies valid changes. **Automatic updates** starts off. If you enable it, Cadence checks after startup and every 24 hours while open. It cancels checks during inspection and solves. A change of puzzle or lesson format requires approval. Use **Check for updates** to review the old and new access. A failed check leaves the installed copy in place.

Automatic and manual catalogue updates request only the bundled paths on the main branch of Serendeep/cadence-extensions at raw.githubusercontent.com. GitHub receives the request for that file. Cadence sends no credentials, referrer or solve data. It rejects redirects, limits each download to 65,536 bytes and times out after 10 seconds. It checks the ID, fields and puzzle moves before replacing a pack. Local imports and the bundled examples never request updates.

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

## Custom theme format

The [theme editor](user-guide.md#editing-a-theme) exports a theme with an optional `design` object. Existing accent-only themes still work. For a full design, include all seven fields.

- `background`, `surface` and `text` use six-digit hex colours. The editor requires text contrast of 4.5:1 and accent contrast of 3:1 against both backgrounds.
- `font` is Sans, Mono or System. Integer `weight` ranges from 300 to 700. Integer `scale` ranges from 70 to 115 percent.
- `stickers` maps U, D, F, B, R and L to six-digit hex colours for the flat 3×3 net.

Older clients that only support accent themes reject the extra field. Omit `design` to share an accent-only file with those clients.
