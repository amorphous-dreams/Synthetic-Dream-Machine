#!/usr/bin/env bash
# The operator's hand: REFOUND step 8 as one script. Moves ~/.lares to the new-era tree and clears every
# old-identity file before a fresh founding. The prior copy holds every byte git does not carry.
#   refound-disk.sh          dry run: prints every act, changes nothing
#   refound-disk.sh go=true  acts; stops at the first failure
set -euo pipefail
# The house root reads by the host shim's law (tools/lares-container.sh, tools/host-house.mjs): LARES_HOUSE from the environment,
# else the last plain LARES_HOUSE= line of ~/.lares/lares-surface.env; no home directory stands in for a house.
H="${LARES_HOUSE:-}"; [[ -n "$H" ]] || H=$(sed -n 's/^[[:space:]]*LARES_HOUSE=//p' "$HOME/.lares/lares-surface.env" 2>/dev/null | tail -1)
case "$H" in /*) ;; *) echo "STOP: LARES_HOUSE names no absolute house root (environment or ~/.lares/lares-surface.env)" >&2; exit 1 ;; esac
P="$HOME/.lares-prior-$(date +%Y-%m-%d)"; GO=0; [[ "${1:-}" == "go=true" ]] && GO=1
run() { printf '+ %s\n' "$*"; if (( GO )); then "$@"; fi; }
gitc() { local d="$1"; shift; if (( GO )); then git -C "$d" add -A && { git -C "$d" diff --cached --quiet || git -C "$d" commit -qm "$*"; }; else echo "+ git -C $d commit -m '$*'"; fi; }
repos_under() { find "$@" -maxdepth 4 -name .git -prune -printf '%h\n' 2>/dev/null; }

# 0. nothing binds the house (halts)
if docker ps --format '{{.Names}}' | grep -q '^lares-surface-'; then echo "STOP: a lares-surface container runs; stand the house, pūlama and forge down first" >&2; exit 1; fi
[[ -d "$H/projections" ]] || { echo "STOP: $H/projections absent (already moved?)" >&2; exit 1; }
[[ -e "$P" ]] && { echo "STOP: $P already stands" >&2; exit 1; }

# 1. every repo under faces/ and realms/ commits what it holds (owner-root or leaf repos alike)
for r in $(repos_under "$H/projections/faces" "$H/projections/realms"); do gitc "$r" "lar:///house.disk.reorgs/pre-cut"; done

# 2. the dated prior of everything git does not carry
run mkdir "$P"
for d in hearth pulama config sensoriums run lock; do [[ -e "$H/$d" ]] && run cp -a "$H/$d" "$P/"; done
run mkdir "$P/projections-index"
for d in face-labels realm-labels kahua-index.toml; do [[ -e "$H/projections/$d" ]] && run cp -a "$H/projections/$d" "$P/projections-index/"; done

# 3. owner roots rise to the house root
run mv -T "$H/projections/faces" "$H/faces"
run mv -T "$H/projections/realms" "$H/realms"
R="$H/realms"; (( GO )) || R="$H/projections/realms"   # dry run reads the tree where it still stands

# 4. the forge's mirrors become a leaf of the forge realm, outside every wiki's git
for g in $(repos_under "$R/forge"); do (( GO )) && printf '/repos/\n' >> "$g/.git/info/exclude"; echo "+ exclude /repos/ in $g"; done
run mkdir -p "$H/realms/forge/repos"
for m in "$H"/library/repos/*.git; do [[ -e "$m" ]] && run mv "$m" "$H/realms/forge/repos/"; done
run rmdir "$H/library/repos"
if [[ -f "$H/library/.gitignore" ]] && grep -q '^repos/$' "$H/library/.gitignore"; then
  run sed -i '/^repos\/$/d' "$H/library/.gitignore"; gitc "$H/library" "lar:///house.disk.reorgs/repos-leave"; fi

# 5. the fresh-identity rm list (a re-founding assumes a NEW identity)
for d in notes works; do [[ -d "$R/$d" ]] && run mv "$H/realms/$d" "$P/"; done
run rm -rf "$H/projections/face-labels" "$H/projections/realm-labels" "$H/projections/kahua-index.toml"
run rmdir "$H/projections/wikis" "$H/projections"
run rm -rf "$H/hearth" "$H/pulama" "$H/run" "$H/lock" "$H/sensoriums"
run rm -rf "$H/config"; run mkdir "$H/config" "$H/sensoriums"
G="$R/herm/wikis/herm/ha.ka.ba/herm/floor/gauge"; [[ -d "$G" ]] && run rm -rf "$H/realms/herm/wikis/herm/ha.ka.ba/herm/floor/gauge"
F="$H/faces"; (( GO )) || F="$H/projections/faces"
for f in "$F"/*/; do p=$(basename "$f"); [[ -d "$f/recovery" ]] && run rm -rf "$H/faces/$p/recovery"; [[ -d "$f/ash" ]] && run rm -rf "$H/faces/$p/ash"; done
for r in $(repos_under "$F" "$R"); do gitc "${r/$H\/projections/$H}" "lar:///house.disk.reorgs/old-runs-burn — gauges, recovery drafts, ash"; done
for b in "$H"/forge/benches/bench-*/; do [[ -d "$b" ]] || continue
  echo "# $b: old forge bench (its .git names container paths); the prior keeps nothing of it. What it holds:"
  find "$b" -maxdepth 1 -mindepth 1 -printf '#   %f\n' | head -8; gd=$(sed -n 's|^gitdir: /lar/|'"$H"'/|p' "$b/.git" 2>/dev/null)   # its .git names /lar, the container's bind of the house
  if [[ -d "$gd" ]]; then echo "#   branch $(git --git-dir="$gd" --work-tree="$b" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?') · $(git --git-dir="$gd" --work-tree="$b" status --short 2>/dev/null | wc -l) paths changed"
    git --git-dir="$gd" --work-tree="$b" status --short 2>/dev/null | head -8 | sed 's/^/#   /' || true
  else echo "#   (its git dir $gd stands nowhere on the host)"; fi
  run rm -rf "$b"; done

