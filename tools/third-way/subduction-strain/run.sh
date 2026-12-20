#!/usr/bin/env bash
# Installs the pinned packages in a scratch folder (never the repo), copies the scripts there, runs the ones named.
# usage: run.sh [scratch-dir] [script args...]   e.g. run.sh /tmp/ss/trial q2-clock.mjs
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); dir=${1:-$(mktemp -d)}; shift || true
mkdir -p "$dir"; cp "$here"/*.mjs "$dir/"; cd "$dir"
[ -f package.json ] || echo '{"private":true,"type":"module"}' > package.json
[ -d node_modules/ws ] || npm i --no-audit --no-fund @automerge/automerge@3.6.0 @automerge/automerge-repo@3.0.0 \
  @automerge/automerge-repo-subduction@3.0.0 @automerge/automerge-repo-subduction-storage-sqlite@3.0.0 \
  @automerge/automerge-repo-subduction-network-websocket@3.0.0 ws@8
[ $# -eq 0 ] || exec node --expose-gc "$@"
