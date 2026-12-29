#!/bin/sh
# canon-shelf.sh <tree> <out>: pack the canon under <tree>/bags into <out>/.git, one commit deep, for a house that ships without a
# checkout. The house reads each page out of it by hash (`houseCanonGit`). The same canon always makes the same commit: its date
# and its author stand fixed. Meme: lar:///ha.ka.ba/course/canon-serves-from-the-library
set -eu
tree=${1:?the tree that holds bags/}; out=${2:?the folder the shelf rests in}
[ -d "$tree/bags" ] || { echo "canon-shelf: no bags/ under $tree" >&2; exit 1; }
[ ! -e "$out/.git" ] || { echo "canon-shelf: a git already stands at $out" >&2; exit 1; }
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME=lararium GIT_AUTHOR_EMAIL=canon@lararium GIT_AUTHOR_DATE='@0 +0000'
export GIT_COMMITTER_NAME=lararium GIT_COMMITTER_EMAIL=canon@lararium GIT_COMMITTER_DATE='@0 +0000'
mkdir -p "$out"
git init -q -b canon "$out"
g() { git --git-dir="$out/.git" --work-tree="$tree" -c core.autocrlf=false -c core.fileMode=false -c gc.auto=0 "$@"; }
(cd "$tree" && g add -f bags && g commit -q --no-verify -m "canon, as this release ships it")
g repack -adq
rm -rf "$out/.git/hooks" "$out/.git/logs" "$out/.git/index"
echo "canon-shelf: $(g rev-parse HEAD) holds $(g ls-tree -r --name-only HEAD | wc -l | tr -d ' ') files"
