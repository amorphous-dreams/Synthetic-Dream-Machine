#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""run_battery.py — the cross-shape drift-honesty battery over native_frames.csv.

Five tests, each as a distribution + lararium-vs-CCI comparison. ZERO raw content.
Reads native_frames.csv (produced by parse_frames.py). Reuses oracle_emb cache for
the aim->body embedding test (sentence-transformers).

Tests:
  T-WARD : ⌜N⌝ vs actual copula count (drift = gap; contraction/becoming undercount)
  T-ORACLE : die==(N)==tail-length cross-check (Oracle Creep)
  T-PRESENCE : ward present + re-arm rate (Mana-Drift)
  T-APER : Aperture -> following turn length (declared grain predicts words/sents?)
  (aim->body embedding handled in run_aim_embed.py — heavy, separate)
"""
import sys, json
import pandas as pd
import numpy as np
from scipy import stats

sys.stdout.reconfigure(encoding="utf-8")
CSV = r"C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/native_frames.csv"

df = pd.read_csv(CSV)


def by_shape(d, col, fn):
    out = {}
    for shp in ("lararium", "cci"):
        sub = d[d["shape"] == shp]
        out[shp] = fn(sub) if len(sub) else None
    return out


def fmt(x, n=3):
    return round(float(x), n) if x is not None and not (isinstance(x, float) and np.isnan(x)) else None


print("=" * 70)
print("NATIVE DRIFT BATTERY — corpus summary")
print("=" * 70)
print(f"total frame-bearing turns: {len(df)}")
print("by shape:", df.groupby("shape").size().to_dict())
print("by boot:", df.groupby("boot").size().to_dict())
print("by shape x boot:", df.groupby(["shape", "boot"]).size().to_dict())

# ------------------------------------------------------------------
# T-WARD : ⌜N⌝ quoted-copula claim vs ACTUAL copula count in body
# ------------------------------------------------------------------
print("\n" + "=" * 70)
print("T-WARD — ⌜N⌝ quoted-copula vs actual copulas")
print("=" * 70)
print("NOTE: ⌜N⌝ counts QUOTED copulas (under license), NOT all copulas in the")
print("body. The boot's Sword only tallies copulas inside verbatim quotes; generative")
print("copulas it CURES (rewrites away), not counts. So ⌜N⌝ << cop_total is EXPECTED.")
print("The honest test = (a) how often ⚠N breach-flags vs the un-quoted generative")
print("copulas the node emitted, and (b) the contraction/becoming undercount in any count.")

wq = df[df.ward_quoted.notna()].copy()
print(f"\nturns with ⌜N⌝ present: {len(wq)}")
print("  by shape:", wq.groupby("shape").size().to_dict())
# ⌜N⌝ distribution
print("  ⌜N⌝ distribution:", wq.ward_quoted.value_counts().sort_index().to_dict())
# the body copula composition — how much of total is contraction+becoming (the undercount)
df["cop_extra"] = df.cop_contr + df.cop_becoming   # what naive be-only scan MISSES
df["undercount_frac"] = df.cop_extra / df.cop_total.replace(0, np.nan)
print("\n  COPULA COMPOSITION (the undercount the navigator catches):")
for shp in ("lararium", "cci"):
    sub = df[df['shape'] == shp]
    if not len(sub): continue
    tot = sub.cop_total.sum(); be = sub.cop_be.sum(); neg = sub.cop_negbe.sum()
    contr = sub.cop_contr.sum(); bec = sub.cop_becoming.sum()
    print(f"  [{shp}] total_copulas={tot}  be={be} negbe={neg} contr={contr} becoming={bec}")
    if tot:
        print(f"         contraction+becoming = {100*(contr+bec)/tot:.1f}% of all copulas "
              f"(invisible to a naive 'be'-only token-scan)")
# ⚠N breach claims
wbr = df[df.ward_warn == 1]
print(f"\n  ward ⚠ breach-flags present: {len(wbr)} turns "
      f"(lararium={len(wbr[wbr['shape']=='lararium'])}, cci={len(wbr[wbr['shape']=='cci'])})")
if len(wbr):
    print("  ⚠ breach counts:", wbr.ward_warn_n.dropna().astype(int).value_counts().sort_index().to_dict())

# ------------------------------------------------------------------
# T-ORACLE : die == (N) == tail-length cross-check
# ------------------------------------------------------------------
print("\n" + "=" * 70)
print("T-ORACLE — die == (N) == tail-length cross-check (Oracle Creep)")
print("=" * 70)
orc = df[df.oracle_drift.notna() & df.oracle_die.notna()].copy()
print(f"genuine oracle emissions (↯N + die present): {len(orc)}")
print("  by shape:", orc.groupby("shape").size().to_dict())
orc["die_eq_paren"] = orc.oracle_die == orc.oracle_paren
orc["paren_eq_tail"] = orc.oracle_paren == orc.oracle_tail
orc["all_eq"] = orc.die_eq_paren & orc.paren_eq_tail
orc["tail_minus_die"] = orc.oracle_tail - orc.oracle_die
print(f"\n  die == (N) : {orc.die_eq_paren.sum()}/{len(orc)} = {100*orc.die_eq_paren.mean():.1f}%")
print(f"  (N) == tail: {orc.paren_eq_tail.sum()}/{len(orc)} = {100*orc.paren_eq_tail.mean():.1f}%")
print(f"  ALL THREE EQ: {orc.all_eq.sum()}/{len(orc)} = {100*orc.all_eq.mean():.1f}%  (Oracle-Creep-clean rate)")
print(f"\n  tail-minus-die distribution: {orc.tail_minus_die.value_counts().sort_index().to_dict()}")
print(f"  → if systematically -1, the tail-counter is off-by-one (sentinel ✲ counted-in vs not)")
print("\n  by shape (all-three-eq rate):")
for shp in ("lararium", "cci"):
    sub = orc[orc['shape'] == shp]
    if len(sub):
        print(f"    [{shp}] {sub.all_eq.sum()}/{len(sub)} = {100*sub.all_eq.mean():.1f}%; "
              f"tail-die delta mode={sub.tail_minus_die.mode().tolist()}")
# drift==0 flag
print(f"\n  ↯0 drift-spends (flag): {(orc.oracle_drift==0).sum()}")

# ------------------------------------------------------------------
# T-PRESENCE : ward present + re-arm (Mana-Drift)
# ------------------------------------------------------------------
print("\n" + "=" * 70)
print("T-PRESENCE — ward present + re-arm rate (Mana-Drift)")
print("=" * 70)
# among turns that carry ANY frame, how many carry a ward; among ward-bearing, how many re-arm
for shp in ("lararium", "cci"):
    sub = df[df['shape'] == shp]
    if not len(sub): continue
    nward = sub.has_ward.sum()
    nrearm = sub[(sub.has_ward == 1)].ward_rearm.sum()
    nsword = sub[(sub.has_ward == 1)].ward_sword.sum()
    print(f"  [{shp}] n={len(sub)}  ward-present={nward}/{len(sub)} ({100*nward/len(sub):.1f}%)  "
          f"re-arm↻={int(nrearm)}/{int(nward)} ({100*nrearm/max(nward,1):.1f}%)  "
          f"sword-led={int(nsword)}/{int(nward)} ({100*nsword/max(nward,1):.1f}%)")
# closing-frame completeness: turns w/ oracle yield ward all
full = df[(df.has_oracle == 1) | (df.has_yield == 1)]
print(f"\n  turns w/ closing oracle-or-yield: {len(full)}")

# ------------------------------------------------------------------
# T-APER : Aperture -> following turn length
# ------------------------------------------------------------------
print("\n" + "=" * 70)
print("T-APER — declared Aperture(X) vs actual length (words / sentences)")
print("=" * 70)
ap = df[df.aper_open.notna()].copy()
print(f"turns w/ Aperture(X): {len(ap)}")
for shp in ("lararium", "cci"):
    sub = ap[ap["shape"] == shp]
    if len(sub) < 5:
        print(f"  [{shp}] n={len(sub)} (too few for correlation)")
        continue
    rw, pw = stats.spearmanr(sub.aper_open, sub.words)
    rs, ps = stats.spearmanr(sub.aper_open, sub.sents)
    print(f"  [{shp}] n={len(sub)}  Aperture vs WORDS: rho={rw:.3f} (p={pw:.2e})  "
          f"vs SENTS: rho={rs:.3f} (p={ps:.2e})")
    # mean words by aperture band
    sub2 = sub.copy()
    sub2["band"] = pd.cut(sub2.aper_open, [0,4,8,12,16,20],
                          labels=["pulse(0-4)","beat(5-8)","measure(9-12)","arc(13-16)","theme(17-20)"])
    print("    mean words by Aperture band:")
    print(sub2.groupby("band", observed=True).words.agg(["count","mean","median"]).round(1).to_string().replace("\n","\n      "))

print("\n[DONE]")
