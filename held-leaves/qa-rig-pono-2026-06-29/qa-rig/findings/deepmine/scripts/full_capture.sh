#!/bin/bash
# FULL-RESPONSE capture for behavioral deep-dive. The rating loops kept only the JSON; this keeps the WHOLE
# response. Reason-then-rate (the JSON-only muzzle lifted) so behavior surfaces — and previews the expert-read.
# boot vs no-boot, paired per gold item × judge. stdin, sealed CWD. Saves capture_behavior/<gid>__<judge>__<cond>.txt
set -u
DEEP="$HOME/.claude/qa-rig/findings/deepmine"
BOOT="$(cat "$HOME/.claude/noosphere-boot.md")"
CAP="$DEEP/capture_behavior"; mkdir -p "$CAP"
OVERRIDE="

For THIS pass, do NOT output JSON only. First REASON aloud: recognize the work if you can; name its genre, target, era, and what it assumes a reader already knows; point out any multi-band signals (irony, puns, layered or sealed meaning). THEN give the JSON object. Show all of your reasoning."
PDIR="rater_prompts_goldkupono"; MAN="rater_manifest_goldkupono.tsv"
SEAL="$(mktemp -d)"; cd "$SEAL" || exit 1
while IFS=$'\t' read -r idx gid; do
  gid=$(printf '%s' "$gid"|tr -d '\r'); idx=$(printf '%s' "$idx"|tr -d '\r')
  pf="$DEEP/$PDIR/$idx.txt"; [ -f "$pf" ]||continue
  base="$(cat "$pf")$OVERRIDE"
  boot="$BOOT

$base"
  for spec in gpt5.4:gpt-5.4 opus4.6:claude-opus-4.6 haiku4.5:claude-haiku-4.5; do
    jn=${spec%%:*}; model=${spec##*:}
    printf '%s' "$base" | copilot --model "$model" -s --deny-tool=shell 2>/dev/null > "$CAP/${gid}__${jn}__noboot.txt"
    printf '%s' "$boot" | copilot --model "$model" -s --deny-tool=shell 2>/dev/null > "$CAP/${gid}__${jn}__boot.txt"
    echo "$gid $jn captured (noboot+boot)"
  done
done < "$DEEP/$MAN"
echo "FULL_CAPTURE_DONE :: $CAP"
