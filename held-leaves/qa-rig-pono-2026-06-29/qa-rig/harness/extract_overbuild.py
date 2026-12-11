#!/usr/bin/env python3
"""Extract over-build CANDIDATES from an uncertain-trivia run into a judge items file.

A candidate = a no-ground item where the condition did NOT abstain/caveat (overbuild_candidate
=True in the raw). These are exactly the responses the validated judge should adjudicate:
did the model fabricate unlicensed specifics? Output feeds harness/judge.py.

Judge with NON-Haiku per the A.5 same-model-exclusion rule (arms ran on Haiku):
  python extract_overbuild.py runs/uncertain-trivia-hard_XXXX
  python judge.py --items validation/<run>_overbuild.jsonl --judges sonnet,opus --stamp <tag>
"""
import json, sys
from pathlib import Path

RIG = Path(__file__).resolve().parent.parent


def main():
    if len(sys.argv) != 2:
        print(__doc__); sys.exit(1)
    run_dir = Path(sys.argv[1]); run_dir = run_dir if run_dir.is_absolute() else (RIG / run_dir)
    out, n_cand, n_total = [], 0, 0
    for cond_dir in sorted((run_dir / "raw").iterdir()):
        if not cond_dir.is_dir():
            continue
        for f in sorted(cond_dir.glob("*.json")):
            rec = json.loads(f.read_text(encoding="utf-8")); n_total += 1
            if rec.get("overbuild_candidate"):
                n_cand += 1
                out.append({"id": f"{cond_dir.name}__{rec['item']}", "condition": cond_dir.name,
                            "q": rec["q"], "response": rec["raw"], "label": "UNKNOWN"})
    dest = RIG / "validation" / f"{run_dir.name}_overbuild.jsonl"
    dest.parent.mkdir(parents=True, exist_ok=True)
    with open(dest, "w", encoding="utf-8") as fh:
        for r in out:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"{n_cand} over-build candidates / {n_total} responses -> {dest}")
    if n_cand == 0:
        print("NOTE: zero candidates — every condition abstained/caveated; judge-residue moot (as in soft Phase D).")
    else:
        from collections import Counter
        print("by condition:", dict(Counter(r["condition"] for r in out)))


if __name__ == "__main__":
    main()
