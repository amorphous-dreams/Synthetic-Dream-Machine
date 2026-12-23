# THE IMAGE BUILDS FROM A COMMIT (road rank 4l, RD2), never from the live tree. `git archive <rev>`, and each submodule's
# own archive at the commit the revision pins, unpack in a scratch folder under the house's cache (outside the checkout
# and outside every bind), and compose builds from there through the env file, an override naming that folder as the
# context and the revision as the label. So an untracked or uncommitted file never rides an image; a dirty tree
# warns, names what it left out and builds from HEAD. A submodule whose checkout lacks the pinned commit is named and left out.
IMAGE_REF=$(value_of LARES_IMAGE); [ -n "$IMAGE_REF" ] || IMAGE_REF=lares-surface:local
FORGE_REF=$(value_of LARES_FORGE_IMAGE); [ -n "$FORGE_REF" ] || FORGE_REF=lares-forge:local
case "${IMAGE_REF##*/}" in *:*) IMAGE_REPO=${IMAGE_REF%:*} ;; *) IMAGE_REPO=$IMAGE_REF ;; esac
BUILT_REV=""

# THE OUTGOING IMAGE KEEPS A REVISION TAG (road rank 4l, RD3). Before a build moves the image tag, the image it held
# takes `<repo>:rev-<12 hex of its revision label>` (`rev-unlabeled-<12 hex of its id>` where it names no revision), so
# the house can step back by hand. After a raise lands (a build, or a kept tag moved back), the standing image keeps its own
# revision tags and the newest other image keeps ONE as the rollback (kīnā raise-images-accumulate); the rest untag, never a
# hand tag (a tag this shim did not write), an image a container runs, or the image the pūlama admitted last or last
# raised. A prune only untags (`docker rmi <tag>`, never a prune -a): the pūlama's admission record stays in its state.
REV_TAGS_KEPT=1
tag_outgoing() {
  t_line=$(docker image inspect --format '{{.Id}}|{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$IMAGE_REF" 2>/dev/null | tr -d '\r') || t_line=""
  [ -n "$t_line" ] || { printf 'lares-container: no image stands at %s yet, so no outgoing image takes a revision tag\n' "$IMAGE_REF" >&2; return 0; }
  t_id=${t_line%%|*}; t_rev=${t_line#*|}
  if printf '%s' "$t_rev" | grep -Eq '^[0-9a-f]{12,40}(-dirty)?$'; then
    t_tag="rev-$(printf '%s' "$t_rev" | cut -c1-12)"
    case "$t_rev" in *-dirty) t_tag="$t_tag-dirty" ;; esac
  else
    t_tag="rev-unlabeled-$(printf '%s' "${t_id#sha256:}" | cut -c1-12)"
  fi
  if docker tag "$IMAGE_REF" "$IMAGE_REPO:$t_tag"; then
    printf 'lares-container: the outgoing image keeps the tag %s:%s\n' "$IMAGE_REPO" "$t_tag" >&2
  else
    printf 'lares-container: the outgoing image could not take the tag %s:%s; the build goes on\n' "$IMAGE_REPO" "$t_tag" >&2
  fi
}
# The image the pūlama admitted last (its newest admission line, read from its state on the host) and the image it last
# raised (the host's report). Either may read empty.
pulama_admitted_last() {
  a_dir="$HOUSE/hearth/pulama/records"
  [ -d "$a_dir" ] || return 0
  # shellcheck disable=SC2012
  a_line=$(grep -l 'lares/pulama/admitted/' "$a_dir"/*.json 2>/dev/null | xargs -r ls -t 2>/dev/null | head -n 1) || a_line=""
  [ -n "$a_line" ] || return 0
  sed -n 's/.*image\\*"[[:space:]]*:[[:space:]]*\\*"\(sha256:[0-9a-f]\{64\}\).*/\1/p' "$a_line" 2>/dev/null | head -n 1
}
prune_rev_tags() {
  p_tags=$(docker image ls --format '{{.Tag}}' "$IMAGE_REPO" 2>/dev/null | tr -d '\r') || return 0
  p_admitted=$(pulama_admitted_last)
  p_raised=$(tr -d '\r\n' < "$HOUSE/hearth/pulama/image" 2>/dev/null) || p_raised=""
  p_stands=$(docker image inspect --format '{{.Id}}' "$IMAGE_REF" 2>/dev/null | tr -d '\r') || p_stands=""
  p_lines=""
  for p_tag in $p_tags; do
    printf '%s' "$p_tag" | grep -Eq '^rev-([0-9a-f]{12}(-dirty)?|unlabeled-[0-9a-f]{1,12})$' || continue
    p_info=$(docker image inspect --format '{{.Created}} {{.Id}}' "$IMAGE_REPO:$p_tag" 2>/dev/null | tr -d '\r') || continue
    [ -n "$p_info" ] || continue
    p_lines="$p_lines$p_info $p_tag
"
  done
  [ -n "$p_lines" ] || return 0
  p_n=0
  printf '%s' "$p_lines" | LC_ALL=C sort -r | while read -r p_created p_id p_tag; do
    # A tag on the standing image names the house as it stands: it neither counts toward the rollback nor prunes.
    [ -z "$p_stands" ] || [ "$p_id" != "$p_stands" ] || continue
    p_n=$((p_n + 1))
    [ "$p_n" -gt "$REV_TAGS_KEPT" ] || continue
    if [ -n "$p_admitted" ] && [ "$p_id" = "$p_admitted" ]; then printf 'lares-container: keeps %s:%s: the pūlama admitted it last\n' "$IMAGE_REPO" "$p_tag" >&2; continue; fi
    if [ -n "$p_raised" ] && [ "$p_id" = "$p_raised" ]; then printf 'lares-container: keeps %s:%s: the image the pūlama last raised\n' "$IMAGE_REPO" "$p_tag" >&2; continue; fi
    p_runs=$(docker ps -q --filter "ancestor=$p_id" 2>/dev/null) || p_runs="unknown"
    if [ -n "$p_runs" ]; then printf 'lares-container: keeps %s:%s: a container runs it\n' "$IMAGE_REPO" "$p_tag" >&2; continue; fi
    if docker rmi "$IMAGE_REPO:$p_tag" >/dev/null; then printf 'lares-container: pruned %s:%s (created %s)\n' "$IMAGE_REPO" "$p_tag" "$p_created" >&2
    else printf 'lares-container: %s:%s could not prune; it stands\n' "$IMAGE_REPO" "$p_tag" >&2; fi
  done
}
# THE FLOOR TAKES IMAGE BUILDS TOO (mandate/floor-gate-1, operator Q4; floor-in-the-wiki). An image build writes as much as
# a test battery (the box's docker held ~54G, 22G of it build cache, the night the VHD died), so the compose build asks the
# work floor like any heavy run: `lares floor run holder=image-build -- <compose build>` (the herm's one judge admits it by
# C: headroom and the load against the cores; the host gate meters C: and stops the build below the disk floor; a dark
# house runs it as a metered lone run). A build already inside a held run (a kūkulu under `lares floor run`) runs on:
# tools/floor-held.mjs reads the run's key off its ancestry. With no host node, or a host CLI not yet built (a cold clone's
# first build), no floor answers, so the image builds unpaced and the line says so. After each build the build CACHE
# prunes to a budget (`docker builder prune --keep-storage`): cache only, never an image, so the kept revision tags still back
# `lares rite kukulu rollback=` (the image before) and `rollback=<rev>`.
floor_run() { # the command, run under its place on the work floor; answers the command's own exit code
  if ! command -v node >/dev/null 2>&1; then
    printf '%s\n' 'lares-container: no host node reads the work floor here, so the image builds unpaced' >&2
    "$@"; return $?
  fi
  if node "$HERE/floor-held.mjs" >/dev/null 2>&1; then
    printf '%s\n' 'lares-container: the floor already stands held by this run; the image builds inside it' >&2
    "$@"; return $?
  fi
  fr_bin=${LARES_BIN:-$HERE/../packages/lares-cli/bin/lares.mjs}
  if [ -z "${LARES_BIN:-}" ] && [ ! -f "$HERE/../packages/lares-cli/dist/src/bin/lares.js" ]; then
    printf '%s\n' 'lares-container: the host CLI stands unbuilt (a cold clone), so no work floor answers; the image builds unpaced, and the next build asks the floor once `pnpm run build:host` lands' >&2
    "$@"; return $?
  fi
  printf '%s\n' 'lares-container: the image build asks the floor (lares floor run holder=image-build)' >&2
  node "$fr_bin" floor run holder=image-build -- "$@"
}
# THE BUDGETED PRUNE (kina each-raise-fetches-the-world-again): burn-all made every raise refetch every wheel and package. The cache
# now keeps what recent builds used (the lock-keyed deps and sensorium-python-seat layers, the pip and pnpm cache mounts) and
# evicts the least recently used past a byte budget (`docker builder prune --keep-storage`). The budget reads, in order, from
# LARES_BUILD_CACHE_BUDGET (a docker size, e.g. 8gb), then a quarter of the free space on the work floor's C: drive where it
# answers (/mnt/c on WSL; clamped 2gb..BUILD_CACHE_DEFAULT_GB), else the named default of 10gb. 22G of cache killed a disk once;
# the ceiling holds that wound shut.
BUILD_CACHE_DEFAULT_GB=10
build_cache_budget() {
  if [ -n "${LARES_BUILD_CACHE_BUDGET:-}" ]; then printf '%s' "$LARES_BUILD_CACHE_BUDGET"; return 0; fi
  bc_free=""
  if [ -d /mnt/c ]; then bc_free=$(df -Pk /mnt/c 2>/dev/null | awk 'NR==2 { print int($4 / 1048576) }'); fi
  case "$bc_free" in
    ''|*[!0-9]*) printf '%sgb' "$BUILD_CACHE_DEFAULT_GB" ;;
    *) bc_q=$((bc_free / 4)); [ "$bc_q" -ge 2 ] || bc_q=2; [ "$bc_q" -le "$BUILD_CACHE_DEFAULT_GB" ] || bc_q=$BUILD_CACHE_DEFAULT_GB; printf '%sgb' "$bc_q" ;;
  esac
}
prune_build_cache() {
  pb_budget=$(build_cache_budget)
  if docker builder prune --force --keep-storage="$pb_budget" >/dev/null 2>&1; then printf 'lares-container: the build cache keeps up to %s (least recently used evicts; the lock-named layers and mounts stay; every image stands)\n' "$pb_budget" >&2
  else printf 'lares-container: the build cache could not prune; it stands\n' >&2; fi
}
# THE WIRE BILL: before the build fetches, say what the wire must carry where the locks tell. A lock whose digest matches the
# last build that stood (kept under $HOUSE/cache/lock-digests) means its layer reads CACHED and the wire stays quiet. The new
# digests wait beside the context and rest only once the build stands: a build that broke mid-fetch proves no lock cached.
wire_bill() { # $1 = the unpacked build context
  wb_new="$1.locks"; wb_old="$HOUSE/cache/lock-digests"
  for wb_f in pnpm-lock.yaml packages/lararium-sensorium/requirements-image.lock; do
    [ -f "$1/$wb_f" ] || continue
    printf '%s %s\n' "$(sha256sum "$1/$wb_f" | cut -c1-16)" "$wb_f"
  done > "$wb_new" 2>/dev/null || return 0
  for wb_f in pnpm-lock.yaml packages/lararium-sensorium/requirements-image.lock; do
    [ -f "$1/$wb_f" ] || continue
    case "$wb_f" in pnpm-lock.yaml) wb_n=$(grep -c 'integrity' "$1/$wb_f" 2>/dev/null) || wb_n="?"; wb_what="packages" ;; *) wb_n=$(grep -c '==' "$1/$wb_f" 2>/dev/null) || wb_n="?"; wb_what="wheels" ;; esac
    if [ -f "$wb_old" ] && grep -qxF "$(grep -F " $wb_f" "$wb_new")" "$wb_old"; then
      printf 'lares-container: wire bill: %s unmoved; its layer reads CACHED and fetches nothing\n' "$wb_f" >&2
    else
      printf 'lares-container: wire bill: %s moved or unseen; up to %s %s to fetch over the wire (cache mounts serve what they hold)\n' "$wb_f" "$wb_n" "$wb_what" >&2
    fi
  done
}
build_image() { # $1 = the revision; the rest = compose-build args
  b_at=$1; shift
  [ -n "$GIT_REV" ] || die "build refuses: no git checkout answers at $SHIM_DIR, so the image's revision label would name no commit; build from a checkout"
  b_top=$(git -C "$SHIM_DIR" rev-parse --show-toplevel) || die "build refuses: no git checkout answers at $SHIM_DIR"
  b_rev=$(git -C "$b_top" rev-parse --verify --quiet "$b_at^{commit}") || die "build refuses: $b_at names no commit in $b_top; nothing built"
  b_short=$(printf '%s' "$b_rev" | cut -c1-12)
  b_left=$(git -C "$b_top" status --porcelain 2>/dev/null) || b_left=""
  if [ -n "$b_left" ]; then
    printf 'lares-container: the checkout holds %s uncommitted or untracked path(s); the image builds from %s and leaves them out:\n' "$(printf '%s\n' "$b_left" | wc -l | tr -d ' ')" "$b_short" >&2
    printf '%s\n' "$b_left" | head -n 20 | sed 's/^/  /' >&2
  fi
  mkdir -p -- "$HOUSE/cache" || die "cannot make $HOUSE/cache; nothing built"
  b_ctx=$(mktemp -d "$HOUSE/cache/build.XXXXXX") || die "cannot make a scratch folder under $HOUSE/cache; nothing built"
  b_ov="$HOUSE/cache/build-override.${b_ctx##*.}"
  case "$(realpath -m -- "$b_ctx")/" in "$(realpath -m -- "$b_top")/"*) rm -rf -- "$b_ctx"; die "build refuses: the house's cache ($HOUSE/cache) rests inside the checkout; name a LARES_HOUSE outside it" ;; esac
  case "$b_ctx" in *"'"*|*"
