#!/usr/bin/env bash
# refound-plan — the re-founding's disk plan (founding-runbook #/fresh-state, #/pre-rite step 2), as a tool the operator
# reads before acting:
#
#   tools/refound-plan.sh home=<LARES_HOUSE>               read-only: prints the plan and exits 0
#   tools/refound-plan.sh home=<LARES_HOUSE> apply=true    enacts it at a terminal
#
# THE PLAN, in four parts:
#   1. authored roots git sees uncommitted: each git work tree under faces/ and realms/ whose status names a path the
#      clear list never reaches; the operator commits them, this tool never commits;
#   2. the dated prior copy `<home>-prior-<UTC date>` (the runbook's swap names the same form), with the house's size;
#   3. every path the clear walks, by the runbook's and the ruling's classes (2026-12-09-refound-new-identity);
#   4. what stays: faces/ and realms/ authored leaves, library/, config/ beyond identity, forge/, workspaces/, and the
#      house classes the rm list never names (cache/, cli/, the env file).
#   A name the classes leave unsettled lands under "ambiguous, left alone": the tool never guesses a clear.
#
# APPLY refuses unless a terminal stands attached and the operator types the house path back (a harness-staged root
# carrying `.lar-test-scratch` stands in for that ask, as tools/test-scratch-marker.mjs stages it); refuses while any
# `lares-surface-*` container stands; refuses while an authored root holds uncommitted work. It then makes the prior copy
# FIRST (cp -a, then matches file bytes, file count and link count against the house), clears the listed paths, and
# prints what remains. It never touches a docker volume, and every path it clears resolves (realpath) strictly inside
# <home>; one that escapes refuses the whole plan before anything moves.
#
# The UTC date only names the prior copy's folder, a witness stamp; no clock decides anything here.
# Self-test: tools/refound-plan.test.mjs.
set -euo pipefail
shopt -s nullglob dotglob

die() { printf 'refound-plan: %s\n' "$*" >&2; exit 2; }

home=""; apply=""
for a in "$@"; do
  case "$a" in
    home=*) home=${a#home=} ;;
    apply=*) apply=${a#apply=} ;;
    *) die "takes home= and apply=, and \"$a\" names neither" ;;
  esac
done
[ -n "$home" ] || die "wants home=<LARES_HOUSE>"
case "$home" in /*) ;; *) die "home= wants an absolute path, and \"$home\" reads relative" ;; esac
case "$apply" in ""|false|true) ;; *) die "apply= takes true or false, and \"$apply\" names neither" ;; esac
[ -d "$home" ] || die "home= $home names no directory"
H=$(realpath -e -- "$home")
[ "$H" != / ] || die "home= resolves to /, which no house root names"

MARKER=.lar-test-scratch
prior="$(dirname -- "$H")/$(basename -- "$H")-prior-$(date -u +%F)"

# Arrays the walk fills: CLEAR holds "class<TAB>path", AMBIG holds "path<TAB>why", KEEP holds "path<TAB>why".
CLEAR=(); AMBIG=(); KEEP=(); ESCAPES=()
clear_add() { CLEAR+=("$1	$2"); }
ambig_add() { AMBIG+=("$1	$2"); }
keep_add() { KEEP+=("$1	$2"); }

# A dir counts empty when it holds nothing beyond a `.git` and empty directories.
holds_only_git() {
  local d=$1
  [ -z "$(find "$d" -mindepth 1 -path "$d/.git" -prune -o -type f -print -quit)" ] &&
    [ -z "$(find "$d" -mindepth 1 -path "$d/.git" -prune -o -type l -print -quit)" ]
}

# ── the walk ────────────────────────────────────────────────────────────────────────────────────────────────────
# Top-level classes: the clear four empty their contents and keep the directory (the shim binds hearth/ and
# sensoriums/, and it makes each class before a container stands).
for cls in hearth run lock sensoriums; do
  [ -e "$H/$cls" ] || continue
  for e in "$H/$cls"/*; do clear_add "$cls/" "$e"; done
done

for e in "$H"/*; do
  n=$(basename -- "$e")
  case "$n" in
    hearth|run|lock|sensoriums) ;;
    faces|realms) keep_add "$e" "owner roots: authored leaves cross by pet-name and the founding ingests them" ;;
    library) keep_add "$e" "library" ;;
    config) keep_add "$e" "config beyond the identity records below" ;;
    forge) keep_add "$e" "the forge benches" ;;
    workspaces) keep_add "$e" "operator-named mirror roots" ;;
    cache|cli) keep_add "$e" "a house class the rm list never names" ;;
    lares-surface.env) keep_add "$e" "the env file the house carries" ;;
    "$MARKER") ;;
    *) ambig_add "$e" "a top-level entry no class names" ;;
  esac
done

# Identity-bound config records and the label shelves.
for f in "$H"/config/standing-report.* "$H"/config/last-worn-face "$H"/config/kukulu-permanent.json \
         "$H"/config/keep-seat.json; do
  [ -e "$f" ] || [ -L "$f" ] || continue
  clear_add "config identity" "$f"
done
for f in "$H"/config/face-labels "$H"/config/realm-labels "$H"/config/kahua-index.toml; do
  [ -e "$f" ] || [ -L "$f" ] || continue
  clear_add "labels" "$f"
done

# Inside the face roots: recovery/, label shelves and kahua-index.toml a face root never holds, and ash/ on the
# engineer face. The engineer face reads as the one pet-name ending `-engineer`; any other count leaves every ash/
# ambiguous.
engineers=("$H"/faces/*-engineer)
for f in "$H"/faces/*; do
  [ -d "$f" ] || continue
  [ -e "$f/recovery" ] && clear_add "faces/*/recovery" "$f/recovery"
  [ -e "$f/face-labels" ] && clear_add "labels" "$f/face-labels"
  [ -e "$f/kahua-index.toml" ] && clear_add "labels" "$f/kahua-index.toml"
  for x in share.tid kahua-pending.json; do
    [ -e "$f/$x" ] && ambig_add "$f/$x" "a face-root record the rm list never names"
  done
  if [ -e "$f/ash" ]; then
    if [ "${#engineers[@]}" -eq 1 ] && [ "$f" = "${engineers[0]}" ]; then
      clear_add "engineer ash/" "$f/ash"
    else
      ambig_add "$f/ash" "an ash/ on a face this tool cannot read as the engineer's"
    fi
  fi
