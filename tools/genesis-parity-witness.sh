#!/usr/bin/env bash
# genesis-parity-witness — what `genesis/` carries equals what the tree builds today, or the gap stands DECLARED.
#
# ── THE GAP THIS READS ──────────────────────────────────────────────────────────────────────────
# A founded vessel boots its wiki from `genesis/`: the engine blob and the packed plugin blobs the seed
# names, pulled by address from `genesis/cas`. The daemon's own doors run from `dist`. So a cure that
# lands in the tw5 source and its tracked bundle reaches the daemon at the next build, and reaches the
# wiki INSIDE a vessel (the in-VM face, the plain-server routes) only at the next genesis bake. Between
# the two, one tree holds two grammars, and no suite compares them: `build-freshness` reads the bundle
# against a fresh build, never against genesis.
#
# ── GENESIS FOLLOWS THE TREE, NO HAND BETWEEN ───────────────────────────────────────────────────
# The develop bake is a BUILD WRITE: the floor door (tools/floor-gate.mjs, its `genesis-bake` step) bakes
# after the build and its commit-build step commits seed.json, the new CAS blob and the superseded blob's
# removal with every other build write, so develop's genesis never lags develop's skins. The bake folds
# only shared bytes (the KUPONO law), so a tree whose skins stood still bakes byte for byte and commits
# nothing. A standing house reaches the new seed at its next boot: the node vessel follows the seed its
# image offers once per seed (`seed-follow`, a local floor adopted over the pin's base), and the founding
# record never moves. The engine stays held there at the base's own: a seed that moved it (the TW5
# submodule moved, an epoch act a re-found takes) still carries its skins over the base's engine.
#
# NO DECLARATION STANDS ANY MORE. `genesis/unbaked.json` (the "next labelled GENESIS RE-BAKE" a hand owed)
# retired with the floor door's bake: where one stands, it reads RED by name, and its cure deletes it.
#
# A drift never stands excused: a torn genesis (a CAS member that fails its own name, a blob the seed
# names and the CAS lacks, a stray CAS file, a blob no source builds, or a genesis file git does not
# track) reads RED as before, and so does any packed source running ahead of the seed.
#
# ── THE FLOOR ───────────────────────────────────────────────────────────────────────────────────
# Floor blobs answer to their own coherence and to their release, never to the live tree. The
# canonical manifest carries exactly four keys, `format`, `engine`, `plugins` and `records` (a manifest
# naming `grammar`, `snapshots` or `census` reads red: one inventory per bag, collapse-survey K5). `engine`
# names the seed's engine region witness; `plugins` names the sha256 of the `floor-plugin-offering` seed
# entry's bytes, an entry of kind floor carrying the plugin-offering mime; each record index names its
# `floor-<slug>.index` entry, and the envelopes rest in genesis/cas under their own CIDs: every one an index names, or, in a
# short floor, at least those of the doors (each meme tagged `lar:///ha.ka.ba/lares/api`, its slots with it). A short floor also holds
# each page the canon beside it leaves uncut; the bake reads that canon and refuses where it finds a page nowhere (`carryGenesisFloor`). The
# seed's floor witness names the manifest entry. A carrier edit cannot move this floor; only a release cuts
# and names another index. CAS and git checks cover its files (envelopes included) as every blob.
#
# THE FLOOR RIDES RELEASES. The develop bake (`build:genesis`) carries the indexes and envelopes the last release
# cut forward byte for byte and re-cuts code alone; only the release bake (`build:genesis-release`, a
# `main` release's cut) re-cuts them from canon. So a canon edit on develop reads green here and moves
# no genesis byte, while a plugin or engine edit still reads DRIFT: its bake moves the code blob, the
# offering and the manifest's code fields, and leaves every index where the release left it.
#
# ── ONE SERVED SEED ─────────────────────────────────────────────────────────────────────────────
# The hearth's Pronaos serves `/genesis/seed.json` and `/genesis/cas/<cid>` off the genesis root it boots, and the page
# reads the seed there. So the web dist carries no genesis: a `packages/lararium-web/dist/genesis` directory, or any dist
# file that holds the seed's `actorSeed`, reads RED as a second carrier of one bundle (pronaos: a static copy mirrors,
# never kindles). An unbuilt dist reads nothing and says so.
#
# ── WHAT IT COMPARES ────────────────────────────────────────────────────────────────────────────
#   · the ENGINE: `packages/lararium-tw5/tw5-core/<TW5_CORE_SCRIPT_FILENAME>` (a build output; the
#     filename reads from the tracked `generated-tw5-version.ts`) against the seed's `tiddlywikicore`;
#   · every PACKED PLUGIN FILE: each `.json` at the top of `packages/lararium-tw5/plugins/`, the bake's
#     own rule (`genesisPackedPluginFiles`), which holds the grammar bundle and the boot shadows. A file
#     that declares a plugin envelope answers to its `title`; any other answers to its file name;
#   · every SHELF PLUGIN PIN (`packages/lararium-node/scripts/shelf-plugin-pins.json`): the CAS blob under the pin's sha256
#     answers to the pin's id, and a pin with no such blob reads RED;
#   · the CAS: every blob the seed names stands at `genesis/cas/<sha256>` and hashes to that name, and
#     the directory holds nothing else.
# An engine blob absent from disk reads RED, never skipped: a comparison that did not run proves nothing.
#
# `GENESIS_PARITY_ROOT` overrides the tree for the self-test (`tools/genesis-parity-witness.test.mjs`).
#
# Exit 0 = genesis carries the tree's bytes. Exit 1 = each drifted
# artifact named with both addresses, and the one command that closes it.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

