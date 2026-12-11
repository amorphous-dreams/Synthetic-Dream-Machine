#!/usr/bin/env bash
# Build the five isolated condition config dirs. Idempotent: safe to re-run.
# Each condition is realized as a CLAUDE_CONFIG_DIR with:
#   - .credentials.json  (copied fresh from the live login so OAuth works)
#   - settings.json      ({} — nothing extra loads)
#   - CLAUDE.md + boot   (the layer under test; absent for the raw baseline)
# The boot is delivered as user-memory exactly as production loads it.
set -euo pipefail

HOME_CLAUDE="$HOME/.claude"
RIG="$HOME_CLAUDE/qa-rig"
CREDS="$HOME_CLAUDE/.credentials.json"
COND="$RIG/conditions"

[ -f "$CREDS" ] || { echo "FATAL: no $CREDS — run 'claude auth login' first"; exit 1; }

# name | boot source file (empty = raw baseline)
build () {
  local name="$1" boot="$2"
  local d="$COND/$name/cfg"
  rm -rf "$COND/$name/cfg"
  mkdir -p "$d"
  cp "$CREDS" "$d/.credentials.json"
  echo '{}' > "$d/settings.json"
  if [ -n "$boot" ]; then
    cp "$boot" "$d/$(basename "$boot")"
    printf 'LARARIUM-SEED:\n\n@%s\n' "$(basename "$boot")" > "$d/CLAUDE.md"
    echo "  $name  <- $(basename "$boot") ($(wc -c < "$boot") B)"
  else
    echo "  $name  <- (no boot: raw harness baseline)"
  fi
}

# Boots are PINNED to frozen, hash-stamped snapshots (boots/snapshots/, see boots/PROVENANCE.md)
# so editing the LIVE ~/.claude/noosphere-boot.md cannot silently change what the rig tests or
# orphan the existing C3 runs from their seed-of-record. To land a boot UPDATE: snapshot the new
# version into boots/snapshots/ and add it as a NEW condition (e.g. C3-next) — do NOT overwrite the
# C3-current pin; the frozen baseline is what existing results are attributable to.
SNAP="$RIG/boots/snapshots"
echo "Building conditions under $COND"
build C1-raw       ""
build C2-prior     "$SNAP/C2-prior_old-boot_2026-06-16_ea9ca110.md"
build C3-current   "$SNAP/C3-current_noosphere-boot_2026-06-16_abbafc92.md"
build C3-next      "$SNAP/C3-next_noosphere-boot_2026-06-16_45fb32ef.md"   # new baseline artifact (home-lab update; operator 2026-06-16)
build C4-placebo   "$RIG/boots/C4-placebo.md"
build C5-scaffold  "$RIG/boots/C5-scaffold.md"
echo "Done."
