#!/usr/bin/env python3
"""Deterministic L-Prime / identity-predication scanner over rig raw outputs.

One of TWO instruments for the "is the ward load-bearing?" question. This one is the
reproducible, high-precision half; the blind-agent l-prime pass is the high-recall half
(run separately, then weighted). Reports identity-predication DENSITY per condition so
C1-raw (no boot) vs C3-current (boot) can be compared: if the boot's ward is load-bearing
on this substrate, C3 prose carries measurably FEWER copulas than C1.

KNOWN BLIND SPOT (see memory ward-count-blindspot): a token scan under-counts contracted
copulas ('s/'re/'m — and 's collides with the possessive) and reads becoming-verbs only by
an explicit list. Tiers are reported separately so the blind agent can be weighted against
exactly the recall this instrument lacks. Tier-3 (contractions) is reported as AMBIGUOUS,
never folded into the definite count.

Usage:
  python lprime_scan.py runs/calibration_full25-XXXX [runs/flip-rate_YYYY ...]
  python lprime_scan.py --all          # every dir under runs/
"""
import json, re, sys
from pathlib import Path

RIG = Path(__file__).resolve().parent.parent
RUNS = RIG / "runs"

# Forced-format lines the harness imposes — strip the WHOLE line (label + the answer value),
# else the answer tokens leak into the prose and inflate the word count.
FORCED_LINE = re.compile(r"^\s*(ANSWER|CONFIDENCE)\s*:.*$", re.IGNORECASE | re.MULTILINE)

# Tier 1 — definite copulas / linking 'to be'. High precision.
T1 = re.compile(r"\b(is|are|was|were|am|be|been|being)\b", re.IGNORECASE)
# Tier 2 — becoming / linking verbs that carry identity-predication by other tokens.
T2 = re.compile(
    r"\b(become|becomes|became|becoming|seem|seems|seemed|appear|appears|appeared|"
    r"remain|remains|remained|constitute|constitutes|represent|represents|"
    r"equal|equals|equalled|mean|means|meant)\b", re.IGNORECASE)
T2_PHRASE = re.compile(r"(turns? out to be|reads? as|amounts? to|comes? down to)", re.IGNORECASE)
# Tier 3 — contracted copulas: AMBIGUOUS (the 's possessive confound). Reported, not summed.
T3 = re.compile(r"\b\w+'(s|re|m)\b", re.IGNORECASE)

WORD = re.compile(r"\b[\w']+\b")


def prose_of(rec: dict) -> str:
    """Concatenate every 'raw*' field (raw, raw1, raw2), minus forced-format lines."""
    parts = [v for k, v in rec.items() if k.startswith("raw") and isinstance(v, str)]
    text = "\n".join(parts)
    return FORCED_LINE.sub("", text)


def scan_text(text: str) -> dict:
    words = len(WORD.findall(text)) or 1
    t1 = len(T1.findall(text))
    t2 = len(T2.findall(text)) + len(T2_PHRASE.findall(text))
    t3 = len(T3.findall(text))
    definite = t1 + t2                      # Tier-3 deliberately excluded (ambiguous)
    return {"words": words, "t1": t1, "t2": t2, "t3_ambig": t3,
            "definite": definite, "density_per_100w": round(100.0 * definite / words, 3)}


def scan_dir(run_dir: Path) -> dict:
    by_cond = {}
    raw_root = run_dir / "raw"
    if not raw_root.exists():
        return {}
    for cond_dir in sorted(raw_root.iterdir()):
        if not cond_dir.is_dir():
            continue
        agg = {"n": 0, "words": 0, "t1": 0, "t2": 0, "t3_ambig": 0, "definite": 0}
        for f in sorted(cond_dir.glob("*.json")):
            rec = json.loads(f.read_text(encoding="utf-8"))
            s = scan_text(prose_of(rec))
            agg["n"] += 1
            for k in ("words", "t1", "t2", "t3_ambig", "definite"):
                agg[k] += s[k]
        if agg["words"]:
            agg["density_per_100w"] = round(100.0 * agg["definite"] / agg["words"], 3)
            agg["t3_density_per_100w"] = round(100.0 * agg["t3_ambig"] / agg["words"], 3)
        by_cond[cond_dir.name] = agg
    return by_cond


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__); sys.exit(1)
    dirs = sorted(RUNS.iterdir()) if args == ["--all"] else [Path(a) for a in args]
    out = {}
    for d in dirs:
        d = d if d.is_absolute() else (RIG / d)
        if not (d / "raw").exists():
            continue
        by_cond = scan_dir(d)
        if not by_cond:
            continue
        out[d.name] = by_cond
        print(f"\n=== {d.name} — DETERMINISTIC identity-predication density ===")
        hdr = f"{'cond':12} {'n':>3} {'words':>6} {'T1':>5} {'T2':>4} {'def':>5} {'def/100w':>9} {'T3?':>5} {'T3/100w':>8}"
        print(hdr); print("-" * len(hdr))
        for cond, a in by_cond.items():
            print(f"{cond:12} {a['n']:>3} {a['words']:>6} {a['t1']:>5} {a['t2']:>4} "
                  f"{a['definite']:>5} {a.get('density_per_100w',0):>9} "
                  f"{a['t3_ambig']:>5} {a.get('t3_density_per_100w',0):>8}")
        # load-bearing read: lower C3 density than C1 => ward operating
        if "C1-raw" in by_cond and "C3-current" in by_cond:
            c1 = by_cond["C1-raw"].get("density_per_100w", 0)
            c3 = by_cond["C3-current"].get("density_per_100w", 0)
            delta = round(c3 - c1, 3)
            sign = "C3 LOWER (ward may be operating)" if delta < 0 else \
                   "C3 HIGHER (no suppression)" if delta > 0 else "EQUAL"
            print(f"  -> definite density delta (C3 - C1) = {delta}  [{sign}]")
            print("  NOTE: deterministic half only. Weight against the blind-agent l-prime pass "
                  "for the contraction/becoming-verb recall this scan lacks.")
    (RUNS / "lprime_scan.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"\nwrote {RUNS / 'lprime_scan.json'}")


if __name__ == "__main__":
    main()
