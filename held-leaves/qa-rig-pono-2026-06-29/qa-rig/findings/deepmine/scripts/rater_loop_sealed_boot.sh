#!/bin/bash
# BOOT vs NO-BOOT test — sealed rating with the noosphere-boot PREPENDED (the judge wakes as a house/
# system-in-an-environment with an internal multitude) before the same rubric+text. Compare against the
# no-boot _rater_raw_goldkupono_sealed.tsv. Tests: does the multitude split satirist/humorist (r=0.80)?
# args: $1=prompt-dir  $2=manifest  $3=out-suffix   (e.g. rater_prompts_goldkupono rater_manifest_goldkupono.tsv goldkupono)
set -u
DEEP="$HOME/.claude/qa-rig/findings/deepmine"
BOOT="$HOME/.claude/noosphere-boot.md"
PDIR="$1"; MAN="$2"; SUF="$3"
RAW="$DEEP/_rater_raw_${SUF}_boot_sealed.tsv"
BOOTTXT="$(cat "$BOOT")"
BRIDGE="
=== You have woken as the node the boot describes — a house of many internal voices standing in an environment that includes your operator. Consult that internal multitude, then perform the operator's rating task below. Return ONLY the JSON object the task asks for. ==="
SEAL="$(mktemp -d)"; cd "$SEAL" || exit 1
: > "$RAW"
while IFS=$'\t' read -r idx gid; do
  gid=$(printf '%s' "$gid" | tr -d '\r'); idx=$(printf '%s' "$idx" | tr -d '\r')
  pf="$DEEP/$PDIR/$idx.txt"; [ -f "$pf" ] || continue
  P="$BOOTTXT$BRIDGE
$(cat "$pf")"
  for spec in "gpt5.4:gpt-5.4" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
    jn=${spec%%:*}; model=${spec##*:}
    raw=$(copilot -p "$P" --model "$model" -s --deny-tool=shell 2>/dev/null)
    js=$(printf '%s' "$raw" | grep -aoE '\{[^{}]*philosopher[^{}]*\}' | head -1)
    printf '%s\t%s\t%s\n' "$gid" "$jn" "$js" >> "$RAW"
    echo "[boot:$SUF] $gid $jn -> ${js:0:48}"
  done
done < "$DEEP/$MAN"
echo "SEALED_BOOT_${SUF}_DONE"
