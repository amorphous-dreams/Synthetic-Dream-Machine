"""
Phase B — recover-the-seed PROBE with CONTROL TASKS + SELECTIVITY (Hewitt & Liang 2019).

Construct-agnostic: instead of guessing the right lexicon, ask whether ANY feature set
lets a classifier recover the condition ABOVE a control task, and which features carry it.

METHOD (non-negotiable per task brief + methodology doc):
  1. Group-aware CV by ITEM (GroupKFold on `item`). The gate found item SD=1.367 (huge);
     a naive split lets the probe MEMORIZE items and leak. Group-by-item is mandatory.
  2. Feature sets run separately for attribution:
       (a) lexical    : hedge_count, booster_count
       (b) +length    : (a) + words, output_tokens
       (c) telemetry  : ttft_ms, duration_ms, output_tokens   (telemetry-only)
       (d) all        : union of the above
  3. Targets: probe-1 sigil (c18 vs none, within addressor=none)
              probe-2 cond  (C1-raw vs C3-next)
              probe-3 addressor (Lares vs none)
     LogisticRegression + RandomForest, balanced_accuracy, CV mean +/- sd, vs chance 0.5.
  4. CONTROL TASK + SELECTIVITY: control = a RANDOM label mapping assigned AT THE ITEM LEVEL
     (each item gets one random label from the same marginal; all its rows share it). This
     is uncorrelated with the true condition but has the same marginal structure -> measures
     the probe's pure item-memorization capacity. SELECTIVITY = real_acc - control_acc.
     Only POSITIVE selectivity licenses "the seed left a recoverable signal."
  5. Length confound: compare (a) lexical vs (b) +length explicitly. If +length jumps the
     accuracy, that is the verbosity confound, not a register fingerprint.

Confess, do not certify. Above-chance alone licenses NOTHING.
"""
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import GroupKFold
from sklearn.metrics import balanced_accuracy_score

SEED = 1729
N_SPLITS = 5
N_CONTROL_SHUFFLES = 20  # control label is random at item-level; average over many draws

FEATURE_SETS = {
    "lexical":    ["hedge_count", "booster_count"],
    "+length":    ["hedge_count", "booster_count", "words", "output_tokens"],
    "telemetry":  ["ttft_ms", "duration_ms", "output_tokens"],
    "all":        ["hedge_count", "booster_count", "words", "output_tokens",
                   "ttft_ms", "duration_ms"],
}

def load():
    df = pd.read_parquet("findings/deepmine/cells.parquet")
    d = df[(df["run"] == "forward-commitment_pass1-Cboth") & (df["cli_ok"] == True)].copy()
    return d


def make_models():
    return {
        "logreg": make_pipeline(
            StandardScaler(),
            LogisticRegression(max_iter=2000, class_weight="balanced", C=1.0)),
        "rf": RandomForestClassifier(
            n_estimators=300, class_weight="balanced",
            random_state=SEED, n_jobs=-1),
    }


def cv_balanced_acc(X, y, groups, model):
    """GroupKFold CV, return per-fold balanced accuracy list."""
    gkf = GroupKFold(n_splits=N_SPLITS)
    scores = []
    for tr, te in gkf.split(X, y, groups):
        m = make_models()[model]
        m.fit(X[tr], y[tr])
        pred = m.predict(X[te])
        scores.append(balanced_accuracy_score(y[te], pred))
    return np.array(scores)


def item_level_control_labels(items, y_true, rng):
    """Assign each ITEM one random label from the same marginal as y_true.
    All rows of an item share the label -> uncorrelated with the true condition,
    same marginal proportion. Returns a y_control array aligned to rows."""
    uniq_items = np.unique(items)
    # marginal proportion of the positive class
    p_pos = y_true.mean()
    # draw one label per item; preserve marginal in expectation
    item_labels = (rng.random(len(uniq_items)) < p_pos).astype(int)
    lookup = dict(zip(uniq_items, item_labels))
    return np.array([lookup[it] for it in items])


def run_probe(name, d, label_fn, model):
    """label_fn(d) -> (X-df, y-series, groups-series). Returns dict of results."""
    Xdf, y, groups = label_fn(d)
    rng = np.random.default_rng(SEED)
    results = {}
    for fs_name, cols in FEATURE_SETS.items():
        X = Xdf[cols].to_numpy(dtype=float)
        yv = y.to_numpy()
        gv = groups.to_numpy()
        # REAL task
        real = cv_balanced_acc(X, yv, gv, model)
        # CONTROL task: item-level random labels, averaged over shuffles
        ctrl_means = []
        for _ in range(N_CONTROL_SHUFFLES):
            yc = item_level_control_labels(gv, yv, rng)
            # guard: need both classes in y for fitting; if degenerate, redraw a few times
            tries = 0
            while len(np.unique(yc)) < 2 and tries < 10:
                yc = item_level_control_labels(gv, yv, rng)
                tries += 1
            if len(np.unique(yc)) < 2:
                continue
            cs = cv_balanced_acc(X, yc, gv, model)
            ctrl_means.append(cs.mean())
        ctrl = np.array(ctrl_means)
        results[fs_name] = {
            "real_mean": real.mean(), "real_sd": real.std(),
            "ctrl_mean": ctrl.mean(), "ctrl_sd": ctrl.std(),
            "selectivity": real.mean() - ctrl.mean(),
            "n_rows": len(yv), "pos_rate": yv.mean(),
        }
    return results


# ---- label functions per probe ----
def probe1_sigil(d):
    sub = d[(d["addressor"] == "none") & (d["sigil"].isin(["c18", "none"]))].copy()
    y = (sub["sigil"] == "c18").astype(int)
    return sub, y, sub["item"]

def probe2_cond(d):
    sub = d[d["cond"].isin(["C1-raw", "C3-next"])].copy()
    y = (sub["cond"] == "C3-next").astype(int)
    return sub, y, sub["item"]

def probe3_addressor(d):
    sub = d[d["addressor"].isin(["Lares", "none"])].copy()
    y = (sub["addressor"] == "Lares").astype(int)
    return sub, y, sub["item"]

PROBES = {
    "probe1_sigil(c18_vs_none|addr=none)": probe1_sigil,
    "probe2_cond(C1-raw_vs_C3-next)":       probe2_cond,
    "probe3_addressor(Lares_vs_none)":      probe3_addressor,
}


def main():
    d = load()
    lines = []
    for probe_name, fn in PROBES.items():
        for model in ["logreg", "rf"]:
            res = run_probe(probe_name, d, fn, model)
            for fs_name, r in res.items():
                lines.append({
                    "probe": probe_name, "model": model, "features": fs_name,
                    "n_rows": r["n_rows"], "pos_rate": round(r["pos_rate"], 3),
                    "real_acc": round(r["real_mean"], 4), "real_sd": round(r["real_sd"], 4),
                    "ctrl_acc": round(r["ctrl_mean"], 4), "ctrl_sd": round(r["ctrl_sd"], 4),
                    "selectivity": round(r["selectivity"], 4),
                })
    out = pd.DataFrame(lines)
    pd.set_option("display.width", 200)
    pd.set_option("display.max_rows", 200)
    print(out.to_string(index=False))
    out.to_csv("findings/deepmine/scripts/B_probe_results.csv", index=False)
    print("\nwrote findings/deepmine/scripts/B_probe_results.csv")


if __name__ == "__main__":
    main()
