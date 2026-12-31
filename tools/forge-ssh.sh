#!/bin/sh
ssh "$@"; rc=$?; if [ "$rc" = 255 ]; then ssh-add -l >/dev/null 2>&1 || printf 'forge: no login key yet; keep your commits, the forge pushes them once a key stands\n' >&2; fi; exit "$rc"
