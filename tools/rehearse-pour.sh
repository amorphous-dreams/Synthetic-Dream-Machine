#!/usr/bin/env bash
# rehearse-pour — pour COPIES of a real house's pages into a freshly founded scratch house, and say what came through.
#
#   tools/rehearse-pour.sh home=<dir> from=<house root> pet=<face> [faces=<face,face>] [port=4394] [project=<name>] [step=all|read]
#
# The founding eve asks one question no made-up page answers: do the pages this house holds today all stand in the next one? This stands a
# scratch house through tools/scratch-house.sh on THIS checkout, feeds it copies, times the pour, and reads every page back
# (tools/pages-read-back.py). It writes nothing under from=. Its answer rests in <home>/pour/: `found.log`, `up.log`, `read.txt`.
#
# WHAT GETS COPIED, and nothing else: `wikis/`, `bags/`, `personal/` and `<realm>/wikis/` of each face; `wikis/` and `bags/` of each realm. No keys, no
# sensorium, no config, no recovery folder, no git store. A face's folders over another realm's wiki come along, read on the disk alone.
#
# ONE DOCKER BUILD, 10 to 15 minutes in all on a quiet machine. step=read asks a standing scratch house again. The copies and the house stay for a hand to
# read; `scratch-house.sh down home=<dir>` rests the house, and whoever ran this removes both folders.
set -euo pipefail
die() { echo "rehearse-pour: $*" >&2; exit 2; }
home= from= pet= faces= port=4394 project=lares-rehearse-pour step=all
for a in "$@"; do case "$a" in home=*|from=*|pet=*|faces=*|port=*|project=*|step=*) printf -v "${a%%=*}" '%s' "${a#*=}" ;; *) die "no param $a" ;; esac; done
[ -n "$home" ] && [ -n "$from" ] && [ -n "$pet" ] || die "home=, from= and pet= each want a value"
case "$home$from" in *" "*) die "a path with a space reads as two" ;; esac
co=$(cd "$(dirname "$0")/.." && pwd); home=$(realpath -m "$home"); from=$(realpath -e "$from")
[ -d "$from/faces" ] && [ -d "$from/realms" ] || die "$from holds no faces/ and realms/"
[ -d "$co/.git" ] || die "the vessel reads its checkout as a workspace, so run this from a clone; $co stands as a linked worktree"
case "$home/" in "$from"/*) die "home= stands inside the house it copies" ;; esac
house=$home/house copy=$home/pour/copy out=$home/pour S="bash $co/tools/scratch-house.sh" image=$project:local
vessel() { (cd "$co" && env -u LAR_ROOT HOME="$home" DOCKER_CONFIG="${DOCKER_CONFIG:-$HOME/.docker}" SSH_AUTH_SOCK="$home/.ssh-agent-stand-in" LARES_COMPOSE_FILE="$home/.lares/surface-stage.yml" bash tools/lares-container.sh "$@" </dev/null); }
timed() { local t=$SECONDS name=$1 rc=0; shift; "$@" > "$out/$name.log" 2>&1 || rc=$?; echo "$name: exit $rc in $((SECONDS - t)) s"; return $rc; }
# A step that stops leaves nothing to read back: a copy beside its own source reads the same and proves nothing.
must() { timed "$@" || die "$1 stopped, so nothing got poured: $(tail -1 "$out/$1.log")"; }

if [ "$step" = all ]; then
  [ ! -e "$copy" ] || die "$copy already holds an earlier copy; remove it, or name another home="
  mkdir -p "$copy"
  for kind in faces realms; do for each in "$from/$kind"/*/; do
    keep="wikis bags"; [ "$kind" = realms ] || keep="$keep personal"
    for k in $keep; do if [ -d "$each$k" ]; then mkdir -p "$copy/$kind/$(basename "$each")"; cp -a "$each$k" "$copy/$kind/$(basename "$each")/"; fi; done
  done; done
  # A face's private layers over another realm's wiki rest under that realm's name inside the face.
  for each in "$from"/faces/*/*/wikis; do [ ! -d "$each" ] || { at=${each#"$from"/}; mkdir -p "$copy/$(dirname "$at")"; cp -a "$each" "$copy/$at"; }; done
  $S seat home="$home" house="$house" port="$port" project="$project" workspace="$co" | tail -1
  must build $S build home="$home"
  [ "$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")" = "$(git -C "$co" rev-parse HEAD)" ] || die "the image and this checkout differ"
  # The stage reads the built packages from the checkout, so they come out of the image this run just built.
  docker run --rm --entrypoint sh "$image" -c 'cd /app && tar c node_modules packages/*/dist packages/*/node_modules' | tar x -C "$co"
  must stage $S stage home="$home" pet="$pet"
  for kind in faces realms; do cp -a "$copy/$kind/." "$house/$kind/"; done
  must found $S found home="$home" pet="$pet" ${faces:+faces="$faces"}
  timed up vessel up || true
elif [ "$step" != read ]; then die "step= reads all or read"; fi

LARES="docker exec -i -w /app $project-lares-1 node packages/lares-cli/bin/lares.mjs" python3 -I "$co/tools/pages-read-back.py" "$copy" "$house" | tee "$out/read.txt"
