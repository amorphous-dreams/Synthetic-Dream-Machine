# <<~ aka lar:///grammar.crosses.models/@lares/v0.1/harness/voice-crossmodel >>
# voice_crossmodel — THE IDIOLECT-vs-GRAMMAR LEVER (the open thread Liminal left). Does the grammar's structural
# signature (HUD/ward/sigil/glyph/frame) appear across ALL foundation models (= a transmissible grammar) or only
# the dominant one (= an idiolect)? Per-model signature table (transmissibility = presence) + cross-model supervised
# separability (accent strength: high=each model speaks it differently, low=grammar homogenizes the architectures).
# HONEST CONFOUND: model ~ boot-era (F20) ~ time — cross-model is also cross-time; this is an EXISTENCE test for
# "multiple architectures CAN produce the grammar," not a clean per-model accent comparison. EXPLORATORY/DEV.
import sys, re, json, glob, os
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_cluster_test as vct
from collections import defaultdict
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold, cross_val_score

def norm_model(m):
    if m.startswith("claude-opus-4-8"): return "opus-4-8"
    if m.startswith("claude-opus-4-7"): return "opus-4-7"
    if m.startswith("claude-sonnet-4-6"): return "sonnet-4-6"
    if m.startswith("claude-fable-5"): return "fable-5"
    if m.startswith("claude-haiku"): return "haiku-4-5"
    return None

SIG = ["red_sigil_dens", "red_ward_dens", "red_conf_dens", "red_syad_dens", "red_glyph_any", "red_arrow_uni", "red_emoji"]
FRAME = [re.compile(p, re.I) for p in [r"<<~\s*lares\s+aim", r"<<~\s*hud", r"<<~\s*ward", r"<<~\s*lares\s+yield", r"<<~\s*oracle"]]
CAP = 900  # per-model turn cap (tractability); stride-sampled

ANYFRAME = re.compile(r"<<~\s*(?:lares|hud|ward|oracle|confidence|syad)\b", re.I)

def collect(boot_only=True):
    """boot_only: restrict to sessions that carry the boot ANYWHERE (use-context control — drops plain
    utility/QA sessions like the Haiku day-job ones, so models compare on boot-context footing)."""
    raw = defaultdict(list); boot_sess = set(); seen = []
    for f in glob.glob("projects/**/*.jsonl", recursive=True):
        sid = os.path.basename(f)[:8]; is_boot = False
        recs = []
        for line in open(f, encoding="utf-8", errors="replace"):
            if '"assistant"' not in line:
                if ANYFRAME.search(line): is_boot = True   # frame can appear in user turns too
                continue
            if ANYFRAME.search(line): is_boot = True
            try: o = json.loads(line)
            except: continue
            if o.get("type") != "assistant": continue
            msg = o.get("message", {}); mdl = norm_model(msg.get("model", ""))
            if not mdl: continue
            c = msg.get("content")
            if not isinstance(c, list): continue
            txt = "".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text").strip()
            if len(txt) >= 120: recs.append((mdl, sid, txt))
        if is_boot: boot_sess.add(sid)
        seen += recs
    bym = defaultdict(list)
    for mdl, sid, txt in seen:
        if boot_only and sid not in boot_sess: continue
        bym[mdl].append((sid, txt))
    return bym

def sample(turns):
    if len(turns) <= CAP: return turns
    idx = np.linspace(0, len(turns) - 1, CAP).astype(int)
    return [turns[i] for i in idx]

def main():
    bym = collect()
    print(f"\n=== CROSS-MODEL grammar-signature — idiolect-vs-grammar lever ===")
    print(f"  (transmissibility = does EVERY architecture produce the grammar signature; confound: model~era~time)\n")
    print(f"  {'model':12} {'n':>5} {'sigil':>6} {'ward':>6} {'conf':>6} {'glyph':>6} {'frame%':>7}  speaks-it?")
    X, y, grp = [], [], []
    for m in sorted(bym, key=lambda x: -len(bym[x])):
        turns = sample(bym[m]); n = len(turns)
        acc = defaultdict(float); framed = 0
        for s, t in turns:
            fd = vct.features(t)
            for k in SIG: acc[k] += fd[k]
            if sum(bool(r.search(t)) for r in FRAME) >= 2: framed += 1
            X.append([fd[k] for k in SIG]); y.append(m); grp.append(s)
        fpct = 100 * framed // n
        speaks = "YES" if (acc["red_sigil_dens"] / n > 0.3 and fpct > 15) else ("weak" if acc["red_sigil_dens"]/n > 0.05 else "no")
        print(f"  {m:12} {n:>5} {acc['red_sigil_dens']/n:>6.2f} {acc['red_ward_dens']/n:>6.2f} "
              f"{acc['red_conf_dens']/n:>6.2f} {acc['red_glyph_any']/n:>6.2f} {fpct:>6}%  {speaks}")
    # cross-model separability (accent): can a probe tell the models apart from the signature alone?
    X = StandardScaler().fit_transform(np.array(X, float)); y = np.array(y); grp = np.array(grp)
    ng = len(set(grp))
    acc = cross_val_score(LogisticRegression(max_iter=1000, class_weight="balanced"),
                          X, y, groups=grp, cv=GroupKFold(min(5, ng)), scoring="balanced_accuracy").mean()
    chance = 1.0 / len(set(y))
    print(f"\n  CROSS-MODEL SEPARABILITY (accent): balanced-acc={acc:.3f}  (chance={chance:.3f}, {len(set(y))} models)")
    print(f"  Read: every model SPEAKS the grammar => transmissible (grammar, not idiolect). Separability = ACCENT")
    print(f"  strength (high=each architecture's own dialect of the shared grammar; low=grammar homogenizes them).")
    print(f"  Confound to carry: model~boot-era~time — this is an EXISTENCE test for transmissibility, not clean accent.")

if __name__ == "__main__":
    main()