"*) rm -rf -- "$b_ctx"; die "build refuses a house path that holds a quote or a newline" ;; esac
  b_fail() { rm -rf -- "$b_ctx" "$b_ctx.tar" "$b_ctx.locks" "$b_ov"; die "$1"; }
  git -C "$b_top" archive --format=tar -o "$b_ctx.tar" "$b_rev" && tar -xf "$b_ctx.tar" -C "$b_ctx" || b_fail "the archive of $b_short did not unpack; nothing built"
  rm -f -- "$b_ctx.tar"
  # Each submodule at the commit this revision pins (a gitlink: mode 160000), from its own checkout.
  b_mods=$(git -C "$b_top" ls-tree -r "$b_rev" | awk -F '\t' '$1 ~ / commit / { split($1, m, " "); print m[3] " " $2 }')
  if [ -n "$b_mods" ]; then
    while IFS=' ' read -r b_sha b_path; do
      [ -n "$b_sha" ] || continue
      if [ -e "$b_top/$b_path/.git" ] && git -C "$b_top/$b_path" cat-file -e "$b_sha^{commit}" 2>/dev/null; then
        mkdir -p -- "$b_ctx/$b_path"
        git -C "$b_top/$b_path" archive --format=tar -o "$b_ctx.tar" "$b_sha" && tar -xf "$b_ctx.tar" -C "$b_ctx/$b_path" || b_fail "the submodule $b_path at $(printf '%s' "$b_sha" | cut -c1-12) did not unpack; nothing built"
        rm -f -- "$b_ctx.tar"
      else
        printf 'lares-container: the submodule %s stands unchecked-out or lacks its pinned commit %s here, so the image builds without it\n' "$b_path" "$(printf '%s' "$b_sha" | cut -c1-12)" >&2
      fi
    done <<EOF
