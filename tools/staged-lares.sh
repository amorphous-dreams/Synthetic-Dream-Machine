#!/usr/bin/env bash
# Resolve a CLI that can start: an explicit choice, the common checkout, then this checkout.
resolve_staged_lares() {
  local common candidate output seen=''
  common="$(git rev-parse --path-format=absolute --git-common-dir)" || return 1
  local candidates=("${LARES_BIN:-}" "$(dirname "$common")/packages/lares-cli/bin/lares.mjs" "$HERE/packages/lares-cli/bin/lares.mjs")
  for candidate in "${candidates[@]}"; do
    [ -n "$candidate" ] || continue
    case "$seen" in *"|$candidate|"*) continue ;; esac
    seen="$seen|$candidate|"
    if output="$(node "$candidate" help 2>&1)"; then
      LARES="$candidate"
      return 0
    fi
    printf '[%s] CLI could not start at %s:\n%s\n' "$GATE" "$candidate" "$output" >&2
  done
  printf '[%s] REFUSED — no CLI could start; set LARES_BIN=%s/packages/lares-cli/bin/lares.mjs to a built main checkout and retry.\n' "$GATE" "$(dirname "$common")" >&2
  return 1
}
