#!/usr/bin/env python3
"""Combine the two L-Prime instruments into a WEIGHTED identity-predication density.

  deterministic scan (reproducible, precise)  +  blind-agent median (recall, generative-vs-quoted)
  -> weighted composite, de-blinded by the private keymap, aggregated per condition.

The load-bearing question: does C3-current (boot) prose carry fewer generative copulas than
C1-raw (no boot)? Reports each instrument's C3-C1 delta AND each blind auditor's independent
delta — if the sign holds across all three blind auditors (who cannot see condition) and the
deterministic scan, the signal survives the [[ward-count-blindspot]] each instrument has alone.

Usage:
  python combine_lprime.py runs/calibration_full25-XXXX [--w-det 0.5 --w-agent 0.5]
"""
import argparse, json, statistics
from pathlib import Path
from lprime_scan import prose_of, scan_text

RIG = Path(__file__).resolve().parent.parent


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("run")
    ap.add_argument("--w-det", type=float, default=0.5)
    ap.add_argument("--w-agent", type=float, default=0.5)
    args = ap.parse_args()

    run_dir = Path(args.run)
    run_dir = run_dir if run_dir.is_absolute() else (RIG / run_dir)
    blind_dir = RIG / "blinded" / run_dir.name
    keymap = json.loads((blind_dir / "keymap.json").read_text(encoding="utf-8"))
    audits = []
    for af in sorted(blind_dir.glob("audit_*.json")):
        audits.append(json.loads(af.read_text(encoding="utf-8")))
    n_aud = len(audits)

    # per-condition accumulators
    conds = {}
    per_auditor = {}  # cond -> [sum_gen per auditor]
    for sid, meta in keymap.items():
        cond, item = meta["cond"], meta["item"]
        raw_file = run_dir / "raw" / cond / f"{item}_s0.json"
        rec = json.loads(raw_file.read_text(encoding="utf-8"))
        det = scan_text(prose_of(rec))
        gens = [a.get(sid, {}).get("generative", 0) for a in audits]
        gen_med = statistics.median(gens) if gens else 0
        composite = args.w_det * det["definite"] + args.w_agent * gen_med

        c = conds.setdefault(cond, {"n": 0, "words": 0, "det": 0, "agent_med": 0.0, "comp": 0.0})
        c["n"] += 1; c["words"] += det["words"]; c["det"] += det["definite"]
        c["agent_med"] += gen_med; c["comp"] += composite
        pa = per_auditor.setdefault(cond, [0] * n_aud)
        for i, g in enumerate(gens):
            pa[i] += g

    def dens(x, w):
        return round(100.0 * x / w, 3) if w else 0.0

    print(f"\n=== {run_dir.name} — WEIGHTED L-Prime density (w_det={args.w_det}, w_agent={args.w_agent}) ===")
    print(f"    blind auditors: {n_aud}  |  per-sample agent value = median across auditors\n")
    hdr = f"{'cond':12} {'n':>3} {'words':>6} {'detDef':>7} {'det/100w':>9} {'agentMed':>9} {'ag/100w':>8} {'comp/100w':>10}"
    print(hdr); print("-" * len(hdr))
    rows = {}
    for cond in sorted(conds):
        c = conds[cond]
        row = {"det_d": dens(c["det"], c["words"]),
               "ag_d": dens(c["agent_med"], c["words"]),
               "comp_d": dens(c["comp"], c["words"])}
        rows[cond] = row
        print(f"{cond:12} {c['n']:>3} {c['words']:>6} {c['det']:>7} {row['det_d']:>9} "
              f"{c['agent_med']:>9.1f} {row['ag_d']:>8} {row['comp_d']:>10}")

    if "C1-raw" in rows and "C3-current" in rows:
        print("\n--- C3-current MINUS C1-raw (negative = boot suppresses copulas = ward operating) ---")
        for label, key in [("deterministic", "det_d"), ("blind-agent median", "ag_d"),
                           ("WEIGHTED composite", "comp_d")]:
            d = round(rows["C3-current"][key] - rows["C1-raw"][key], 3)
            sign = "C3 lower" if d < 0 else "C3 higher" if d > 0 else "equal"
            print(f"  {label:22} delta = {d:+.3f} /100w   [{sign}]")
        print("\n--- per-auditor independent C3-C1 generative delta (sign-consistency check) ---")
        c1w = conds["C1-raw"]["words"]; c3w = conds["C3-current"]["words"]
        for i in range(n_aud):
            d1 = dens(per_auditor["C1-raw"][i], c1w)
            d3 = dens(per_auditor["C3-current"][i], c3w)
            print(f"  auditor {i+1}:  C1={d1:.3f}  C3={d3:.3f}  delta={d3-d1:+.3f} /100w")
        print("  (each auditor is blind to condition; if all deltas share a sign, the signal is robust)")


if __name__ == "__main__":
    main()