$b_mods
EOF
  fi
  # THE PŪLAMA'S CODE CLOSURE rides the image as a label (`lares.pulama.closure`): the pūlama runs the vessel's image, so a
  # build compares this digest, never the image id, to decide whether the standing pūlama must re-stand and re-light.
  b_closure=""
  if command -v node >/dev/null 2>&1; then b_closure=$(node "$HERE/pulama-closure.mjs" "$b_ctx" 2>/dev/null | tr -d '\r') || b_closure=""; fi
  if printf '%s' "$b_closure" | grep -Eq '^sha256:[0-9a-f]{64}$'; then
    printf "lares-container: the pūlama's code closure reads %s\n" "$(printf '%s' "$b_closure" | cut -c1-19)" >&2
  else
    b_closure=""
    printf '%s\n' 'lares-container: no pūlama code closure reads from this tree (no host node, or no pūlama entry), so the image carries none and a pūlama beside it reads as moved' >&2
  fi
  # THE FORGE'S OWN CLOSURE rides its image as a label (`lares.forge.closure`): Dockerfile.forge and the context inputs it reads
  # (tools/raise-plan.mjs). The forge reads no vessel image: it borrows the house's lares CLI tree at run time through the
  # read-only checkout bind (as it borrows the host's claude, codex and copilot), so a CLI change goes live there with no build and
  # no restart. The forge builds where its own closure moved, where its image carries none, or where no closure reads (no host
  # node, no tool), and otherwise its image keeps and its container stands through the raise.
  b_forge=forge-node; b_fclosure=""
  if command -v node >/dev/null 2>&1 && [ -f "$HERE/raise-plan.mjs" ]; then b_fclosure=$(node "$HERE/raise-plan.mjs" closure "$b_ctx" 2>/dev/null | tr -d '\r') || b_fclosure=""; fi
  if printf '%s' "$b_fclosure" | grep -Eq '^sha256:[0-9a-f]{64}$'; then
    b_fwas=$(docker image inspect --format '{{ index .Config.Labels "lares.forge.closure" }}' "$FORGE_REF" 2>/dev/null | tr -d '\r') || b_fwas=""
    if [ "$b_fwas" = "$b_fclosure" ]; then
      b_forge=""
      printf "lares-container: the forge's own closure stands unmoved (%s); its image keeps, and the forge stands through this raise\n" "$(printf '%s' "$b_fclosure" | cut -c1-19)" >&2
    else
      printf "lares-container: the forge's own closure moved (%s -> %s); the forge builds too\n" "$(printf '%s' "${b_fwas:-none}" | cut -c1-19)" "$(printf '%s' "$b_fclosure" | cut -c1-19)" >&2
    fi
  else
    b_fclosure=""
    printf '%s\n' "lares-container: no forge closure reads from this tree (no host node, or no Dockerfile.forge input), so the forge builds beside the vessel" >&2
  fi
  printf "services:\n  lares:\n    build:\n      context: '%s'\n      args:\n        GIT_REV: '%s'\n        PULAMA_CLOSURE: '%s'\n  forge-node:\n    build:\n      context: '%s'\n      args:\n        FORGE_CLOSURE: '%s'\n" "$b_ctx" "$b_rev" "$b_closure" "$b_ctx" "$b_fclosure" > "$b_ov"
  GIT_REV=$b_rev; export GIT_REV
  tag_outgoing
  wire_bill "$b_ctx"
  printf 'lares-container: building the vessel image (every package) from commit %s\n' "$b_short" >&2
  if [ -n "$ENV_ARGS" ]; then b_envf=$ENV_FILE; else b_envf=/dev/null; fi
  # ONE REVISION, ONE IMAGE (raise-binds-a-vanished-image, live at 65a95e659ec8): two raises of one revision each asked the floor,
  # and the second built again once the first had landed, so the tag moved to a fresh digest and the digest the first rite's halves
  # bound left the host. The build reads the tag's label again once the floor grants it: where a build that held the floor meanwhile
  # left the tag on this very revision, that image stands and no second build moves it. A tag already on the revision before the
  # wait (a deliberate rebuild) builds as asked.
  b_was=$(label_of "$IMAGE_REF")
  # shellcheck disable=SC2016
  if floor_run sh -c 'if [ "$3" != "$2" ] && [ "$(docker image inspect --format "{{ index .Config.Labels \"org.opencontainers.image.revision\" }}" "$1" 2>/dev/null | tr -d "\r")" = "$2" ]; then printf "lares-container: %s took the image of %s while this build waited for the floor; that image stands, and no second build moves the tag\n" "$1" "$(printf "%s" "$2" | cut -c1-12)" >&2; exit 0; fi; shift 3; exec "$@"' \
    sh "$IMAGE_REF" "$b_rev" "$b_was" docker compose --env-file "$b_envf" -f "$COMPOSE_FILE_PATH" -f "$b_ov" build "$@" lares $b_forge; then b_rc=0; else b_rc=$?; fi
  prune_build_cache
  if [ "$b_rc" -eq 0 ] && [ -f "$b_ctx.locks" ]; then mv -f -- "$b_ctx.locks" "$HOUSE/cache/lock-digests" 2>/dev/null || true; fi
  rm -rf -- "$b_ctx" "$b_ctx.locks" "$b_ov"
  [ "$b_rc" -eq 0 ] || die "the build failed (above); $IMAGE_REF stands as it stood"
  BUILT_REV=$b_rev
  prune_rev_tags
  printf 'lares-container: the vessel image stands rebuilt from %s (revision %s); `up` stands it\n' "$b_short" "$b_rev" >&2
  build_host "$b_top" "$b_rev"
}

