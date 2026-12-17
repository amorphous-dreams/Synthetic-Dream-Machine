#!/usr/bin/env bash
# Resolve a CLI that can start: an explicit choice, the common checkout, then this checkout.
#
# A CANDIDATE THAT CANNOT START SPEAKS ONE LINE BY NAME, never a node stack. A candidate whose bin file stands absent
# (a bare common dir, a LARES_BIN naming the host's path inside a container) reads `absent`; a bin that stands over no
# built dist reads `unbuilt` (the bin's own `not built yet`); any other failure keeps the CLI's first `lares:` line, else
# its first error line. The full output stays one hop away: run `node <candidate> help` by hand.
staged_lares_why() {
  local candidate="$1" output="$2" bin_dir line
  bin_dir="$(dirname "$candidate")"
  if [ ! -f "$candidate" ]; then
    printf 'absent: no file stands there'
    return
  fi
  if [ ! -d "$bin_dir/../dist" ] || printf '%s\n' "$output" | grep -q 'not built yet'; then
    printf 'unbuilt: the checkout carries no dist (pnpm -r build there)'
    return
  fi
  line="$(printf '%s\n' "$output" | grep -m1 '^lares:' || true)"
  [ -n "$line" ] || line="$(printf '%s\n' "$output" | grep -m1 -E '^(Error|[A-Za-z]*Error)\b' || true)"
  [ -n "$line" ] || line="$(printf '%s\n' "$output" | sed '/^[[:space:]]*$/d' | head -n 1)"
  printf 'failed: %s' "$line"
}
resolve_staged_lares() {
  local common candidate output seen=''
  common="$(git rev-parse --path-format=absolute --git-common-dir)" || return 1
  local candidates=("${LARES_BIN:-}" "$(dirname "$common")/packages/lares-cli/bin/lares.mjs" "$HERE/packages/lares-cli/bin/lares.mjs")
  for candidate in "${candidates[@]}"; do
    [ -n "$candidate" ] || continue
    case "$seen" in *"|$candidate|"*) continue ;; esac
    seen="$seen|$candidate|"
    if [ -f "$candidate" ] && output="$(node "$candidate" help 2>&1)"; then
      LARES="$candidate"
      return 0
    fi
    printf '[%s] no CLI at %s — %s\n' "$GATE" "$candidate" "$(staged_lares_why "$candidate" "${output:-}")" >&2
    output=''
  done
  printf '[%s] REFUSED — no CLI could start; set LARES_BIN=%s/packages/lares-cli/bin/lares.mjs to a built main checkout and retry.\n' "$GATE" "$(dirname "$common")" >&2
  return 1
}