ROOT="${GENESIS_PARITY_ROOT:-$(pwd)}"

python3 - "$ROOT" <<'PY'
import hashlib, json, os, pathlib, re, subprocess, sys

root = pathlib.Path(sys.argv[1]).resolve()
TAG = "[genesis-parity]"
BAKE = "pnpm --filter @lararium/node build:genesis"
ENGINE_ID = "tiddlywikicore"

genesis = root / "genesis"
seed_path = genesis / "seed.json"
cas_dir = genesis / "cas"
marker_path = genesis / "unbaked.json"
plugins_dir = root / "packages" / "lararium-tw5" / "plugins"
version_ts = root / "packages" / "lararium-tw5" / "src" / "generated-tw5-version.ts"
core_dir = root / "packages" / "lararium-tw5" / "tw5-core"

reds = []

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def rel(path):
    return path.relative_to(root).as_posix()

def fail_early(msg):
    print(f"{TAG} RED  {msg}")
    sys.exit(1)

if not seed_path.is_file():
    fail_early(f"no genesis seed at {seed_path}: nothing to compare. Close it: {BAKE}")
try:
    seed = json.loads(seed_path.read_text())
    blobs = {bid: b["sha256"] for bid, b in seed["blobs"].items()}
    floor_ids = {bid for bid, b in seed["blobs"].items() if b.get("kind") == "floor"}
except Exception as e:
    fail_early(f"genesis/seed.json does not read as a seed ({e})")
if not blobs:
    fail_early("genesis/seed.json names no blob: an empty seed compares clean against nothing")

# ── the sources the bake reads ──────────────────────────────────────────────────────────────────
sources = {}        # blob id -> (path, sha256 | None)
unread = []
m = re.search(r'TW5_CORE_SCRIPT_FILENAME\s*=\s*"([^"]+)"', version_ts.read_text()) if version_ts.is_file() else None
if not m:
    unread.append(f"the engine's file name: {rel(version_ts)} names no TW5_CORE_SCRIPT_FILENAME")
else:
    core = core_dir / m.group(1)
    if core.is_file():
        sources[ENGINE_ID] = (core, sha(core))
    else:
        unread.append(f"the engine blob: {rel(core)} stands absent (a build output). Build it: pnpm --filter @lararium/tw5 build:tw5-vendor")

packed = sorted(p for p in plugins_dir.glob("*.json") if p.is_file()) if plugins_dir.is_dir() else []
if not packed:
    unread.append(f"the packed plugin files: {rel(plugins_dir)} holds no top-level .json")
for p in packed:
    bid = p.stem
    try:
        parsed = json.loads(p.read_text())
        if isinstance(parsed, dict) and isinstance(parsed.get("title"), str):
            bid = parsed["title"]
    except Exception:
        pass
    if bid in sources:
        reds.append(f"two sources answer to one blob id \"{bid}\": {rel(sources[bid][0])} and {rel(p)}")
        continue
    sources[bid] = (p, sha(p))

