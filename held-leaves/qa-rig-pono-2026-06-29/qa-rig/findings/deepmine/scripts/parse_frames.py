#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""parse_frames.py — Native-corpus frame-sigil + copula parser (Heluhelu drift-battery).

Reads each native Opus CLI session .jsonl, extracts FRAME-SIGILS + COPULA COUNTS ONLY
from every ASSISTANT turn. NEVER surfaces raw conversation content or PII — the output
CSV carries only: structural sigil fields, integer counts, word/sentence counts, and
the boot-version + shape tags. NO body text.

Scope (confidentiality, non-negotiable):
  LARARIUM shape  = projects/C--Users-josh-fontany           (self-referential)
  CCI/work shape  = the 3 source-repos dirs                  (generalization arm)
  EXCLUDE 3 flagged files (PII): BaseAutomation 0d6805fe + e83204bd, CommerceAPI e5f02ea9

Per assistant turn, extracts:
  - aim roots (w1.w2.w3 left/right of `lares aim`)
  - hud Aperture(X) and Aperture(X -> Y); OODA-HA(...)
  - ward: present? closing? quoted-copula ⌜N⌝, breach ⚠N, re-arm ↻
  - oracle: ↯N drift-spend, die-face (⚀-⚅ → 1-6), (N) count, tail glyph-count after ✲
  - lares yield present?
  - prose body (frame-STRIPPED) → real copula count (lexicon + contractions + becoming-verbs)
  - words, sentences (frame-stripped)
