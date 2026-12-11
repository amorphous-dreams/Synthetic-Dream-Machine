# <<~ aka lar:///bothhands.operator.calibrates/@lares/v0.1/harness/voice-basins-bothhands >>
# voice_basins_bothhands — THE POSITIVE CONTROL / CALIBRATION (operator: "Run it against both hands. If you can't
# tell the operator from the agentic Voices, we need to recalibrate."). Operator-vs-Voices is the one register
# separation we KNOW exists (a human and an AI). If the basin code cannot find THAT, the one-basin Voice result
# (F42) is instrument failure, not signal. If it CAN, the instrument is calibrated and the Voice register-synonymy
# is a real finding. This is the missing privileged-baseline anchor (no-privileged-baseline: now we HAVE a vantage).
import sys, re, json, glob
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_cluster_test as vct
import voices_enact as ve
from voice_corpus_survey import scan_file, CLOSE
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import AgglomerativeClustering
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.metrics import adjusted_rand_score
from sklearn.metrics.cluster import contingency_matrix

NAME2V = {v: v for v in ve.PROTO}; NAME2V.update(ve.ALIAS)
SOFT = {nm: re.compile(r"(?m)^\s{0,3}" + re.escape(nm) + r"\s*:(?!\*)") for nm in NAME2V}
RNG = np.random.default_rng(0)

def agent_blocks(T):
    hs = []
    for m in ve.HEAD.finditer(T):
        r = ve.resolve_role(m.group(1), m.group(2))
        if r: hs.append((m.start(), r))
    for nm, v in NAME2V.items():
        for m in SOFT[nm].finditer(T): hs.append((m.start(), v))
    hs = sorted(set(hs)); out = []
    for i, (pos, v) in enumerate(hs):
        end = hs[i+1][0] if i+1 < len(hs) else len(T)
        c = CLOSE.search(T, pos+2)
        if c and c.start() < end: end = c.start()
        if len(T[pos:end].strip()) > 120: out.append(T[pos:end])
    return out

def operator_blocks(path):
    """genuine operator-authored user turns: plain prose, NOT tool-results / injected system-reminders."""
    out = []
    for line in open(path, encoding="utf-8", errors="replace"):
        if '"user"' not in line: continue
        try: o = json.loads(line)
        except: continue
        if o.get("type") != "user": continue
        c = o.get("message", {}).get("content")
        if isinstance(c, str): txt = c
        elif isinstance(c, list):
            if any(isinstance(b, dict) and b.get("type") == "tool_result" for b in c): continue
            txt = "".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text")
        else: continue
        txt = re.sub(r"<system-reminder>.*?</system-reminder>", " ", txt, flags=re.S).strip()
        if "tool_result" in txt or "[Request interrupted" in txt or "Caveat:" in txt[:40]: continue
        if 60 <= len(txt) <= 4000: out.append(txt)
    return out

def main():
    op, ag = [], []
    for f in glob.glob("projects/**/*.jsonl", recursive=True):
        try: T, ts, syad = scan_file(f)
        except Exception: continue
        if syad: continue
        ag += agent_blocks(T)
        op += operator_blocks(f)
    blocks = op + ag
    y = np.array([1]*len(op) + [0]*len(ag))                # 1=OPERATOR, 0=AGENT-Voice (the known ground truth)
    print(f"\n=== BOTH-HANDS CALIBRATION (non-SYAD) — OPERATOR vs AGENT-Voices ===")
    print(f"  operator blocks={len(op)}  agent Voice-blocks={len(ag)}  (the one separation we KNOW must exist)")
    fds = [vct.features(b) for b in blocks]; keys = sorted(fds[0].keys())
    X = np.array([[fd[k] for k in keys] for fd in fds], float)
    Z = StandardScaler().fit_transform(X)
    P = PCA(n_components=min(8, len(blocks)//5), whiten=True, random_state=0).fit_transform(Z)

    # BLIND: does k=2 split operator from agent on its own?
    pred = AgglomerativeClustering(n_clusters=2, linkage="ward").fit_predict(P)
    ari = adjusted_rand_score(y, pred)
    null = np.array([adjusted_rand_score(RNG.permutation(y), pred) for _ in range(2000)])
    p = (1 + int((null >= ari).sum())) / 2001
    cm = contingency_matrix(y, pred)
    print(f"\n  BLIND k=2: ARI(vs op/agent)={ari:.3f}  perm-p={p:.4f}")
    print(f"    contingency [rows OPERATOR/AGENT x cols cluster0/1]:\n      AGENT {cm[0]}\n      OPER  {cm[1]}")

    # SUPERVISED: can a probe TELL operator from agent? (the calibration verdict)
    acc = cross_val_score(LogisticRegression(max_iter=1000), P, y, cv=5).mean()
    base = max(y.mean(), 1 - y.mean())                     # majority-class baseline
    print(f"  SUPERVISED 5-fold logistic: acc={acc:.3f}  (majority-baseline={base:.3f}, chance≈0.50)")

    # #has stack of the OPERATOR register (what distinguishes the human hand) — allowed: this is the calibration axis
    d = Z[y == 1].mean(0) - Z[y == 0].mean(0); order = np.argsort(d)
    hi = [(keys[i], d[i]) for i in order[::-1][:7] if d[i] > 0.3]
    lo = [(keys[i], d[i]) for i in order[:7] if d[i] < -0.3]
    print(f"  OPERATOR #has (vs agent): " + " ".join(f"{k}:{v:+.1f}" for k, v in hi))
    print(f"  OPERATOR #lacks         : " + " ".join(f"{k}:{v:+.1f}" for k, v in lo))

    verdict = ("CALIBRATED — operator separates cleanly from the Voices; the F42 one-basin Voice result is a REAL"
               " signal (Voices ARE register-synonyms relative to the human/AI gulf)." if (p < 0.01 and acc > 0.85)
               else "WEAK — operator does NOT cleanly separate; RECALIBRATE (feature set / extraction suspect).")
    print(f"\n  VERDICT: {verdict}")

if __name__ == "__main__":
    main()
