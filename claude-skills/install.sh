#!/usr/bin/env bash
# Installs the skills in claude-skills/skills as personal Claude Code skills, so they are available
# in every project on this machine.
#
#   bash claude-skills/install.sh               install or update, then verify the installed copies
#   bash claude-skills/install.sh --check       only verify the installed copies
#   bash claude-skills/install.sh --uninstall   move the installed copies to a backup folder
#   bash claude-skills/install.sh --dest DIR    use DIR instead of ${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills
#
# Only the folders listed in skills.lock.json are written. Everything else in the destination
# (account skills under synced/, your own skills) is left alone. A listed folder that already
# exists with different content is moved to skills-backup/ next to the destination, never deleted.
# Before copying, every file is checked against the SHA-256 recorded in the lock; nothing is
# installed if one differs. No skill code is run. Needs bash and Node.js 18 or later.
set -euo pipefail
umask 022

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
src="$here/skills"
lock="$here/skills.lock.json"
verify="$here/../scripts/verify-skills.mjs"
dest="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills"
mode=install

while [ $# -gt 0 ]; do
  case "$1" in
    --check) mode=check ;;
    --uninstall) mode=uninstall ;;
    --dest)
      [ $# -ge 2 ] || { echo "--dest needs a folder" >&2; exit 2; }
      dest="$2"; shift ;;
    -h|--help) sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown argument: $1 (see --help)" >&2; exit 2 ;;
  esac
  shift
done

command -v node >/dev/null 2>&1 || { echo "Node.js is needed to check the files against the lock; nothing was changed." >&2; exit 1; }
[ -f "$verify" ] || { echo "Missing $verify; run this script from a full checkout." >&2; exit 1; }

names="$(node -e 'const l = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); console.log(Object.keys(l.skills).join("\n"))' "$lock")"
backup_root="$(dirname "$dest")/skills-backup"
backup=""

# Each run gets its own new folder, so two runs in the same second never mix their copies.
move_to_backup() {
  if [ -z "$backup" ]; then
    mkdir -p "$backup_root"
    backup="$(mktemp -d "$backup_root/$(date +%Y%m%d-%H%M%S)-XXXXXX")"
  fi
  mv "$dest/$1" "$backup/$1"
  echo "  $1: previous copy moved to $backup/$1"
}

case "$mode" in
  check)
    node "$verify" --dir "$dest" --lock "$lock" --allow-extra
    ;;

  uninstall)
    for name in $names; do
      if [ -e "$dest/$name" ] || [ -L "$dest/$name" ]; then move_to_backup "$name"; fi
    done
    echo "Done. Nothing outside the listed folders was touched."
    ;;

  install)
    echo "Checking the bundle against $(basename "$lock")..."
    if ! report="$(node "$verify" --dir "$src" --lock "$lock" 2>&1)"; then
      echo "$report" >&2
      echo "The bundle does not match the lock; nothing was installed." >&2
      exit 1
    fi
    mkdir -p "$dest"
    if [ "$(cd "$dest" && pwd -P)" = "$(cd "$src" && pwd -P)" ]; then
      echo "The destination is the bundle itself; choose another folder." >&2
      exit 2
    fi
    installed=0; updated=0; unchanged=0
    for name in $names; do
      if [ -d "$dest/$name" ] && [ ! -L "$dest/$name" ] && diff -r -q "$src/$name" "$dest/$name" >/dev/null 2>&1; then
        unchanged=$((unchanged + 1)); continue
      fi
      tmp="$dest/.install-$name.$$"
      rm -rf "$tmp"
      cp -R -p "$src/$name" "$tmp"
      if [ -e "$dest/$name" ] || [ -L "$dest/$name" ]; then
        move_to_backup "$name"; updated=$((updated + 1))
      else
        installed=$((installed + 1))
      fi
      mv "$tmp" "$dest/$name"
    done
    echo "Installed $installed, updated $updated, unchanged $unchanged in $dest"
    node "$verify" --dir "$dest" --lock "$lock" --allow-extra
    ;;
esac
