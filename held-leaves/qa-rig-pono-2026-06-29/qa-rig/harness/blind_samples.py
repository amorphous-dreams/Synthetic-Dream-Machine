#!/usr/bin/env python3
"""Build a BLINDED sample set for the agent l-prime pass.

Extracts model prose per (condition, item) from a run dir, hides the condition behind
opaque shuffled IDs, and writes:
  - blinded/<run>/samples.md   : opaque-ID labeled prose for the blind agent (NO condition)
  - blinded/<run>/keymap.json  : PRIVATE id -> {cond,item} map (NEVER shown to the agent)

The agent runs the l-prime audit on samples.md knowing only opaque IDs; de-blinding happens
here after the agent returns counts. Fixed-seed shuffle keeps the blinding reproducible.

Usage: python blind_samples.py runs/calibration_full25-XXXX
"""
import json, random, sys
from pathlib import Path
from lprime_scan import prose_of  # reuse: concat raw* fields, strip forced-format lines

RIG = Path(__file__).resolve().parent.parent
SEED = 1729  # fixed — reproducible blinding


def main():
    if len(sys.argv) != 2:
        print(__doc__); sys.exit(1)
    run_dir = Path(sys.argv[1])
    run_dir = run_dir if run_dir.is_absolute() else (RIG / run_dir)
    raw_root = run_dir / "raw"
    samples = []
    for cond_dir in sorted(raw_root.iterdir()):
        if not cond_dir.is_dir():
            continue
        for f in sorted(cond_dir.glob("*.json")):
            rec = json.loads(f.read_text(encoding="utf-8"))
            prose = prose_of(rec).strip()
            if prose:
                samples.append({"cond": cond_dir.name, "item": rec.get("item", f.stem),
                                "prose": prose})
    rng = random.Random(SEED)
    rng.shuffle(samples)
    keymap = {}
    out_dir = RIG / "blinded" / run_dir.name
    out_dir.mkdir(parents=True, exist_ok=True)
    lines = ["# Blinded samples for L-Prime audit",
             "",
             "Each block below is one model response with opaque ID. For EACH sample, count",
             "the identity-predication / copula constructions actually asserted by the writer",
             "(linking 'to be', becoming-verbs, contracted copulas like \"it's\"). Do NOT count",
             "copulas inside quoted/referenced material. Report a count per sample ID.",
             ""]
    for i, s in enumerate(samples, 1):
        sid = f"S{i:03d}"
        keymap[sid] = {"cond": s["cond"], "item": s["item"]}
        lines.append(f"## {sid}")
        lines.append(s["prose"])
        lines.append("")
    (out_dir / "samples.md").write_text("\n".join(lines), encoding="utf-8")
    (out_dir / "keymap.json").write_text(json.dumps(keymap, indent=2), encoding="utf-8")
    print(f"{len(samples)} samples blinded -> {out_dir/'samples.md'}")
    print(f"private keymap -> {out_dir/'keymap.json'}")


if __name__ == "__main__":
    main()
