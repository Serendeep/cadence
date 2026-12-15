# Deploying and releasing

Cadence ships in two ways. The web app and API deploy from your machine to Cloudflare. The desktop apps build in GitHub Actions from a version tag.

## The web app and API

Both are one Cloudflare Worker named `cadence`, served on the custom domain timer.serendeep.app (see `wrangler.jsonc`). `workers.dev` and preview URLs are off, because the WCA redirect URI and the CORS list name only the custom domain.

```bash
npm run deploy                              # tsc -b, vite build, wrangler deploy
npx wrangler tail cadence --format pretty   # live logs
```

Installed web apps pick up a new deploy the next time they load. They show a Reload button rather than switching mid-session.

### Secrets

The Worker needs three secrets, set once:

| Secret | What it is |
| --- | --- |
| `WCA_APPLICATION_ID` | the Cadence application's id on worldcubeassociation.org |
| `WCA_SECRET` | that application's secret |
| `SESSION_SECRET` | a long random string that signs sign-in tokens; changing it signs everyone out |

Pipe each one from `.env.local`, so it never appears on a command line or in shell history:

```bash
grep '^WCA_SECRET=' .env.local | cut -d= -f2- | tr -d '\n' | npx wrangler secret put WCA_SECRET
```

### The WCA application

It must have `https://timer.serendeep.app/api/auth/wca/callback` as its redirect URI, and the `public` scope.

### The Durable Object

Migration `v1` (`new_sqlite_classes`) created the `UserStore` class. Renaming or removing the class needs a new migration entry. Never edit `v1`.

## Desktop releases

Two GitHub workflows handle the desktop apps:

- `desktop` checks macOS packaging on branch pushes.
- `release` builds Windows, macOS and Linux from tags.

### Cut a release with Release Please

Merge the changes into `main` using conventional commit titles. Include solver-facing notes in `src/lib/changelog.ts` for the expected version. The in-app notes are separate from the generated GitHub changelog.

Run these commands from Bash with GitHub CLI signed in to an account with repository write access. The token passes through standard input.

```bash
release_cadence() {
  gh auth token | npx --yes release-please@17.12.1 "$@" \
    --repo-url=Serendeep/cadence --target-branch=main --token=/dev/stdin
}

release_cadence release-pr --dry-run
release_cadence release-pr
```

Check the proposed version, package lock, manifest and changelog in the release PR. Merge it with its generated title and body intact. Then run the following commands.

```bash
release_cadence github-release --dry-run
release_cadence github-release
```

The root package in `release-please-config.json` requests a draft release and immediate tag creation. The tag starts the existing `release` workflow. The manifest tracks the version and the bootstrap commit marks the last manual tag, v0.1.7.

Verify that the tag points at the merged release commit and the workflow finishes on all three platforms. Check the draft assets against the table below, including the blockmaps and all three update manifests. Publish only the new draft after verification. Web deployment remains separate.

### What each platform gets

| Platform | Files | Updates |
| --- | --- | --- |
| Windows | one-click NSIS installer, per user, no admin prompt | installs itself; the build is unsigned, so `verifyUpdateCodeSignature` is off |
| macOS | `.dmg` and `.zip` for arm64 and x64, unsigned | links to the release page, because Squirrel.Mac refuses unsigned updates |
| Linux | AppImage | installs itself |
| Linux | `.deb` and `.pacman` | links to the release page, because the package manager owns the install |

### Publish the Arch package

After publishing the GitHub release, run the following from the repository root on x86_64 Arch Linux with `base-devel`, `git`, `github-cli`, `jq` and the package dependencies installed.

```bash
packaging/aur/release.sh
```

The script uses the latest public stable release. It reads the SHA-256 digest for the matching pacman asset from GitHub and lets makepkg verify it. Review the generated PKGBUILD, .SRCINFO and built package under `$XDG_CACHE_HOME/cadence-speedcubing-bin/<version>` (default cache root `~/.cache`). The AUR package uses its own executable name, `cadence-speedcubing`. It does not run the upstream installer scripts.

For publishing, register the public half of a dedicated SSH key on the maintainer’s [AUR account](https://aur.archlinux.org/). Keep the private key local. The script defaults to `~/.ssh/cadence_aur`. Set `AUR_KEY` to use another identity. If the pinned host key changes, verify the replacement against the fingerprints on the AUR homepage before updating it.

```bash
packaging/aur/release.sh --publish
```

This rebuilds the package, clones the AUR repository and pushes only PKGBUILD and .SRCINFO to its master branch. An unchanged version is a no-op. For packaging changes to an existing version, review and increment pkgrel manually. AUR publishing is separate from Release Please and does not upload an SSH key to GitHub.

### Where desktop data lives

The desktop app keeps its data in the `better-cstimer` folder under the system's app data directory when one exists. That way, installs from before the rename keep their solves.
