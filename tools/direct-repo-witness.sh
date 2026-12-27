#!/usr/bin/env bash
# direct-repo-witness — exactly TWO places open a fresh Automerge Repo over the node's store, and every Repo outside mesh
# opens through mesh's one door (`openRepo`, @lararium/mesh/automerge-repo).
# A vessel's Repo stands over its homes (`standRepoHomes`, @lararium/keyhive/repo-homes), which calls that door once: the
# witness counts both names, so a call of either outside the two lawful files reads as a third Repo.
#
# ── WHY TWO, AND WHY A WITNESS RATHER THAN A REVIEW ─────────────────────────────────────────────
# ONE STORE, ONE HOLDER, AT EVERY INSTANT (`owned-store.ts`'s own law). A door that opened its OWN
# second Repo beside a standing vessel's never saw that vessel's live replica and was never seen by
# its peers — every door routes through the ONE held Repo instead. That leaves exactly
# two lawful openers, and only two:
#   · `open-node-vessel.ts` — the standing vessel's OWN Repo, opened once at boot and held for its
#     whole life;
#   · `owned-store.ts`'s `ownedStore` — the direct holder's Repo, opened for the moment of ONE act
#     with no vessel standing, and shut down before the claim releases.
# A review catches this once. A new command written next month, copying a neighbouring command's shape,
# would not know to avoid `openRepo(`, and nothing short of a build witness notices before its FIRST
# live-peer bug report. So this scans the real source, not memory of a review, every time the house asks.
#
# ── WHAT IT SCANS ────────────────────────────────────────────────────────────────────────────────
# Every `.ts` file under `packages/lararium-node/src` AND `packages/lares-cli/src` (dist and tests
# excluded — a test may plant a Repo of its own to inspect a fixture, which is not a door), with
# comments stripped so a docblock that NAMES the shape to explain why it is wrong never counts as
# a site. `DIRECT_REPO_ROOT` overrides the scan root for a self-test fixture; default is the repo
# this script sits in.
#
# A site counts under whatever LOCAL NAME each file imports `openRepo` AS: `import { openRepo as o }` then `o(` opens the
# same door, read PER FILE. A raw `new Repo(` counts the same way in EVERY package but mesh, and its lawful count reads zero.
#
# ── THE ENGINE ENTERS BY MESH ──────────────────────────────────────────────────────────────────────
# The same scan reads who takes `@automerge/*` by VALUE outside `packages/lararium-mesh`. Mesh lends the engine's names at
# `@lararium/mesh/automerge` and the Repo library's at `@lararium/mesh/automerge-repo`; a file that goes around them reads red
# unless LAWFUL_ENGINE names it with its reason (a platform's own adapter, a probe that must load the
# engine alone). A type-only import erases at the build and never counts.
#
# Exit 0 = exactly the two named sites and no other, and no engine import outside its lawful files. Exit 1 = named, every site found, with the two
# lawful ones marked and every other flagged as the drift this witness exists to catch.
set -uo pipefail
cd "$(dirname "$0")/.."

ROOT="${DIRECT_REPO_ROOT:-$(pwd)}"

python3 - "$ROOT" <<'PY'
import pathlib, re, sys

root = pathlib.Path(sys.argv[1])
scan_roots = [
    root / "packages" / "lararium-node" / "src",
    root / "packages" / "lares-cli" / "src",
]
scan_roots = [p for p in scan_roots if p.is_dir()]
if not scan_roots:
    print(f"[direct-repo] no source tree found under {root}")
    sys.exit(1)

LAWFUL = {
    "lararium-node/src/open-node-vessel.ts": "the standing vessel's own Repo, opened once at boot",
    "lararium-node/src/owned-store.ts":      "the direct holder's Repo (`ownedStore`), opened for one act",
}

def strip_comments(text: str) -> str:
    text = re.sub(r"/\*[\s\S]*?\*/", "", text)
    text = re.sub(r"^\s*//.*$", "", text, flags=re.MULTILINE)
    return text

