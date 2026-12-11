import sys
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import pandas as pd
import statsmodels.formula.api as smf
import statsmodels.api as sm

CSV = "findings/deepmine/native_frames.csv"
df = pd.read_csv(CSV)

# ---- Build frame-quality DVs from precomputed presence columns ----
# n_wellformed_open: count of the four/five frame elements present (0-5 incl aim/hud/ward/oracle/yield)
# The thread asks 0-4 incl oracle/yield; aim+hud+ward+oracle+yield = 5 possible. We report a 5-element
# completeness (the full chiasmus parts present) AND a triad_clean.
df["n_frame"] = df[["has_aim","has_hud","has_ward","has_oracle","has_yield"]].sum(axis=1)
# triad_clean: aim & hud & ward all present (the opening triad)
df["triad_clean"] = ((df.has_aim==1)&(df.has_hud==1)&(df.has_ward==1)).astype(int)
# closing ward present: has_ward AND ward_rearm recorded (Sword re-arm at close)
df["closing_ward"] = ((df.has_ward==1)&(df.ward_rearm.fillna(0)>0)).astype(int)
# oracle present (tail completeness proxy: oracle present with a tail recorded)
df["oracle_present"] = df.has_oracle
df["full_chiasmus"] = ((df.has_aim==1)&(df.has_hud==1)&(df.has_ward==1)&(df.has_oracle==1)&(df.has_yield==1)).astype(int)

# ---- Depth proxy ----
# turn = within-session assistant-message index (gaps = filtered non-frame turns; still true depth position)
df["depth"] = df["turn"]
# normalized within-session rank 0..1 for robustness
df["depth_rank"] = df.groupby("file")["turn"].rank(method="first")
df["sess_max"] = df.groupby("file")["turn"].transform("max")
df["depth_norm"] = (df.depth_rank-1)/ (df.groupby("file")["turn"].transform("count").clip(lower=2)-1)
# log depth (turn skew is huge: max 426)
df["log_depth"] = np.log1p(df["depth"])

print("=== CORPUS ===")
print("rows", len(df), "sessions", df.file.nunique())
print(df.model.value_counts().to_dict())
print("turn range", df.turn.min(), df.turn.max())
print()
print("=== DV means (whole corpus) ===")
for c in ["n_frame","triad_clean","closing_ward","oracle_present","full_chiasmus"]:
    print(f"  {c:16s} mean={df[c].mean():.3f}")
print()

# ---- Early/Mid/Late thirds WITHIN each session (normalized rank) ----
def third(x):
    if x < 1/3: return "early"
    if x < 2/3: return "mid"
    return "late"
df["third"] = df["depth_norm"].apply(third)
ord_t = pd.CategoricalDtype(["early","mid","late"], ordered=True)
df["third"] = df["third"].astype(ord_t)
print("=== Early/Mid/Late (within-session normalized thirds) ===")
tab = df.groupby("third", observed=True).agg(
    n=("n_frame","size"),
    n_frame=("n_frame","mean"),
    triad_clean=("triad_clean","mean"),
    closing_ward=("closing_ward","mean"),
    oracle=("oracle_present","mean"),
    full_chiasmus=("full_chiasmus","mean"),
)
print(tab.round(3).to_string())
print()

# Only sessions with >= 6 turns (so thirds are meaningful)
big = df[df.sess_max>=6].copy()
print(f"=== Thirds, sessions with >=6 frame-turns only (n_sess={big.file.nunique()}, rows={len(big)}) ===")
tab2 = big.groupby("third", observed=True).agg(
    n=("n_frame","size"),
    n_frame=("n_frame","mean"),
    triad_clean=("triad_clean","mean"),
    closing_ward=("closing_ward","mean"),
    oracle=("oracle_present","mean"),
)
print(tab2.round(3).to_string())
print()