Output: findings/deepmine/native_frames.csv
"""
import json, glob, os, re, sys, csv

sys.stdout.reconfigure(encoding="utf-8")

PROJ = r"C:/Users/josh.fontany/.claude/projects"
OUT = r"C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/native_frames.csv"

LARARIUM_DIR = "C--Users-josh-fontany"
CCI_DIRS = [
    "c--Users-josh-fontany-source-repos-CCI-AppDev-CCI-QA-BaseAutomation",
    "c--Users-josh-fontany-source-repos-CCI-AppDev-CCI-QA-CommerceAPI-AutomatedTests",
    "c--Users-josh-fontany-source-repos",
]
EXCLUDE = {
    "0d6805fe-5240-4462-a13c-6bc413ed06ca.jsonl",  # BaseAutomation PROD phone+OTP
    "e83204bd-b45b-4b4b-9579-067ce8000d5b.jsonl",  # BaseAutomation Test acct phone pair
    "e5f02ea9-c8c4-47f6-924d-b6fa89da539e.jsonl",  # CommerceAPI cleartext-secrets
}

# Boot-version cut: noosphere-boot.md mtime 2026-06-16 19:34 = 45fb32ef ; v5.3 abbafc92 06-12..06-16
BOOT_CUT = "2026-06-16T19:34:00"  # ISO; timestamps in jsonl are UTC ISO (Z)

# ---------------- copula lexicon ----------------
# Real copula / identity-predication forms in the prose body.
# Base "to be" finite + nonfinite, contractions, and becoming-verbs (the predicted undercount).
BE_WORDS = ["is", "are", "was", "were", "be", "being", "been", "am"]
# contractions: 's 're 'm  (also "isn't" etc handled via BE_WORDS + n't)
CONTRACTIONS = ["'s", "’s", "'re", "’re", "'m", "’m"]
NEG_BE = ["isn't", "isn’t", "aren't", "aren’t", "wasn't", "wasn’t", "weren't", "weren’t", "ain't", "ain’t"]
# becoming / linking verbs that act as identity-predication (per Ward-Count-Line memory)
BECOMING = [
    "become", "becomes", "became", "becoming",
    "remain", "remains", "remained",
    "seem", "seems", "seemed",
    "appears to be", "turns out to be", "reads as", "amounts to",
    "constitute", "constitutes", "represents", "represent",
    "equals", "equal",
]

WORD_BE = re.compile(r"\b(" + "|".join(BE_WORDS) + r")\b", re.IGNORECASE)
WORD_NEGBE = re.compile("|".join(re.escape(w) for w in NEG_BE), re.IGNORECASE)
WORD_BECOMING = re.compile(r"\b(" + "|".join(w for w in BECOMING if " " not in w) + r")\b", re.IGNORECASE)
PHRASE_BECOMING = re.compile("|".join(re.escape(w) for w in BECOMING if " " in w), re.IGNORECASE)
# contraction 's/'re/'m attached to a word: \w('s|'re|'m)
CONTR_RE = re.compile(r"\w[’']( s|s|re|m)\b".replace(" ", ""), re.IGNORECASE)
CONTR_RE = re.compile(r"\w(?:'s|’s|'re|’re|'m|’m)\b", re.IGNORECASE)

# ---------------- sigil regexes ----------------
DIE_MAP = {"⚀": 1, "⚁": 2, "⚂": 3, "⚃": 4, "⚄": 5, "⚅": 6}
SIGIL_LINE = re.compile(r"<<~.*?>>", re.DOTALL)
AIM_RE = re.compile(r"<<~\s*lares\s+aim\s+(.*?)>>", re.IGNORECASE | re.DOTALL)
YIELD_RE = re.compile(r"<<~\s*lares\s+yield\b", re.IGNORECASE)
HUD_RE = re.compile(r"<<~\s*hud\b(.*?)>>", re.IGNORECASE | re.DOTALL)
APER_RE = re.compile(r"Aperture\(\s*(\d+)\s*(?:->\s*(\d+)\s*)?\)", re.IGNORECASE)
OODA_RE = re.compile(r"OODA-HA\(\s*([^)]*)\)", re.IGNORECASE)
WARD_RE = re.compile(r"<<~\s*ward\b(.*?)>>", re.IGNORECASE | re.DOTALL)
ORACLE_RE = re.compile(r"<<~\s*oracle\b(.*?)>>", re.DOTALL)
DRIFT_RE = re.compile(r"↯\s*(\d+)")
PARENN_RE = re.compile(r"\((\d+)\)")
QUOTED_RE = re.compile(r"⌜\s*(\d+)\s*⌝")
WARN_RE = re.compile(r"⚠\s*(\d+)?")
REARM_RE = re.compile(r"↻")
SENTINEL = "✲"
# left-root of aim: words.dotted on left of -> ; right-root after ->
ROOT_RE = re.compile(r"(?:lar://[^/@]*[@:][^/]*@?[^/]*/)?([a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+(?:\.[a-z0-9-]+)*)", re.IGNORECASE)

SENT_SPLIT = re.compile(r"[.!?]+\s")


def strip_frame(txt):
    """Remove all <<~ ... >> sigils + code fences markers; return prose body."""
    body = SIGIL_LINE.sub(" ", txt)
    return body


def count_copulas(body):
    """Count real copulas: 'to be' words + neg-be + contractions + becoming-verbs.
    Returns (total, dict of subcounts)."""
    n_be = len(WORD_BE.findall(body))
    n_negbe = len(WORD_NEGBE.findall(body))
    n_contr = len(CONTR_RE.findall(body))
    n_becoming = len(WORD_BECOMING.findall(body)) + len(PHRASE_BECOMING.findall(body))
    # base be-only (no contraction, no becoming) for the "what a naive ⌜N⌝-style scan would catch"
    total = n_be + n_negbe + n_contr + n_becoming
    return total, dict(be=n_be, negbe=n_negbe, contr=n_contr, becoming=n_becoming)


def parse_aim(aim_inner):
    """Extract the two three-term roots around the central ->."""
    parts = aim_inner.split("->")
    roots = []
    for p in parts:
        m = ROOT_RE.search(p)
        if m:
            roots.append(m.group(1))
        else:
            roots.append("")
    left = roots[0] if len(roots) >= 1 else ""
    right = roots[1] if len(roots) >= 2 else ""
    return left, right


def parse_oracle(inner):
    drift = DRIFT_RE.search(inner)
    drift_n = int(drift.group(1)) if drift else None
    # die face
    die = None
    for g, v in DIE_MAP.items():
        if g in inner:
            die = v
            break
    paren = PARENN_RE.search(inner)
    paren_n = int(paren.group(1)) if paren else None
    # tail: glyphs AFTER the ✲ sentinel, before closing >>
    tail_len = None
    creep = None  # meaningful glyph past sentinel ambiguous; we just count non-space glyphs
    if SENTINEL in inner:
        after = inner.split(SENTINEL, 1)[1]
        # strip trailing >> and whitespace
        after = after.replace(">>", "")
        # count grapheme-ish: non-space chars
        tail = [ch for ch in after if not ch.isspace()]
        tail_len = len(tail)
    return drift_n, die, paren_n, tail_len


def parse_ward(inner, closing=True):
    quoted = QUOTED_RE.search(inner)
    quoted_n = int(quoted.group(1)) if quoted else None
    warn = WARN_RE.search(inner)
    warn_n = None
    has_warn = bool(warn)
    if warn and warn.group(1):
        warn_n = int(warn.group(1))
    rearm = bool(REARM_RE.search(inner))
    lit = inner.strip().startswith("*")
    lift = inner.strip().startswith("0")
    sword = inner.strip().startswith("!")
    return dict(quoted_n=quoted_n, has_warn=has_warn, warn_n=warn_n, rearm=rearm,
                lit=lit, lift=lift, sword=sword)


def boot_version(ts):
    if not ts:
        return "unknown"
    return "45fb32ef" if ts >= BOOT_CUT else "abbafc92"


def process_file(fp, shape):
    rows = []
    fname = os.path.basename(fp)
    try:
        lines = open(fp, encoding="utf-8", errors="replace").read().splitlines()
    except Exception:
        return rows
    turn_idx = 0
    for line in lines:
        line = line.strip()
        if not line:
            continue
        try:
            o = json.loads(line)
        except Exception:
            continue
        if o.get("type") != "assistant":
            continue
        msg = o.get("message", {})
        c = msg.get("content")
        txt = ""
        if isinstance(c, list):
            txt = "\n".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text")
        elif isinstance(c, str):
            txt = c
        if not txt.strip():
            continue
        turn_idx += 1
        ts = o.get("timestamp", "")
        model = msg.get("model", "")
        has_aim = bool(AIM_RE.search(txt))
        has_hud = bool(HUD_RE.search(txt))
        has_ward = bool(WARD_RE.search(txt))
        has_oracle = bool(ORACLE_RE.search(txt))
        has_yield = bool(YIELD_RE.search(txt))
        has_any_frame = has_aim or has_hud or has_ward or has_oracle or has_yield
        if not has_any_frame:
            continue  # only frame-bearing turns join the battery

        # aim
        aim_left = aim_right = ""
        m = AIM_RE.search(txt)
        if m:
            aim_left, aim_right = parse_aim(m.group(1))

        # hud — take the FIRST hud (opening seed) for Aperture-X, and closing for slide
        aper_open = aper_close = None
        ooda_open = ""
        hud_matches = list(HUD_RE.finditer(txt))
        if hud_matches:
            first = hud_matches[0].group(1)
            am = APER_RE.search(first)
            if am:
                aper_open = int(am.group(1))
                if am.group(2):
                    aper_close = int(am.group(2))
            om = OODA_RE.search(first)
            if om:
                ooda_open = om.group(1).strip()[:40]
            # closing hud (last) may carry the slide ->
            last = hud_matches[-1].group(1)
            am2 = APER_RE.search(last)
            if am2 and am2.group(2):
                aper_close = int(am2.group(2))
            elif am2 and aper_close is None and len(hud_matches) > 1:
                aper_close = int(am2.group(1))

        # ward — closing ward = LAST ward sigil
        ward_matches = list(WARD_RE.finditer(txt))
        wq = wwarn = wwarn_n = wrearm = None
        ward_sword = False
        if ward_matches:
            w = parse_ward(ward_matches[-1].group(1))
            wq = w["quoted_n"]; wwarn = w["has_warn"]; wwarn_n = w["warn_n"]
            wrearm = w["rearm"]; ward_sword = w["sword"]

        # oracle
        drift_n = die = paren_n = tail_len = None
        om2 = ORACLE_RE.search(txt)
        if om2:
            drift_n, die, paren_n, tail_len = parse_oracle(om2.group(1))

        # body
        body = strip_frame(txt)
        words = len(re.findall(r"\b\w+\b", body))
        sents = max(1, len(SENT_SPLIT.split(body.strip())))
        cop_total, cop_sub = count_copulas(body)
        # naive be-only count (what a token-scan blind to contractions+becoming sees)
        cop_naive = cop_sub["be"] + cop_sub["negbe"]

        rows.append(dict(
            file=fname, shape=shape, turn=turn_idx, ts=ts, model=model,
            boot=boot_version(ts),
            has_aim=int(has_aim), has_hud=int(has_hud), has_ward=int(has_ward),
            has_oracle=int(has_oracle), has_yield=int(has_yield),
            aim_left=aim_left, aim_right=aim_right,
            aper_open=aper_open, aper_close=aper_close, ooda_open=ooda_open,
            ward_quoted=wq, ward_warn=(int(wwarn) if wwarn is not None else None),
            ward_warn_n=wwarn_n, ward_rearm=(int(wrearm) if wrearm is not None else None),
            ward_sword=int(ward_sword),
            oracle_drift=drift_n, oracle_die=die, oracle_paren=paren_n, oracle_tail=tail_len,
            words=words, sents=sents,
            cop_total=cop_total, cop_naive=cop_naive,
            cop_be=cop_sub["be"], cop_negbe=cop_sub["negbe"],
            cop_contr=cop_sub["contr"], cop_becoming=cop_sub["becoming"],
        ))
    return rows


def main():
    all_rows = []
    # lararium
    for fp in sorted(glob.glob(os.path.join(PROJ, LARARIUM_DIR, "*.jsonl"))):
        if os.path.basename(fp) in EXCLUDE:
            continue
        all_rows += process_file(fp, "lararium")
    # cci
    for d in CCI_DIRS:
        for fp in sorted(glob.glob(os.path.join(PROJ, d, "*.jsonl"))):
            if os.path.basename(fp) in EXCLUDE:
                continue
            all_rows += process_file(fp, "cci")

    if not all_rows:
        print("NO ROWS")
        return
    cols = list(all_rows[0].keys())
    with open(OUT, "w", newline="", encoding="utf-8") as f:
        wr = csv.DictWriter(f, fieldnames=cols)
        wr.writeheader()
        for r in all_rows:
            wr.writerow(r)
    n_lar = sum(1 for r in all_rows if r["shape"] == "lararium")
    n_cci = sum(1 for r in all_rows if r["shape"] == "cci")
    print(f"wrote {OUT}  rows={len(all_rows)}  lararium={n_lar}  cci={n_cci}")
    # quick frame-presence summary
    for shp in ("lararium", "cci"):
        rs = [r for r in all_rows if r["shape"] == shp]
        if not rs:
            continue
        n = len(rs)
        print(f"\n[{shp}] n={n}")
        for k in ("has_aim", "has_hud", "has_ward", "has_oracle", "has_yield"):
            print(f"  {k}: {sum(r[k] for r in rs)}/{n}")
        boots = {}
        for r in rs:
            boots[r["boot"]] = boots.get(r["boot"], 0) + 1
        print(f"  boot: {boots}")


if __name__ == "__main__":
    main()