# The shelf plugins: each pin names a body the bake read from the library realm's git, so the committed CAS blob under the
# pin's sha256 stands as that id's source, and a pin with no such blob reads red.
pins_path = root / "packages" / "lararium-node" / "scripts" / "shelf-plugin-pins.json"
for pin in (json.loads(pins_path.read_text()) if pins_path.is_file() else []):
    body = cas_dir / pin["sha256"]
    if body.is_file():
        sources[pin["id"]] = (body, sha(body))
    else:
        reds.append(f"PIN  {pin['id']} pins {pin['sha256']} and genesis/cas holds no such blob")

for u in unread:
    reds.append(f"UNREAD  {u}")

# ── the retired declaration ─────────────────────────────────────────────────────────────────────
if marker_path.is_file():
    reds.append("RETIRED  genesis/unbaked.json stands: the floor door bakes genesis as a build write, so no gap waits on a hand; "
                "delete the file (git rm genesis/unbaked.json)")

# ── source against seed ─────────────────────────────────────────────────────────────────────────
ahead = []          # (id, path, tree sha, genesis sha | None)
for bid, (path, have) in sorted(sources.items()):
    carried = blobs.get(bid)
    if carried == have:
        continue
    ahead.append((bid, path, have, carried))
for bid, path, have, carried in ahead:
    was = carried if carried else "(genesis names no such blob)"
    reds.append(f"DRIFT  {bid}\n        tree     {rel(path)}  sha256 {have}\n        genesis  {was}")

for bid in sorted(set(blobs) - set(sources)):
    if bid in floor_ids:
        continue
    if bid == ENGINE_ID and any(u.startswith("the engine") for u in unread):
        continue
    reds.append(f"NO SOURCE  genesis names blob \"{bid}\" ({blobs[bid]}) and no file the bake reads builds it")