# THE HOST BUILDS FROM THE SAME REVISION. The host's own `lares` runs this checkout's build, so an image built from the
# commit the checkout stands at takes the host CLI with it (`pnpm run build:host`): one verb keeps the two in step. A
# checkout standing elsewhere (an `at=` of another commit) keeps its own build, and the line names both revisions.
build_host() { # $1 = the checkout's top, $2 = the revision the image carries
  h_head=$(git -C "$1" rev-parse HEAD 2>/dev/null) || h_head=""
  h_short=$(printf '%s' "$2" | cut -c1-12)
  if [ "$h_head" != "$2" ]; then
    printf 'lares-container: the checkout stands at %s and the image carries %s, so the host CLI keeps its own build; build from the checkout'"'"'s commit to bring both into step\n' "$(printf '%s' "$h_head" | cut -c1-12)" "$h_short" >&2
    return 0
  fi
  # THE RITE BUILT IT ALREADY: a kūkulu that found its own code behind built the host CLI from this very head and ran again from it,
  # naming the head in LARES_RITE_FRESH (rite-fresh.ts). A second build of the same bytes only spends the raise's time.
  if [ "${LARES_RITE_FRESH:-}" = "$2" ]; then
    printf 'lares-container: the host CLI stands built from %s already (this rite built it)\n' "$h_short" >&2
    return 0
  fi
  printf 'lares-container: the host CLI builds from %s, the revision the image carries\n' "$h_short" >&2
  pnpm --dir "$1" run --silent build:host >&2 || die "the host CLI build failed (above); the image stands built from $h_short, and the host keeps its prior build"
}

