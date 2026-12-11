#!/bin/bash
# setup-blind-judge — provision a BLANK working directory for a blind judge run.
# Prints the path. A judge invoked with this as CWD, prompt passed inline (-p), reads no rubric file,
# no answer-key, no peer score — the `view` tool finds nothing. This IS the seal.
#
# usage:  SEAL="$(bash setup-blind-judge.sh)"  then  (cd "$SEAL" && copilot -p "$PROMPT" ...)
set -u
SEAL="$(mktemp -d)"
# leave it empty on purpose — nothing copied in. The prompt carries the rubric inline.
echo "$SEAL"