# ── the floor closes under its manifest and release witnesses ───────────────────────────────────
FLOOR_MANIFEST = "floor-manifest"
FLOOR_OFFERING = "floor-plugin-offering"
FLOOR_OFFERING_MIME = "application/vnd.lararium.plugin-offering+json"
FLOOR_FORMAT = "lararium-floor-manifest"
FLOOR_REQUIRED = ("lararium",)
FLOOR_INDEX_MIME = "application/vnd.lararium.floor-index+json"
FLOOR_INDEX_FORMAT = "lararium-floor-index"
WITNESS_PREFIX = "lar:///ha.ka.ba/bags/floor/genesis-cid-"
DOOR_TAG = "lar:///ha.ka.ba/lares/api"
manifest_entry = seed["blobs"].get(FLOOR_MANIFEST)
floor_witness = seed.get("tiddlers", {}).get(WITNESS_PREFIX + "floor")
named_indexes = set()
floor_envelopes = set()
if floor_ids or floor_witness is not None:
    if not floor_ids:
        reds.append("FLOOR  genesis-cid-floor names a release but the seed holds no floor entries")
    if not manifest_entry or FLOOR_MANIFEST not in floor_ids:
        reds.append("FLOOR  floor-manifest entry stands absent or lacks kind floor")
    else:
        manifest_path = cas_dir / blobs[FLOOR_MANIFEST]
        if manifest_path.is_file():
            try:
                raw_bytes = manifest_path.read_bytes()
                manifest = json.loads(raw_bytes.decode("utf-8"))
                keys = ("engine", "format", "plugins", "records")
                assert isinstance(manifest, dict) and sorted(manifest) == list(keys), "fields differ from the four fixed keys"
                assert manifest["format"] == FLOOR_FORMAT, f"format differs from {FLOOR_FORMAT}"
                assert all(isinstance(manifest[k], str) and manifest[k] and not re.search(r"[\x00-\x1f\x7f]", manifest[k]) for k in ("engine", "format", "plugins")), "a field carries an empty, ill-typed or control-bearing value"
                assert re.fullmatch(r"[0-9a-f]{64}", manifest["plugins"]), "plugins names no offering record's sha256"
                records = manifest["records"]
                assert isinstance(records, dict) and list(records) == sorted(records), "records hold no map, or its slugs stand unsorted"
                assert all(re.fullmatch(r"[a-z0-9][a-z0-9-]*", k) and isinstance(v, str) and re.fullmatch(r"[0-9a-f]{64}", v) for k, v in records.items()), "a record slug or index cid reads malformed"
                assert all(k in records for k in FLOOR_REQUIRED), "records lack lararium"
                # One canonical encoding across the floor family: keys sorted at every depth, as the index and envelope encode.
                canonical = json.dumps(manifest, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode("utf-8")
                assert raw_bytes == canonical, "bytes differ from canonical encoding"
            except Exception as e:
                reds.append(f"FLOOR  floor-manifest does not read as canonical {FLOOR_FORMAT}: {e}")
            else:
                doors, lacking = set(), []
                # ONE INVENTORY PER BAG: each index the manifest names stands as its own `floor-<slug>.index` entry, and every
                # envelope it names rests in genesis/cas under that CID.
                for slug, cid in records.items():
                    bid = f"floor-{slug}.index"
                    named_indexes.add(bid)
                    entry = seed["blobs"].get(bid)
                    if not entry or bid not in floor_ids:
                        reds.append(f"FLOOR  floor-manifest names {bid} but the seed holds no floor index entry")
                        continue
                    if cid != blobs[bid]:
                        reds.append(f"FLOOR  floor-manifest {slug} {cid} differs from {bid} entry {blobs[bid]}")
                        continue
                    if entry.get("mimeType") != FLOOR_INDEX_MIME:
                        reds.append(f"FLOOR  {bid} entry carries mime {entry.get('mimeType')}, expected {FLOOR_INDEX_MIME}")
                    index_path = cas_dir / cid
                    if not index_path.is_file():
                        continue
                    try:
                        body = json.loads(index_path.read_bytes().decode("utf-8"))
                        assert isinstance(body, dict) and list(body) == ["format", "records"] and body["format"] == FLOOR_INDEX_FORMAT, "fields differ from format, records"
                        entries = body["records"]
                        assert isinstance(entries, dict) and all(isinstance(e, dict) and isinstance(e.get("cid"), str) and re.fullmatch(r"[0-9a-f]{64}", e["cid"]) for e in entries.values()), "an entry names no envelope CID"
                    except Exception as e:
                        reds.append(f"FLOOR  {bid} does not read as a {FLOOR_INDEX_FORMAT}: {e}")
                        continue
                    tags_of = lambda e: (lambda t: t if isinstance(t, list) else [t])((e.get("fields") or {}).get("tags"))
                    opens = {t for t, e in entries.items() if "#" not in t and DOOR_TAG in tags_of(e)}
                    doors |= {e["cid"] for t, e in entries.items() if t.split("#", 1)[0] in opens}
                    for title, entry in sorted(entries.items()):
                        envelope = entry["cid"]
                        floor_envelopes.add(envelope)
                        member = cas_dir / envelope
                        if not member.is_file():
                            lacking.append((envelope, bid, title))
                        elif sha(member) != envelope:
                            reds.append(f"FLOOR  genesis/cas/{envelope} ({title}) does not hash to its own name")
                # A SHORT FLOOR HOLDS EVERY DOOR. A floor that opens none ships whole.
                for envelope, bid, title in lacking:
                    if not doors or envelope in doors:
                        reds.append(f"FLOOR  genesis/cas holds no envelope {envelope} that {bid} names for {title}")
                title = WITNESS_PREFIX + "engine"
                witness = seed.get("tiddlers", {}).get(title)
                cid = witness.get("tiddler", {}).get("cid") if isinstance(witness, dict) else None
                if not isinstance(cid, str) or not cid:
                    reds.append(f"FLOOR  {title} holds no cid witness")
                elif manifest["engine"] != cid:
                    reds.append(f"FLOOR  floor-manifest engine {manifest['engine']} differs from {title} {cid}")
                offering_entry = seed["blobs"].get(FLOOR_OFFERING)
                if not offering_entry or FLOOR_OFFERING not in floor_ids:
                    reds.append(f"FLOOR  {FLOOR_OFFERING} entry stands absent or lacks kind floor: the manifest's plugins names no offering")
                else:
                    if offering_entry.get("mimeType") != FLOOR_OFFERING_MIME:
                        reds.append(f"FLOOR  {FLOOR_OFFERING} entry carries mime {offering_entry.get('mimeType')}, expected {FLOOR_OFFERING_MIME}")
                    offering_path = cas_dir / blobs[FLOOR_OFFERING]
                    offering_sha = sha(offering_path) if offering_path.is_file() else blobs[FLOOR_OFFERING]
                    if manifest["plugins"] != offering_sha:
                        reds.append(f"FLOOR  floor-manifest plugins {manifest['plugins']} differs from {FLOOR_OFFERING} entry bytes {offering_sha}")
    cid = floor_witness.get("tiddler", {}).get("cid") if isinstance(floor_witness, dict) else None
    if not isinstance(cid, str) or not cid:
        reds.append(f"FLOOR  {WITNESS_PREFIX}floor holds no cid witness")
    elif manifest_entry and cid != blobs[FLOOR_MANIFEST]:
        reds.append(f"FLOOR  genesis-cid-floor {cid} differs from floor-manifest entry {blobs[FLOOR_MANIFEST]}")
    for bid in sorted(floor_ids - {FLOOR_MANIFEST, FLOOR_OFFERING, *named_indexes}):
        reds.append(f"FLOOR  unknown floor entry {bid} has no manifest field")

# ── the CAS closes under the seed ───────────────────────────────────────────────────────────────
named = set(blobs.values()) | floor_envelopes
held = {p.name for p in cas_dir.iterdir() if p.is_file()} if cas_dir.is_dir() else set()
for bid, want in sorted(blobs.items()):
    member = cas_dir / want
    if not member.is_file():
        reds.append(f"CAS  genesis/cas holds no member {want} for \"{bid}\" (a fresh bake leaves its new blob untracked: git add it)")
    elif sha(member) != want:
        reds.append(f"CAS  genesis/cas/{want} does not hash to its own name")
for stray in sorted(held - named):
    reds.append(f"CAS  genesis/cas/{stray} stands and the seed names no such blob (the bake prunes every blob its seed stops naming: bake again)")

# ── git holds every genesis file ────────────────────────────────────────────────────────────────
env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
top = subprocess.run(["git", "-C", str(root), "rev-parse", "--show-toplevel"], capture_output=True, text=True, env=env)
if top.returncode == 0 and pathlib.Path(top.stdout.strip()).resolve() == root:
    ls = subprocess.run(["git", "-C", str(root), "ls-files", "--", "genesis"], capture_output=True, text=True, env=env)
    tracked = set(ls.stdout.split("\n"))
    want_tracked = ["genesis/seed.json"] + [f"genesis/cas/{s}" for s in sorted(named & held)]
    for f in want_tracked:
        if f not in tracked:
            reds.append(f"UNTRACKED  {f} stands on disk and git does not track it: git add -- {f}")
    tracked_note = f"git tracks all {len(want_tracked)} genesis file(s)"
else:
    tracked_note = f"tracked-ness unread: {root} stands as no git tree's root"

# ── the web dist carries no genesis copy ────────────────────────────────────────────────────────
web_dist = root / "packages" / "lararium-web" / "dist"
if web_dist.is_dir():
    copy_dir = web_dist / "genesis"
    if copy_dir.exists():
        reds.append(f"WEB COPY  {rel(copy_dir)} stands: the hearth serves genesis off its own root; the web build carries none")
    actor = seed.get("actorSeed")
    if isinstance(actor, str) and actor:
        needle = actor.encode()
        for f in sorted(p for p in web_dist.rglob("*") if p.is_file() and copy_dir not in p.parents):
            if needle in f.read_bytes():
                reds.append(f"WEB COPY  {rel(f)} carries the genesis seed (its actorSeed {actor[:16]}…): the page reads the seed its hearth serves")
    web_note = "web dist carries no genesis copy" if not any(r.startswith("WEB COPY") for r in reds) else None
else:
    web_note = f"web dist unbuilt at {rel(web_dist)}: no copy to read"

# ── the verdict ─────────────────────────────────────────────────────────────────────────────────
compared = len(sources)
print(f"{TAG} {compared} source artifact(s) compared against {len(blobs)} genesis blob(s); {tracked_note}")
if web_note:
    print(f"  {web_note}")
for bid, (path, have) in sorted(sources.items()):
    if blobs.get(bid) == have:
        print(f"  ok        {bid}  {have[:16]}…  {rel(path)}")
if reds:
    print(f"  {len(reds)} RED:")
    for r in reds:
        print(f"    {r}")
    print("  A red here says the wiki INSIDE a founded vessel runs other bytes than the tree builds.")
    print("  The floor door bakes and commits it with the build's writes:  node tools/floor-gate.mjs <ref>")
    print(f"  In a bench, the same bake by hand:  {BAKE}  (it writes seed.json and the CAS whole, the superseded blob")
    print("    removed); commit genesis/ with the lane (git add genesis).")
    sys.exit(1)
if compared == 0:
    print("  RED: nothing compared")
    sys.exit(1)
print("  genesis carries the engine and every packed plugin file the tree holds")
PY
