#!/bin/sh
# THE FOUNDING WALK FOR A HAND (founding-heal#1). A spirit cannot stand a fresh house: the shim's `up` refuses an AI seat
# while no vessel stands (lares-container.sh ai_restand_gate), and spirits build no image. Run this at your own terminal,
# step by step, from the founding-heal checkout, after the image builds at the branch head:
#
#   cd ~/.lares-scratch/founding-heal && node tools/provision-worktree.mjs --existing . && HOME=~/.lares-scratch/rehearse-home DOCKER_CONFIG=~/.docker COMPOSE_PROJECT_NAME=founding-heal tools/lares-container.sh build
#
# Every line runs against the ISOLATED rehearsal: scratch HOME (its own env file), house ~/.lares-scratch/rehearse-house,
# workspace ~/.lares-scratch/rehearse-ws, compose project founding-heal, port 4391, image named in that env file.
# Point LARES_IMAGE in ~/.lares-scratch/rehearse-home/.lares/lares-surface.env at the image the build tags.
# Nothing here touches ~/.lares, ~/.lares-next or the live containers.
set -eu
S() { HOME=/home/joshu/.lares-scratch/rehearse-home DOCKER_CONFIG=/home/joshu/.docker COMPOSE_PROJECT_NAME=founding-heal \
      /home/joshu/.lares-scratch/founding-heal/tools/lares-container.sh "$@"; }
step() { printf '\n== %s\n' "$*"; }

# A FRESH SCRATCH HOUSE (the one a spirit founded rests there now; move it aside by rename to walk from nothing):
#   mv ~/.lares-scratch/rehearse-house ~/.lares-scratch/rehearse-house.$(date +%s) && mkdir ~/.lares-scratch/rehearse-house
step "found";              S found hearth=true name=rehearse-one chair=first-chair
step "up (unlock face 0)"; S up
# WITNESS break 1 (kernel early-signals, 06d2cca9c): the boot log names late-bags, then "[catalog] the island registered N bag(s)".
step "late-bags witness";  docker logs founding-heal-lares-1 2>&1 | grep -E 'late-bags|\[catalog\] the island registered' | tail -4
step "lay as steward";     S vessel lay apply=true yes=true
step "persona new 1";      S persona new 1 name=rehearse-engineer
step "persona new 2";      S persona new 2 name=rehearse-referee
# WITNESS break 2: the line names each shut face's own reading (8e0bce32b); every face should read opened.
step "unlock all, wear 1"; S vault unlock all=true face=1
step "lay as engineer";    S vessel lay apply=true yes=true
step "wear 2 (break 3)";   S vault unlock face=2     # a shore that stays owed asks "turn anyway?"; y now turns within ~10 s per stuck reconcile
step "lay as referee";     S vessel lay apply=true yes=true
step "wear 0";             S vault unlock face=0
step "lay as steward";     S vessel lay apply=true yes=true
# WITNESS break 7: the workspace stays clean (no .lares-watch-cookie-* file; 585bd4bfb).
step "workspace clean";    git -C /home/joshu/.lares-scratch/rehearse-ws status --porcelain | head
step "down";               S down
step "up again";           S up
step "every face lit";     S persona list json=true; S vault status
# WITNESS break 6: this walk's shim lines carry the pūlama line nowhere (the scratch env names no pūlama); with the live env
# file and LARES_HOUSE=~/.lares-next it speaks once, at `up` alone (76294ab9e).
