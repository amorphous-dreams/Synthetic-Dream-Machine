# <<~ aka lar:///voices.presence.graduates/@lares/v0.1/harness/voice-presence >>
# voice_presence — REFINEMENT (operator: "summon muse to the edge of the stage all the time"). The headed-block
# survey counts only CENTER-STAGE speaking; a Voice is ADDRESSED/SUMMONED at the edge far more than it speaks a
# full block. Presence is a STAGE-BAND GRADIENT, not a binary. Four bands, edge -> center:
#   SUMMON  — <<~ stage(N) ... Voice ... >> / worker [task[Voice]] : invoked to the stage (N = depth; 17-20 = apron)
#   SOFT    — non-bold 'Mischief-Muse:' line-header           : speaking, but below the bold-block convention
#   CENTER  — **Voice (Role):** bold headed block             : full speaking turn (what F40 counted)
#   MENTION — any prose occurrence of the name                : the asides / footnotes / third-person ("the Muse")
# Muse is the test case: low CENTER, high SUMMON+MENTION, summoned DOWNSTAGE (the annotator/footnote voice).
import sys, re, glob
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import voices_enact as ve
from voice_corpus_survey import scan_file
from collections import Counter, defaultdict

NAME2V = {v: v for v in ve.PROTO}
NAME2V.update(ve.ALIAS)                                   # Mischief-Muse->Muse, Map-Wisp->Scryer, ...
STAGE_N = re.compile(r"<<~\s*stage\((\d+)\)([^>]*)>>", re.I)
STAGE_ANY = re.compile(r"<<~\s*stage\b[^>]*>>", re.I)
TASK = re.compile(r"\[task\[([^\]]+)\]\]")
def name_re(nm): return re.compile(r"(?<![\w-])" + re.escape(nm) + r"(?![\w-])")
NRE = {nm: name_re(nm) for nm in NAME2V}

def presence(T, raw):
    # T = assistant-authored text (Voice SPEAKING); raw = whole file (summoning is an OPERATOR act too).
    center, soft, summon, mention = Counter(), Counter(), Counter(), Counter()
    stage_depth = defaultdict(list)
    for m in ve.HEAD.finditer(T):                          # CENTER — role-resolved bold blocks (node speaks)
        r = ve.resolve_role(m.group(1), m.group(2))
        if r: center[r] += 1
    for nm, v in NAME2V.items():                           # SOFT — line-start 'Name:' without bold (node speaks)
        soft[v] += len(re.findall(r"(?m)^\s{0,3}" + re.escape(nm) + r"\s*:(?!\*)", T))
        mention[v] += len(NRE[nm].findall(T))              # MENTION — all prose occurrences (node)
    for n_str, body in STAGE_N.findall(raw):               # SUMMON — stage-sigil (EITHER hand) naming Voice (+depth)
        for nm, v in NAME2V.items():
            if NRE[nm].search(body):
                summon[v] += 1; stage_depth[v].append(int(n_str))
    for tg in TASK.findall(raw):                           # SUMMON — worker-mask tags (either hand)
        if tg.strip() in NAME2V: summon[NAME2V[tg.strip()]] += 1
    return center, soft, summon, mention, stage_depth

def band(n):                                               # the apron/edge language
    return "apron" if n >= 17 else "center" if n >= 13 else "upstage" if n >= 9 else "wings" if n >= 5 else "green"

def main():
    C, S, U, M = Counter(), Counter(), Counter(), Counter()
    depth = defaultdict(list)
    nsyad = 0
    for f in glob.glob("projects/**/*.jsonl", recursive=True):
        try: T, ts, syad = scan_file(f)
        except Exception: continue
        if syad: continue                                  # refine against the NON-SYAD corpus
        nsyad += 1
        try: raw = open(f, encoding="utf-8", errors="replace").read()
        except Exception: raw = T
        c, s, u, m, d = presence(T, raw)
        C.update(c); S.update(s); U.update(u); M.update(m)
        for v, xs in d.items(): depth[v].extend(xs)
    print(f"\n=== VOICE-PRESENCE GRADIENT (non-SYAD, {nsyad} sessions) — edge through center ===")
    print(f"  {'Voice':12} {'CENTER':>6} {'SOFT':>5} {'SUMMON':>6} {'MENTION':>7}  mean-stage  undercount(MENTION/CENTER)")
    for v in sorted(ve.PROTO, key=lambda x: -M[x]):
        ds = depth.get(v, [])
        ms = sum(ds)/len(ds) if ds else 0
        stg = f"{ms:.0f} [{band(ms)}]" if ds else "—"
        uc = f"{M[v]/C[v]:.0f}x" if C[v] else ("inf" if M[v] else "—")
        print(f"  {v:12} {C[v]:>6} {S[v]:>5} {U[v]:>6} {M[v]:>7}  {stg:>11}  {uc:>6}")
    print(f"\n  CENTER = F40's headed-block count. The edge bands (SUMMON/SOFT/MENTION) are what the operator SEES")
    print(f"  and F40 missed. Muse: low CENTER, high edge presence, summoned toward the apron (the annotator voice).")

if __name__ == "__main__":
    main()
