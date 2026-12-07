#!/usr/bin/env bash
# mesh-coverage-witness — every reachable mesh state has a scenario, or is declared unreachable.
#
# ⚠ IT READS CLAIMS, NEVER PASSES. A `# COVERS:` line says a scenario MEANS to walk a cell; whether the
# walk stands green is what running the scenario answers. Measured the hard way: four ladder steps
# claimed their cells while carrying a realm id outside 0-9a-f, so the verb refused at usage on every
# run and this witness still reported the cells walked. Read it beside a green run, never instead of one.
#
# ── WHY THE MATRIX IS DERIVED AND NOT WRITTEN ───────────────────────────────────────────────────
# This tree's own record names the failure six times: a hand-written enumeration cannot notice what
# it missed. A scenario list maintained by hand drifts the moment the code grows a state, and drifts
# SILENTLY — every listed scenario still passes, so nothing reports the hole.
#
# So the axes come from the code's own unions. `federationPosture`, `nexusPhase` and `realmStanding`
# each declare their states in one place, this reads them there, and a new state appears in the
# matrix the day it is added rather than the day somebody remembers.
#
# ── AND THE AXIS LIST IS ITSELF HAND-WRITTEN ────────────────────────────────────────────────────
# A new STATE on an existing axis appears here on its own. A new DIMENSION does not: the three
# `union(...)` calls below are chosen by hand, so this reports 18/18 green while whole dimensions sit
# unmeasured. That is the same failure one level up, and naming it here is cheaper than rediscovering
# it from a green run.
#
# WHAT THESE AXES DO NOT REACH, measured: every cell holds ONE cabal (the harness carries a single
# `REALM=`), one principal class (every vessel a full-caps founder or joiner — never an independent
# operator running a node without caps on the base grammar), one cap tier, and one crossing direction.
# Those are TOPOLOGY, not vessel state, so they do not belong on these axes — they want an instrument
# beside this one. A Nexus is defined by many cabals sharing hardware, and nothing here varies that.
#
# ── WHAT A SCENARIO CLAIMS ──────────────────────────────────────────────────────────────────────
# Each scenario in `mesh-scenarios.sh` declares the cell it walks with a `# COVERS:` line. The
# witness compares claims against the derived space and reports what nothing claims.
#
# UNREACHABLE CELLS ARE DECLARED, NEVER SILENTLY SKIPPED — the same idiom `surface-parity` uses for
# its exemptions: a reason that prints every run, where the next reader meets it, rather than an
# absence somebody has to rediscover.
#
# ── A DECLARATION AND A CLAIM NEVER SHARE A CELL ────────────────────────────────────────────────
# A cell declared unreachable names the door whose absence makes it so. The day a scenario claims that
# cell, the door stands, and the declaration reads RED until a hand removes it: a reason that outlives
# its door hides the same hole a missing scenario does.
#
# ── IT RUNS IN `witness-all`, BY THE GLOB ───────────────────────────────────────────────────────
# Every cell reads claimed or declared, so the fleet runs this witness with the rest and any drift
# between the axes and the claims reads red there.
set -uo pipefail
cd "$(dirname "$0")/.."

python3 - <<'PY'
import pathlib, re, sys, itertools
sys.path.insert(0, str(pathlib.Path("tools").resolve()))
from code_scan import mask_non_code

MESH = pathlib.Path("packages/lararium-mesh/src")
CLI  = pathlib.Path("packages/lares-cli/src")
SCEN = pathlib.Path("tools/mesh-scenarios.sh")

def union(path: str, name: str, root: pathlib.Path = MESH) -> list[str]:
    """Read a closed string union from the module that declares it — never transcribed here.

    It reads CODE: the declaration matches against the source with comments and strings masked, so a union quoted
    in a comment or a string never stands in for the declared one, and the values read from the original text at
    the matched span. A missing module or an axis that declares no values refuses; no axis is ever invented."""
    try:
        src = (root / path).read_text()
    except FileNotFoundError:
        print(f"[mesh-coverage] no state union source at {root / path} — the matrix is underivable")
        sys.exit(1)
    m = re.search(rf'^[ \t]*export[ \t]+type[ \t]+{name}\s*=([^;]+);', mask_non_code(src), re.M)
    if not m:
        print(f"[mesh-coverage] cannot read the state union {name} from {path} — the matrix is underivable")
        sys.exit(1)
    values = re.findall(r'"([a-z-]+)"', src[m.start(1):m.end(1)])
    if not values:
        print(f"[mesh-coverage] {name} in {path} declares no values — the matrix is underivable")
        sys.exit(1)
    return values