M="$H/realms/forge/repos"; (( GO )) || M="$H/library/repos"
for g in "$M"/*.git; do [[ -d "$g" ]] && run git --git-dir="$g" worktree prune; done   # the burned benches leave no worktree entries behind

# 6. workspaces flatten: one mirror root per workspace name
if [[ -d "$H/workspaces/library" ]]; then for w in "$H"/workspaces/library/*/; do run mv -T "$w" "$H/workspaces/$(basename "$w")"; done; run rmdir "$H/workspaces/library"; fi

# 7. sweep scratch
run rm -rf "$H"/cache/build* "$H/cache/bench"

echo; (( GO )) && echo "stands: $(cd "$H" && /bin/ls | tr '\n' ' ')" || echo "(dry run; go=true acts; the prior lands at $P)"
cat <<'NEXT'
Next, the rest of REFOUND step 8: the founding.
THE ONE ROAD (founding-runbook#/found carries the same words). One line at a time, on your terminal; each `lares` line runs
on the host, which hands it to tools/lares-container.sh with the same argv.
  -. o-takiage FIRST (operator 2026-12-11): the per-family dry run over the stage's old-era kahua/ tiddlers lands in
     faces/<engineer>/… before anything pours (REFOUND step 6b; refound/otakiage/).
  0. tools/lares-container.sh build                  at the landed head, committed; minutes
  1. lares found hearth=true name=$PET0 chair=$CHAIR0 faces=$PET1,$PET2
                                                     the keeper stands and hears the image, then the founding runs inside it on
                                                     this terminal: ONE route (a passphrase), two cold-key cards read back; it
                                                     seals the vessel and every face (each its own tree), splits each face's root 2-of-3 (device, a recorded code shown here to write on paper, an escrow share to hand a peer), then lights the keeper
                                                     by that same route and admits the image, every founded face lit; no vessel stands, nothing pours
  2. lares up                                        the vessel composes over the lit keeper, no route asked; face 0 mounts and
                                                     pours: the disk declares each realm (realms/<pet>/ names it) and each wiki
                                                     leaf, so every realm leaf with no wiki mints at this pour under face 0, no
                                                     `wiki init` by hand
  3. lares persona new 0 name=$PET0 [handle='<Handle>'] ; lares persona new 1 name=$PET1 ; lares persona new 2 name=$PET2
                                                     names each face the founding sealed (no route asked; the keeper's container
                                                     wrote no label), pours it: household scope by default seats every face in
                                                     each realm (kahu, herm, forge, library pour under each face; config/share.tid
                                                     carries only entries that narrow one), then wears face 0 again
  4. lares wear 0 pour=true                          reads face 0's pour (no remount: face 0 stands worn); non-zero names each leaf
  5. lares vessel census ; lares vessel read ; lares persona list ; lares nexus seal show
From step 2 on no step asks a route, so an AI peer may walk each one. One slot's passphrase (the vessel's, or face N's) changes
alone at the keeper: `lares pulama rekey vessel|N` (asks the old and new route on this terminal).
A second pour over the same tree lands nothing. Canon needs no lay: the floor reads it by CID beneath every wiki.
NEXT