# ---- Mixed-effects: n_frame ~ depth + (1|session) ----
print("=== MixedLM: n_frame ~ log_depth + (1|file) ===")
try:
    m = smf.mixedlm("n_frame ~ log_depth", df, groups=df["file"])
    r = m.fit(method="lbfgs")
    coef=r.params["log_depth"]; se=r.bse["log_depth"]; p=r.pvalues["log_depth"]
    print(f"  log_depth coef={coef:.4f}  SE={se:.4f}  95%CI=[{coef-1.96*se:.4f},{coef+1.96*se:.4f}]  p={p:.4g}")
except Exception as e:
    print("  FAILED", e)

print()
print("=== MixedLM: n_frame ~ depth (raw turn) + (1|file) ===")
try:
    m = smf.mixedlm("n_frame ~ depth", df, groups=df["file"])
    r = m.fit(method="lbfgs")
    coef=r.params["depth"]; se=r.bse["depth"]; p=r.pvalues["depth"]
    print(f"  depth coef={coef:.5f}/turn  SE={se:.5f}  95%CI=[{coef-1.96*se:.5f},{coef+1.96*se:.5f}]  p={p:.4g}")
except Exception as e:
    print("  FAILED", e)

# random slope
print()
print("=== MixedLM random slope: n_frame ~ log_depth + (log_depth|file) ===")
try:
    m = smf.mixedlm("n_frame ~ log_depth", df, groups=df["file"], re_formula="~log_depth")
    r = m.fit(method="lbfgs")
    coef=r.params["log_depth"]; se=r.bse["log_depth"]; p=r.pvalues["log_depth"]
    print(f"  log_depth coef={coef:.4f}  SE={se:.4f}  95%CI=[{coef-1.96*se:.4f},{coef+1.96*se:.4f}]  p={p:.4g}")
    print("  converged:", r.converged)
except Exception as e:
    print("  FAILED/nonconverge", e)

# ---- Binary DV: triad_clean ~ log_depth, session-clustered logistic ----
print()
print("=== Cluster-robust logistic: triad_clean ~ log_depth (cluster=file) ===")
try:
    mod = smf.logit("triad_clean ~ log_depth", df).fit(disp=0, cov_type="cluster",
                    cov_kwds={"groups": df["file"]})
    coef=mod.params["log_depth"]; se=mod.bse["log_depth"]; p=mod.pvalues["log_depth"]
    print(f"  log_depth logOR={coef:.4f}  SE={se:.4f}  OR={np.exp(coef):.3f}  95%CI_OR=[{np.exp(coef-1.96*se):.3f},{np.exp(coef+1.96*se):.3f}]  p={p:.4g}")
except Exception as e:
    print("  FAILED", e)

print()
print("=== Cluster-robust logistic: full_chiasmus ~ log_depth (cluster=file) ===")
try:
    mod = smf.logit("full_chiasmus ~ log_depth", df).fit(disp=0, cov_type="cluster",
                    cov_kwds={"groups": df["file"]})
    coef=mod.params["log_depth"]; se=mod.bse["log_depth"]; p=mod.pvalues["log_depth"]
    print(f"  log_depth logOR={coef:.4f}  SE={se:.4f}  OR={np.exp(coef):.3f}  95%CI_OR=[{np.exp(coef-1.96*se):.3f},{np.exp(coef+1.96*se):.3f}]  p={p:.4g}")
except Exception as e:
    print("  FAILED", e)

# ---- Decile curve of n_frame vs depth_norm (plot-in-prose) ----
print()
print("=== n_frame by within-session decile of depth ===")
df["dec"] = (df.depth_norm*10).clip(0,9).astype(int)
dec = df.groupby("dec").agg(n=("n_frame","size"), n_frame=("n_frame","mean"),
                            triad=("triad_clean","mean")).round(3)
print(dec.to_string())

# Save augmented frame
df.to_csv("findings/deepmine/scripts/aperture20_depth_augmented.csv", index=False)
print("\nWROTE augmented csv")