phases  = union("nexus-phase.ts",     "NexusPhaseName", root=CLI)
realms  = union("realm-standing.ts",  "RealmStandingName")
posture = union("federation-gate.ts", "FederationPosture")

cells = [f"{p}/{ph}/{r}" for p, ph, r in itertools.product(posture, phases, realms)]

text  = SCEN.read_text()
claims = set(re.findall(r'#\s*COVERS:\s*([a-z-]+/[a-z-]+/[a-z-]+)', text))

# A cell nothing can reach states WHY, and prints every run. An absence with no reason is how a gap
# becomes permanent: the next reader cannot tell "impossible" from "nobody got to it".
# A cell belongs here when nothing CAN reach it, never when nobody has. Each reason names the door a
# later reader can check, and the claim check below overturns the entry the day that door stands.
#
# A CONTRACT MOVES NO PHASE, so no contracted partner makes a NEXUS cell: every scenario that contracts
# two operators walks a SEED cell, however many chairs the founder seats.
NO_JOINT_FOUNDING = (
    "a NEXUS stands when two operators each seat their own key in one FRESH charter "
    "(lar:///ha.ka.ba/lararium/mesh/kahu#/seed-and-nexus). No CLI verb founds that joint genesis: "
    "`seal seat` refuses a foreign seat by fingerprint (`foreignSeats`, packages/lares-cli/src/seal-import.ts), "
    "and the Nexus founding act stands in the roadmap's R-CHARTER train "
    "(lar:///ha.ka.ba/lares/docs/stable-founding-road, a working plan in the shared Kahu wiki's working layer)"
)
UNREACHABLE: dict[str, str] = {
    f"{p}/nexus/{r}": NO_JOINT_FOUNDING for p in posture for r in realms if "nexus" in phases
}

# A SCENARIO THAT DECLARES NOTHING IS AMBIGUOUS, and the ambiguity is the hazard: a reader cannot
# tell "walks a cell somebody else already claimed" from "nobody ever wrote the claim". Duplicate
# claims are fine and expected — several scenarios legitimately walk the same cell from different
# directions — so this asks only that every scenario SAY which one.
scenarios = re.findall(r'^run_([a-z_]+)\(\)', text, re.M)
declared  = re.findall(r'#\s*COVERS:[^\n]*\n(?:#[^\n]*\n)*run_([a-z_]+)\(\)', text, re.M)
silent    = sorted(set(scenarios) - set(declared))

unknown = sorted(c for c in claims if c not in cells)
overturned = sorted(c for c in claims if c in UNREACHABLE)
stale_decl = sorted(c for c in UNREACHABLE if c not in cells)
missing = sorted(c for c in cells if c not in claims and c not in UNREACHABLE)

print(f"[mesh-coverage] axes: posture {posture} · phase {phases} · realm {realms}")
print(f"[mesh-coverage] {len(cells)} cell(s) · {len(claims)} claimed · {len(UNREACHABLE)} declared unreachable "
      f"· {len(scenarios)} scenario(s)")
for why in dict.fromkeys(UNREACHABLE.values()):
    print(f"      unreachable {' · '.join(c for c, w in UNREACHABLE.items() if w == why)}")
    print(f"        {why}")

if unknown:
    print("[mesh-coverage] a scenario CLAIMS a cell the axes do not contain:")
    for c in unknown: print(f"      {c}")
if overturned:
    print("[mesh-coverage] a scenario CLAIMS a cell DECLARED UNREACHABLE — the door stands; remove the declaration:")
    for c in overturned: print(f"      {c}")
if stale_decl:
    print("[mesh-coverage] a cell DECLARED UNREACHABLE sits outside the axes — the declaration outlived its axis:")
    for c in stale_decl: print(f"      {c}")
if missing:
    print("[mesh-coverage] NO SCENARIO WALKS THESE:")
    for c in missing: print(f"      {c}")
    print("      Add a scenario with `# COVERS: <cell>`, or declare the cell unreachable with its reason.")
if silent:
    print("[mesh-coverage] a scenario DECLARES NO CELL — say which one it walks, even if another scenario shares it:")
    for s in silent: print(f"      run_{s}")
if unknown or overturned or stale_decl or missing or silent:
    sys.exit(1)
print("[mesh-coverage] every reachable cell is claimed, and every other cell declares its reason")
PY
