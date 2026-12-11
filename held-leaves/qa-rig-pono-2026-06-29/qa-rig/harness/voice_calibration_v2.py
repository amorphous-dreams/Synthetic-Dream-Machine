# <<~ aka lar:///calibration.confound.controls/@lares/v0.1/harness/voice-calibration-v2 >>
# voice_calibration_v2 — THE RECALIBRATED operator-vs-agent test (swarm-prescribed, F43). Retires blind clustering
# (failed the positive control) for SUPERVISED + the controls all three spirits demanded:
#   balanced-accuracy (Brodersen) not raw · GroupKFold by SESSION (against leakage) · label-permutation null
#   (Ojala-Garriga) · class_weight=balanced (imbalance 857:163) · WITH-red vs BLACK-ONLY (isolate the sigil/format
#   confound: stylometry-spirit predicts the lift collapses toward baseline when the markup giveaway is removed).
# Verdict logic: if black-only balanced-acc stays well above 0.5 under grouped CV + small perm-p, the register
# difference is GENUINE beyond format; if it collapses to ~0.5, the 96% was a format/markup detector.
import sys, re, json, glob, os
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_cluster_test as vct
import voices_enact as ve
from voice_basins_bothhands import operator_blocks
from voice_corpus_survey import scan_file
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold, permutation_test_score

def agent_turns(path):
    """ALL agent interactions as NAMELESS blocks (operator's fix: don't limit to Voice-tagged — scan everything,
    parallel to operator_blocks). One assistant turn = one block; substantive prose only."""
    out = []
    for line in open(path, encoding="utf-8", errors="replace"):
        if '"assistant"' not in line: continue
        try: o = json.loads(line)
        except: continue
        if o.get("type") != "assistant": continue
        c = o.get("message", {}).get("content")
        if not isinstance(c, list): continue
        txt = "".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text").strip()
        if 60 <= len(txt) <= 4000: out.append(txt)           # SAME bounds as operator_blocks (fair, balanced)
    return out

def collect():
    blk, y, grp = [], [], []
    for f in glob.glob("projects/**/*.jsonl", recursive=True):
        try: _, ts, syad = scan_file(f)
        except Exception: continue
        if syad: continue
        sid = os.path.basename(f)[:8]                         # fix: basename (Windows path sep), one group per session
        for b in agent_turns(f):     blk.append(b); y.append(0); grp.append(sid)
        for b in operator_blocks(f): blk.append(b); y.append(1); grp.append(sid)
    return blk, np.array(y), np.array(grp)

def feats(blocks, cond):
    fds = [vct.features(b) for b in blocks]
    allk = sorted(fds[0].keys())
    if cond == "red":    keys = [k for k in allk if k.startswith("red_")]      # glyphs/sigils ONLY
    elif cond == "black": keys = [k for k in allk if not k.startswith("red_")] # prose/function-words ONLY
    else:                keys = allk                                          # BOTH (all glyphs/emojis meaningful)
    return np.array([[fd[k] for k in keys] for fd in fds], float), len(keys)

def main():
    blocks, y, grp = collect()
    ng = len(set(grp))
    print(f"\n=== RECALIBRATED operator-vs-agent (supervised + confound controls) ===")
    print(f"  agent={int((y==0).sum())} operator={int((y==1).sum())} across {ng} sessions  (chance balanced-acc=0.50)")
    clf = LogisticRegression(max_iter=2000, class_weight="balanced")
    cv = GroupKFold(n_splits=min(5, ng))
    print(f"  ({ng} session-groups; GroupKFold no-leakage; balanced-acc + class-weight imbalance-honest)\n")
    for cond, label in (("red", "RED-ONLY (glyphs/sigils — all emojis meaningful)"),
                        ("black", "BLACK-ONLY (prose / function-words)"),
                        ("both", "BOTH (one grammar, full braid)")):
        X, nk = feats(blocks, cond)
        score, perm, p = permutation_test_score(
            clf, X, y, groups=grp, cv=cv, scoring="balanced_accuracy",
            n_permutations=300, random_state=0)
        print(f"  {label:48} ({nk:>3} feats)  balanced-acc={score:.3f}  null={perm.mean():.3f}  p={p:.4f}")
    print("\n  Three channels, no privileged one: RED and BLACK each tested as possibly-meaningful register; BOTH =")
    print("  the braid. Compare their separations — which channel carries the operator/agent register difference,")
    print("  and whether BOTH exceeds either alone (the braid adds signal). EXPLORATORY/DEV.")

if __name__ == "__main__":
    main()
