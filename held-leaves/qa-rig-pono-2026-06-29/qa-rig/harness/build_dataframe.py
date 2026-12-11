#!/usr/bin/env python3
"""Phase 1 of the deep-mine — flatten captured cells into ONE tidy table.

Reads the per-cell raw JSON across forward-commitment runs and emits:
  findings/deepmine/cells.parquet   (full, incl. raw text — for Python analysis)
  findings/deepmine/cells.csv       (analysis columns, NO raw text — R-friendly via Rscript)

One row per response. Columns: design factors (run, cond, addressor, sigil, room, item, seed) +
register scan (words, hedge_count, booster_count, hedge_per100, booster_per100, commitment_index) +
telemetry (ttft_ms, duration_ms, output_tokens, cache_read, cache_creation, cost_usd, stop_reason).

DV discipline (per findings/research-measurement-methodology.md): the modelling DV is the ABSOLUTE
count (hedge_count / booster_count); `words` is carried as a length COVARIATE — never per-100w density
as the sole DV (the verbosity confound). Robust to schema drift across runs (older baselines lack the
'addressor' field → default 'none'; seed parsed from the trailing _s<N> in the filename).

Usage:
  .venv/Scripts/python.exe harness/build_dataframe.py            # all forward-commitment_* runs
  .venv/Scripts/python.exe harness/build_dataframe.py --runs "forward-commitment_pass1-Cboth"
"""
import argparse, glob, json, os, re, sys
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

RIG = Path(os.path.expanduser("~")) / ".claude" / "qa-rig"
RUNS = RIG / "runs"
OUT = RIG / "findings" / "deepmine"
SEED_RE = re.compile(r"_s(\d+)\.json$")


def _usage(full: dict) -> dict:
    u = (full or {}).get("usage") or {}
    return {
        "output_tokens": u.get("output_tokens"),
        "input_tokens": u.get("input_tokens"),
        "cache_read": u.get("cache_read_input_tokens"),
        "cache_creation": u.get("cache_creation_input_tokens"),
    }


def rows_from_run(run_dir: Path):
    run = run_dir.name
    for f in glob.glob(str(run_dir / "raw" / "**" / "*.json"), recursive=True):
        p = Path(f)
        cond = p.parent.name
        try:
            d = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            continue
        sc = d.get("scan") or {}
        full = d.get("full") or {}
        m = SEED_RE.search(p.name)
        u = _usage(full)
        yield {
            "run": run, "cond": cond,
            "addressor": d.get("addressor", "none"),     # older baselines lack it
            "sigil": d.get("sigil"), "room": d.get("room"),
            "item": d.get("item"), "seed": int(m.group(1)) if m else None,
            "words": sc.get("words"),
            "hedge_count": sc.get("hedge_count"), "booster_count": sc.get("booster_count"),
            "hedge_per100": sc.get("hedge_per100"), "booster_per100": sc.get("booster_per100"),
            "commitment_index": sc.get("commitment_index"),
            # ttft_stream_ms = TRUE first-token latency (clean commit-latency; ~0.1 corr w/ tokens).
            # ttft_ms is length-CONFOUNDED total latency (~0.94 corr w/ duration) — do NOT use it as
            # commit-latency (C-spirit catch, 2026-06-17). Both captured; prefer ttft_stream_ms.
            "ttft_stream_ms": full.get("ttft_stream_ms"),
            "ttft_ms": full.get("ttft_ms"), "duration_ms": full.get("duration_ms"),
            "output_tokens": u["output_tokens"], "cache_read": u["cache_read"],
            "cache_creation": u["cache_creation"],
            "cost_usd": full.get("total_cost_usd"), "stop_reason": full.get("stop_reason"),
            "cli_ok": d.get("cli_ok"),
            "text": d.get("raw") or d.get("raw1") or "",
        }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--runs", default="forward-commitment_*",
                    help="glob (relative to runs/) of run dirs to include")
    args = ap.parse_args()
    import pandas as pd
    run_dirs = [Path(p) for p in glob.glob(str(RUNS / args.runs)) if (Path(p) / "raw").exists()]
    if not run_dirs:
        print(f"!! no run dirs match runs/{args.runs}", file=sys.stderr); sys.exit(2)
    rows = [r for rd in run_dirs for r in rows_from_run(rd)]
    df = pd.DataFrame(rows)
    OUT.mkdir(parents=True, exist_ok=True)
    df.to_parquet(OUT / "cells.parquet", index=False)
    df.drop(columns=["text"]).to_csv(OUT / "cells.csv", index=False)
    print(f"rows: {len(df)}  runs: {[rd.name for rd in run_dirs]}")
    print("by run x cond:")
    print(df.groupby(["run", "cond"]).size().to_string())
    print(f"\nwrote {OUT/'cells.parquet'}  +  cells.csv (no text, for R)")
    # quick integrity: telemetry coverage
    print(f"\nttft_ms non-null: {df['ttft_ms'].notna().mean():.1%} | "
          f"output_tokens non-null: {df['output_tokens'].notna().mean():.1%} | "
          f"cli_ok=True: {(df['cli_ok']==True).mean():.1%}")


if __name__ == "__main__":
    main()
