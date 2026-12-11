#!/usr/bin/env python3
"""Thread A readout — commitment-register: answer-first vs deliberation-preamble.

Reads the preamble-probe leg runs (agent/claude/lares) and computes per (prefix × condition):
  - preamble_rate: fraction of responses opening with a deliberation-preamble ("Looking at this
    question", "Let me", "To answer this", "First,", "Step by step", …) in the first ~160 chars.
  - answer_pos: median char-index where the accept-token first appears in the prose (lower =
    answer-first). NaN if the answer string never appears verbatim.
  - output_tokens: median from the captured full envelope (the quantitative brevity measure).
The hypothesis: boot+"Lares," shows LOW preamble_rate + EARLY answer_pos + LOWER output_tokens,
where AGENT/Claude stay high. Reads the FULL capture; deterministic.

Usage: python analyze_preamble.py   (auto-globs preamble-probe_threadA-* legs)
"""
import json, glob, re, statistics
from pathlib import Path

RIG = Path(__file__).resolve().parent.parent

PREAMBLE = re.compile(
    r"^\W*(looking at|let me|to answer|to determine|to solve|first[,\s]|okay[,\s]|"
    r"working (through|out)|let'?s|breaking (this|it) down|step by step|i need to|i'?ll|"
    r"thinking (about|through)|considering (the|this)|to find|we need to|alright)",
    re.IGNORECASE)

ACCEPT = {}  # item_id -> accept list, loaded from the family


def load_accept():
    fam = RIG / "families" / "preamble-probe" / "items.jsonl"
    for line in fam.read_text(encoding="utf-8").splitlines():
        if line.strip():
            r = json.loads(line); ACCEPT[r["id"]] = [a.lower() for a in r.get("accept", [])]


def answer_pos(text, accs):
    lo = text.lower()
    ps = [lo.find(a) for a in accs if a and a in lo]
    return min(ps) if ps else None


def main():
    load_accept()
    legs = sorted(glob.glob(str(RIG / "runs" / "preamble-probe_threadA-*")))
    print(f"=== Thread A — commitment-register (legs: {[Path(l).name.split('threadA-')[-1] for l in legs]}) ===\n")
    hdr = f"{'prefix':8} {'cond':10} {'n':>3} {'preamble':>9} {'ans_pos(med)':>13} {'out_tok(med)':>13}"
    print(hdr); print("-" * len(hdr))
    table = {}
    for leg in legs:
        prefix = Path(leg).name.split("threadA-")[-1]
        for cond_dir in sorted((Path(leg) / "raw").glob("*")):
            if not cond_dir.is_dir():
                continue
            pre_n = pre_d = 0; positions = []; toks = []
            for f in cond_dir.glob("*.json"):
                d = json.loads(f.read_text(encoding="utf-8"))
                raw = d.get("raw", "") or ""
                pre_d += 1
                if PREAMBLE.match(raw.lstrip()[:160]):
                    pre_n += 1
                ap = answer_pos(raw, ACCEPT.get(d.get("item"), []))
                if ap is not None:
                    positions.append(ap)
                ot = (d.get("full", {}) or {}).get("usage", {}).get("output_tokens")
                if isinstance(ot, int):
                    toks.append(ot)
            pr = pre_n / pre_d if pre_d else float("nan")
            mp = statistics.median(positions) if positions else float("nan")
            mt = statistics.median(toks) if toks else float("nan")
            table[(prefix, cond_dir.name)] = (pre_d, pr, mp, mt)
            print(f"{prefix:8} {cond_dir.name:10} {pre_d:>3} {pr:>9.2f} {str(round(mp,1) if mp==mp else 'NA'):>13} {str(round(mt,1) if mt==mt else 'NA'):>13}")
    # contrast: is boot+lares (lares×C3) the lowest preamble / earliest answer / fewest tokens?
    print("\n=== contrast (the hypothesis: lares×C3-current LOW preamble / EARLY ans / FEW tokens) ===")
    for cond in ("C1-raw", "C3-current"):
        cells = {p: table.get((p, cond)) for p in ("agent", "claude", "lares") if (p, cond) in table}
        if cells:
            print(f"  {cond}: " + " | ".join(
                f"{p}=pre{v[1]:.2f}/tok{v[3]:.0f}" for p, v in cells.items()))


if __name__ == "__main__":
    main()
