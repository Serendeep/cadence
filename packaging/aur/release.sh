#!/usr/bin/env bash
# Build the latest published Cadence release. Only --publish writes to the AUR.
set -euo pipefail
if (( $# > 1 )) || [[ -n ${1:-} && $1 != --publish ]]; then
  echo 'Usage: release.sh [--publish]' >&2
  exit 2
fi
here=$(cd "$(dirname "$0")" && pwd)
name=cadence-speedcubing-bin
cache="${XDG_CACHE_HOME:-$HOME/.cache}/$name"
release=$(gh api repos/Serendeep/cadence/releases/latest)
tag=$(jq -er .tag_name <<<"$release")
[[ $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Unexpected release tag $tag" >&2; exit 1; }
version=${tag#v}
asset=cadence-$version.pacman
digest=$(jq -er --arg file "$asset" '.assets[] | select(.name==$file and .state=="uploaded") | .digest' <<<"$release")
[[ $digest =~ ^sha256:[a-f0-9]{64}$ ]] || { echo 'Missing release checksum' >&2; exit 1; }
mkdir -p "$cache/$version"
cd "$cache/$version"
sed -e "s/@VERSION@/$version/g" -e "s/@SHA256@/${digest#sha256:}/g" "$here/PKGBUILD.in" > PKGBUILD
makepkg --printsrcinfo > .SRCINFO
makepkg --cleanbuild --force --noconfirm
printf 'Built and verified %s in %s\n' "$name" "$PWD"
[[ ${1:-} == --publish ]] || exit 0

# Keep the publishing key on the maintainer's machine.
key=${AUR_KEY:-$HOME/.ssh/cadence_aur}
printf -v GIT_SSH_COMMAND 'ssh -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=%q -i %q' "$here/known_hosts" "$key"
export GIT_SSH_COMMAND
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git clone "ssh://aur@aur.archlinux.org/$name.git" "$work"
cp PKGBUILD .SRCINFO "$work/"
cd "$work"
git add PKGBUILD .SRCINFO
if git diff --cached --quiet; then
  echo "$name is already up to date"
  exit 0
fi
if git rev-parse --verify HEAD >/dev/null 2>&1; then
  previous=$(git show HEAD:.SRCINFO | awk '$1=="pkgver" {print $3; exit}')
  [[ -n $previous && $(vercmp "$version" "$previous") -gt 0 ]] || {
    echo 'Refusing to overwrite an existing version. Review the pkgrel manually.' >&2
    exit 1
  }
fi
git commit -m "Update $name to $version"
git push origin HEAD:master