def local_name(code: str, name: str) -> str:
    """What this file's import calls `name`: its alias where one stands, else `name` itself (so a planted bare call still counts)."""
    m = re.search(r"import\s*\{[^}]*\b" + name + r"\s+as\s+(\w+)[^}]*\}\s*from\s*[\"'][^\"']*automerge-repo[\"']", code)
    return m.group(1) if m else name

found: dict[str, int] = {}
for src in scan_roots:
    pkg_label = src.parent.name  # "lararium-node" / "lares-cli"
    for path in sorted(src.rglob("*.ts")):
        if "/tests/" in str(path) or path.name.endswith(".test.ts"):
            continue
        code = strip_comments(path.read_text(encoding="utf8"))
        # A vessel's Repo opens over its homes (`standRepoHomes`, @lararium/keyhive/repo-homes); a bare `openRepo(` opens one beside them.
        n = len(re.findall(r"\bstandRepoHomes\s*\(", code)) + len(re.findall(r"\b" + local_name(code, "openRepo") + r"\s*\(", code))
        if n > 0:
            found[f"{pkg_label}/src/{path.relative_to(src).as_posix()}"] = n

total = sum(found.values())
status = 0
print(f"[direct-repo] {total} Repo-opening site(s) (`standRepoHomes(`, `openRepo(`) under {', '.join(str(p) for p in scan_roots)}")
for name, n in sorted(found.items()):
    if name in LAWFUL:
        print(f"  ok      {name} ×{n} — {LAWFUL[name]}")
    else:
        print(f"  DRIFT   {name} ×{n} — a door that opens its OWN Repo never reaches a standing vessel's live peers")
        status = 1

for name, why in LAWFUL.items():
    if name not in found:
        print(f"  MISSING {name} — expected exactly one lawful site here ({why}), found none")
        status = 1
    elif found[name] != 1:
        print(f"  DRIFT   {name} carries {found[name]} sites, expected exactly 1")
        status = 1

if total != len(LAWFUL):
    print(f"[direct-repo] expected exactly {len(LAWFUL)} site(s) total, found {total}")
    status = 1

LAWFUL_ENGINE = {
    "lararium-node/src/open-node-vessel.ts":        "the standing vessel's websocket adapter",
    "lararium-node/src/durable-storage-adapter.ts": "node's storage adapter",
    "lararium-browser/src/strict-idb-adapter.ts":   "the browser's storage adapter",
}
FROM = re.compile(r"""^[ \t]*(?:import|export)\s+(?!type\b)([^;"']*?)\s*from\s*["']@automerge/[^"']+["']""", re.MULTILINE)
BARE = re.compile(r"""^[ \t]*import\s*["']@automerge/|\bimport\(\s*["']@automerge/""", re.MULTILINE)

def takes_value(code: str) -> bool:
    if BARE.search(code):
        return True
    for m in FROM.finditer(code):
        names = re.match(r"^\{([\s\S]*)\}$", m.group(1).strip())
        if names is None or any(n.strip() and not re.match(r"type\s", n.strip()) for n in names.group(1).split(",")):
            return True
    return False

around, raw = [], []
for pkg in sorted((root / "packages").iterdir()):
    src = pkg / "src"
    if pkg.name == "lararium-mesh" or not src.is_dir():
        continue
    for path in sorted([*src.rglob("*.ts"), *src.rglob("*.tsx")]):
        name = f"{pkg.name}/src/{path.relative_to(src).as_posix()}"
        if path.name.endswith(".test.ts") or ".generated." in path.name:
            continue
        code = strip_comments(path.read_text(encoding="utf8"))
        if re.search(r"\bnew\s+" + local_name(code, "Repo") + r"\s*\(", code):
            raw.append(name)
        if name not in LAWFUL_ENGINE and takes_value(code):
            around.append(name)
print(f"[direct-repo] {len(around)} file(s) outside mesh take @automerge/* by value beyond the {len(LAWFUL_ENGINE)} lawful ones")
for name in around:
    print(f"  AROUND  {name} — take the name from @lararium/mesh/automerge or @lararium/mesh/automerge-repo")
    status = 1
for name in raw:
    print(f"  RAW     {name} — a Repo opens through `openRepo` (@lararium/mesh/automerge-repo), never `new Repo(`")
    status = 1

sys.exit(status)
PY