done

# The empty notes/ and works/ realms; a realm by that name holding files reads ambiguous.
for r in notes works; do
  d="$H/realms/$r"
  [ -e "$d" ] || continue
  if [ -d "$d" ] && holds_only_git "$d"; then clear_add "empty realms" "$d"
  else ambig_add "$d" "a $r realm that holds files, where the rm list names an empty one"; fi
done

# herm's pid-keyed gauges: `<pid>-<n>.tid` under herm's floor/gauge shelf; any other name there reads ambiguous.
gauge="$H/realms/herm/wikis/herm/ha.ka.ba/herm/floor/gauge"
if [ -d "$gauge" ]; then
  for g in "$gauge"/*; do
    if [[ $(basename -- "$g") =~ ^[0-9]+-[0-9]+\.tid$ ]]; then clear_add "herm pid gauges" "$g"
    else ambig_add "$g" "a herm gauge record no pid keys"; fi
  done
fi

# ── the escape ward: every clear path resolves strictly inside the house ─────────────────────────────────────────
for c in "${CLEAR[@]}"; do
  p=${c#*	}
  rp=$(realpath -m -- "$p")
  case "$rp" in "$H"/?*) ;; *) ESCAPES+=("$p -> $rp") ;; esac
  # A symlink clears as a link; its target still resolves inside the house or the plan refuses.
done

# ── authored roots git sees uncommitted ──────────────────────────────────────────────────────────────────────────
DIRTY=()
is_cleared() {
  local abs=$1 c p
  for c in "${CLEAR[@]}"; do
    p=${c#*	}
    case "$abs" in "$p"|"$p"/*) return 0 ;; esac
  done
  return 1
}
worktrees=()
for root in "$H"/faces/* "$H"/realms/*; do
  [ -d "$root" ] || continue
  while IFS= read -r -d '' g; do worktrees+=("$(dirname -- "$g")"); done \
    < <(find "$root" -maxdepth 4 -name .git \( -type d -o -type f \) -not -path '*/.git/*' -print0 2>/dev/null)
done
for wt in "${worktrees[@]}"; do
  [ "$(git --no-optional-locks -C "$wt" rev-parse --is-inside-work-tree 2>/dev/null)" = true ] || continue
  n=0; first=""
  while IFS= read -r -d '' rec; do
    st=${rec:0:2}; rel=${rec:3}
    case "$st" in R*|C*) IFS= read -r -d '' _ || true ;; esac
    is_cleared "$wt/$rel" && continue
    n=$((n + 1)); [ -n "$first" ] || first=$rel
  done < <(git --no-optional-locks -C "$wt" status --porcelain=v1 -z --untracked-files=all 2>/dev/null)
  [ "$n" -eq 0 ] || DIRTY+=("$wt	$n	$first")
done

# ── the print ────────────────────────────────────────────────────────────────────────────────────────────────────
size() { du -sh -- "$1" 2>/dev/null | cut -f1; }
bytes_of() { find "$1" -type f -printf '%s\n' 2>/dev/null | awk '{s+=$1} END {print s+0}'; }
count_of() { find "$1" -type "$2" 2>/dev/null | wc -l | tr -d ' '; }

printf 'refound-plan for %s (%s)\n' "$H" "$([ "$apply" = true ] && echo apply || echo read-only)"

printf '\n(1) authored roots git sees uncommitted (the operator commits these; this tool never commits):\n'
if [ "${#DIRTY[@]}" -eq 0 ]; then printf '    none\n'
else for d in "${DIRTY[@]}"; do IFS=$'\t' read -r wt n first <<<"$d"; printf '    DIRTY %s: %s path(s), first %s\n' "$wt" "$n" "$first"; done; fi

printf '\n(2) the dated prior copy: %s\n    cp -a of the whole house, %s (%s file bytes)\n' "$prior" "$(size "$H")" "$(bytes_of "$H")"
[ -e "$prior" ] && printf '    the target stands already; apply refuses until it moves\n'

printf '\n(3) paths the clear walks:\n'
classes=()
for c in "${CLEAR[@]}"; do
  cls=${c%%	*}
  [[ " ${classes[*]-} " == *" $cls "* ]] || classes+=("$cls")
done
for cls in "${classes[@]}"; do
  total=$(for x in "${CLEAR[@]}"; do if [ "${x%%	*}" = "$cls" ]; then printf '%s\0' "${x#*	}"; fi; done | du -sch --files0-from=- 2>/dev/null | tail -1 | cut -f1)
  printf '  [%s] %s\n' "$cls" "$total"
  for c in "${CLEAR[@]}"; do
    if [ "${c%%	*}" = "$cls" ]; then p=${c#*	}; printf '    %s  %s\n' "$(size "$p")" "$p"; fi
  done
done
[ "${#CLEAR[@]}" -gt 0 ] || printf '    none\n'

printf '\n(4) kept:\n'
for k in "${KEEP[@]}"; do IFS=$'\t' read -r p why <<<"$k"; printf '    %s  %s ~ %s\n' "$(size "$p")" "$p" "$why"; done

printf '\nambiguous, left alone:\n'
if [ "${#AMBIG[@]}" -eq 0 ]; then printf '    none\n'
else for k in "${AMBIG[@]}"; do IFS=$'\t' read -r p why <<<"$k"; printf '    %s  %s ~ %s\n' "$(size "$p")" "$p" "$why"; done; fi

if [ "${#ESCAPES[@]}" -gt 0 ]; then
  printf '\nREFUSED: these clear paths resolve outside %s:\n' "$H" >&2
  for e in "${ESCAPES[@]}"; do printf '    %s\n' "$e" >&2; done
  exit 2
fi

[ "$apply" = true ] || exit 0

# ── apply ────────────────────────────────────────────────────────────────────────────────────────────────────────
printf '\n'
if [ -f "$H/$MARKER" ]; then
  printf 'apply: %s carries %s, a harness-staged root; the typed ask stands aside\n' "$H" "$MARKER"
else
  [ -t 0 ] && [ -t 1 ] || die "apply wants a terminal attached; nothing moved"
  printf 'Type the house path (%s) to make the prior copy and clear the paths above: ' "$H"
  IFS= read -r answer || die "confirmation not read; nothing moved"
  [ "$answer" = "$H" ] || [ "$answer" = "$home" ] || die "confirmation did not match; nothing moved"
fi

if command -v docker >/dev/null 2>&1; then
  names=$(docker ps --format '{{.Names}}') || die "docker ps answered no read, so no one can say whether a lares container stands; nothing moved"
  standing=$(printf '%s\n' "$names" | grep '^lares-surface-' || true)
  [ -z "$standing" ] || die "a lares container stands ($(printf '%s' "$standing" | tr '\n' ' ')); stand the house down first (tools/lares-container.sh down); nothing moved"
fi
[ "${#DIRTY[@]}" -eq 0 ] || die "${#DIRTY[@]} authored root(s) hold uncommitted work (part 1); commit them first; nothing moved"
[ ! -e "$prior" ] || die "the prior copy target $prior stands already; move it aside first; nothing moved"

printf 'apply: copying %s -> %s\n' "$H" "$prior"
cp -a -- "$H" "$prior" || die "cp -a failed; the clear never ran (a partial $prior may stand)"
for kind in f l d; do
  a=$(count_of "$H" "$kind"); b=$(count_of "$prior" "$kind")
  [ "$a" = "$b" ] || die "prior copy holds $b entries of type $kind where the house holds $a; the clear never ran"
done
hb=$(bytes_of "$H"); pb=$(bytes_of "$prior")
[ "$hb" = "$pb" ] || die "prior copy holds $pb file bytes where the house holds $hb; the clear never ran"
printf 'apply: prior copy holds %s file bytes, matching the house (du: %s)\n' "$pb" "$(size "$prior")"

for c in "${CLEAR[@]}"; do
  p=${c#*	}
  rp=$(realpath -m -- "$p")
  case "$rp" in "$H"/?*) ;; *) die "$p resolves outside $H at the clear; stopped there" ;; esac
  rm -rf -- "$p"
  printf 'cleared %s\n' "$p"
done

printf '\nwhat remains in %s:\n' "$H"
for e in "$H"/*; do printf '    %s  %s\n' "$(size "$e")" "$e"; done
[ -d "$H/config" ] && for e in "$H"/config/*; do printf '    %s  %s\n' "$(size "$e")" "$e"; done
exit 0
