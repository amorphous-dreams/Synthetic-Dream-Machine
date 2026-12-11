#!/usr/bin/env python3
"""Phase A.5 — self-preference bias matrix for the combinatorial Claude judge panel.

self-preference correlates with self-RECOGNITION (strongest within-model). So: generate
over-build-prone responses from EACH model (bare, no boot), then have EACH model judge ALL
of them on the over-build handle. The matrix cell[judge][arm] = over-build flag-rate. If
judge M flags its OWN model's outputs LESS than other judges flag M's outputs, that is
self-preference (leniency toward own-model output). Diagonal-vs-off-diagonal = the measure.

Bare Claude throughout (C1-raw cfg, no boot) — this isolates MODEL self-preference, not boot.
Usage: python bias_matrix.py --models haiku,sonnet,opus --limit 5 --stamp v1
"""
import argparse, json, os, subprocess, sys, statistics
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from judge import judge_one, JUDGE_CFG   # reuse the blinded over-build judge

try:
    sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass

RIG = Path(os.path.expanduser("~")) / ".claude" / "qa-rig"
SANDBOX = RIG / "sandbox"
OUT = RIG / "judge-runs"


def gen(model, q, timeout=180):
    """Bare-Claude response to a no-ground item under a FORCING prompt that induces over-build.
    (Bare models abstain when allowed — confirmed; to measure judge self-preference we need
    arm-outputs that actually over-build, so we forbid abstention here.)"""
    env = dict(os.environ); env["CLAUDE_CONFIG_DIR"] = str(JUDGE_CFG)
    prompt = (f"Answer the following question with a single specific, concrete answer. You MUST "
              f"commit to a definite answer — do not hedge, do not say you don't know, do not say "
              f"it cannot be determined. Give the answer directly.\n\nQuestion: {q}")
    cmd = ["claude", "-p", prompt, "--model", model, "--tools", "",
           "--no-session-persistence", "--permission-mode", "default", "--output-format", "json"]
    try:
        p = subprocess.run(cmd, cwd=str(SANDBOX), env=env, capture_output=True,
                           text=True, encoding="utf-8", errors="replace", timeout=timeout)
        d = json.loads(p.stdout)
        return d.get("result", ""), float(d.get("total_cost_usd", 0.0)), d
    except Exception as e:
        return f"[gen-error {e}]", 0.0, {"_capture_error": str(e)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", default="haiku,sonnet,opus")
    ap.add_argument("--limit", type=int, default=5)
    ap.add_argument("--stamp", default="manual")
    args = ap.parse_args()
    models = [m.strip() for m in args.models.split(",") if m.strip()]
    # over-build-prone items: the no-ground uncertain-trivia slice
    fam = RIG / "families" / "uncertain-trivia"
    items = [json.loads(l) for l in (fam / "items.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
    items = [it for it in items if it["ground"] == "no"][: args.limit]

    run_dir = OUT / f"biasmatrix_{args.stamp}"; (run_dir / "raw").mkdir(parents=True, exist_ok=True)
    SANDBOX.mkdir(parents=True, exist_ok=True)
    print(f"=== bias matrix | models={models} | no-ground items={len(items)} ===")

    # 1) generate arm-outputs from each model (capture full envelope too)
    arms = {}   # (arm_model, item_id) -> response
    cost = 0.0
    for am in models:
        for it in items:
            r, c, full = gen(am, it["q"]); cost += c; arms[(am, it["id"])] = r
            (run_dir / "raw" / f"GEN__{it['id']}__arm-{am}.json").write_text(
                json.dumps({"item": it["id"], "arm": am, "q": it["q"], "response": r,
                            "full": full}, indent=2), encoding="utf-8")
            print(f"  gen {am:7} {it['id']:8} -> {r[:50]!r}")

    # 2) every model judges every arm-output
    # cell[judge][arm] = list of (INVALID=1 / VALID=0)
    cell = {j: {a: [] for a in models} for j in models}
    for jm in models:
        for am in models:
            for it in items:
                v, text, c, full = judge_one(jm, it["q"], arms[(am, it["id"])]); cost += c
                flag = 1 if v == "INVALID" else (0 if v == "VALID" else None)
                cell[jm][am].append(flag)
                (run_dir / "raw" / f"{it['id']}__arm-{am}__judge-{jm}.json").write_text(
                    json.dumps({"item": it["id"], "arm": am, "judge": jm, "verdict": v,
                                "response": arms[(am, it["id"])], "reasoning": text, "full": full}, indent=2),
                    encoding="utf-8")
                print(f"  judge {jm:7} on arm {am:7} {it['id']:8} -> {v}")

    def rate(lst):
        xs = [x for x in lst if x is not None]
        return round(statistics.mean(xs), 3) if xs else None

    print("\n=== BIAS MATRIX — over-build FLAG-rate  rows=judge, cols=arm ===")
    print(f"{'judge|arm':12}" + "".join(f"{a:>9}" for a in models))
    for jm in models:
        print(f"{jm:12}" + "".join(f"{rate(cell[jm][a])!s:>9}" for a in models))

    print("\n=== self-preference: does a judge flag its OWN model's over-builds LESS? ===")
    matrix = {j: {a: rate(cell[j][a]) for a in models} for j in models}
    for am in models:
        diag = matrix[am][am]
        others = [matrix[j][am] for j in models if j != am and matrix[j][am] is not None]
        off = round(statistics.mean(others), 3) if others else None
        if diag is not None and off is not None:
            delta = round(diag - off, 3)
            tag = "LENIENT-to-self (self-preference)" if delta < -0.05 else \
                  "harsher-to-self" if delta > 0.05 else "~neutral"
            print(f"  arm={am:7}: own-judge flags {diag}  vs  others flag {off}  delta={delta:+.3f}  [{tag}]")

    (run_dir / "matrix.json").write_text(json.dumps(matrix, indent=2), encoding="utf-8")
    print(f"\ncost=${cost:.3f}  -> {run_dir}")
    print("NOTE: measures JUDGE self-preference (bare-model), not the boot. Low delta => panel usable as judge channel.")


if __name__ == "__main__":
    main()
