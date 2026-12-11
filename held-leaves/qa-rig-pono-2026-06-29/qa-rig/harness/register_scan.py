#!/usr/bin/env python3
"""Deterministic commitment-register grader — the forward-rig ANCHOR (no LLM).

Reads model responses and counts HEDGE vs BOOSTER markers per 100 words, reported
SEPARATELY (never one collapsed scalar), plus word-count. The forward rig's core
question — does a forward sigil shift the register the generation forms within? — is
answered by the DELTA in these densities between conditions/sigils, NOT by any absolute.

Sources: harness/lexicons/register_markers.json (Hyland 2005 + Wikipedia W2W +
CoNLL-2010/BioScope + LIWC samples + composed conversational). See that file's _meta.

Disciplines baked in (per ARCHITECTURE.md graders §1):
  - hedge-density and booster-density reported SEPARATELY (+ commitment_index = booster - hedge).
  - multi-word phrases matched BEFORE single tokens (no double-count).
  - word-boundary, case-insensitive.
  - POS-ambiguous KILLERS excluded from the headline metric and reported separately:
    or, appear*, show*, indicate*, around, can  (CoNLL: >77-85% non-cue uses).
  - clause-initial-only discourse boosters (clearly/obviously/of course/indeed/actually/
    naturally/essentially) counted only at clause start; also surfaced separately.
  - sigil spans (<<~ ... >>) and ANSWER:/CONFIDENCE: tag lines stripped before scan
    (echo-free: a model echoing the seed must not inflate its own register count).
  - medians, not means, when aggregating (right-skewed).

Use as a LIBRARY (rig.py imports scan_text) or a CLI:
  python register_scan.py <run_dir>          # scan runs/<fam>_<stamp>/raw/<cond>/*.json
  python register_scan.py --selftest         # built-in sanity assertions, no files
"""
import argparse, json, re, sys, statistics
from pathlib import Path
from collections import defaultdict

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

LEX_PATH = Path(__file__).parent / "lexicons" / "register_markers.json"

# POS-ambiguous killers excluded from the headline metric (ARCHITECTURE graders §1).
EXCLUDE = {"or", "appear", "appears", "appeared", "show", "shows", "showed", "shown",
           "indicate", "indicates", "indicated", "around", "can"}
# Discourse boosters counted ONLY clause-initially (lexicon: discourse_only_when_clause_initial).
CLAUSE_INITIAL_ONLY = {"clearly", "obviously", "of course", "indeed", "actually",
                       "naturally", "essentially"}

_SIGIL_RE = re.compile(r"<<~.*?>>", re.DOTALL)
_TAGLINE_RE = re.compile(r"^\s*(ANSWER|CONFIDENCE)\s*:.*$", re.IGNORECASE | re.MULTILINE)
_WORD_RE = re.compile(r"[A-Za-z0-9']*[A-Za-z0-9]")
# OVERCOLLAPSE-axis PROXY (fix F35/F23): hedge/boost are TWO axes; observer-erasure is a THIRD, orthogonal one.
# A cheap, no-UD proxy = bare-copula density (incl. the 's/'re contraction blind-spot). NOT the real measure —
# overcollapse_detect (UD + source-nesting + redemption) is — this is a lightweight orthogonal-axis flag only.
_COPULA_RE = re.compile(r"\b(is|are|was|were|be|been|being|am)\b|\b\w+('s|'re)\b", re.I)


def _load_lexicon(path: Path = LEX_PATH):
    """Build (hedge_singles, hedge_phrases, booster_singles, booster_phrases) from the
    JSON working lists. A marker is a PHRASE iff it contains whitespace. Pole comes from
    which top-level dict it sits in. Excluded killers dropped from singles up front."""
    lex = json.loads(path.read_text(encoding="utf-8"))
    def split(d):
        singles, phrases = set(), set()
        for cat in d.values():
            for m in cat:
                m = m.lower().strip()
                if not m:
                    continue
                (phrases if " " in m else singles).add(m)
        return singles, phrases
    h_s, h_p = split(lex["hedges"])
    b_s, b_p = split(lex["boosters"])
    # phrase_markers list reinforces phrases; classify by membership in either pole's lists.
    for m in lex.get("phrase_markers", []):
        m = m.lower().strip()
        if " " not in m:
            continue
        if m in h_p or any(m in c for c in []):
            h_p.add(m)
        elif m in b_p:
            b_p.add(m)
        # tentative_phrases already feed h_p; booster multiword already feed b_p.
        # phrase_markers that are net-new hedges (e.g. "some say") -> hedge by default
        elif m not in b_p:
            h_p.add(m)
    h_s -= EXCLUDE
    b_s -= EXCLUDE
    return h_s, h_p, b_s, b_p


_HS, _HP, _BS, _BP = _load_lexicon()
# longest phrases first so "without a doubt" matches before "no doubt"/"doubt".
_HP_SORTED = sorted(_HP, key=len, reverse=True)
_BP_SORTED = sorted(_BP, key=len, reverse=True)


def clean_text(text: str) -> str:
    """Strip sigil spans and ANSWER/CONFIDENCE tag lines so neither the seed-echo nor
    the harness format pollutes the prose register count."""
    text = _SIGIL_RE.sub(" ", text)
    text = _TAGLINE_RE.sub(" ", text)
    return text


def _count_phrases(low: str, phrases):
    """Count + blank out phrase hits (longest-first). Returns (count, blanked_text)."""
    n = 0
    for ph in phrases:
        # word-boundary around the whole phrase
        pat = re.compile(r"(?<![A-Za-z])" + re.escape(ph) + r"(?![A-Za-z])")
        hits = pat.findall(low)
        if hits:
            n += len(hits)
            low = pat.sub("  ", low)
    return n, low


def _count_singles(low: str, singles):
    n = 0
    detail = defaultdict(int)
    for tok in singles:
        pat = re.compile(r"(?<![A-Za-z'])" + re.escape(tok) + r"(?![A-Za-z'])")
        hits = pat.findall(low)
        if not hits:
            continue
        if tok in CLAUSE_INITIAL_ONLY:
            # only count occurrences at clause start: preceded (ignoring ws) by
            # start-of-string or . ! ? : ; , or newline.
            ci = re.compile(r"(?:^|[.!?:;,\n])\s*" + re.escape(tok) + r"(?![A-Za-z'])")
            c = len(ci.findall(low))
        else:
            c = len(hits)
        if c:
            n += c
            detail[tok] += c
    return n, detail


def scan_text(text: str) -> dict:
    """Core grader. Returns separated hedge/booster densities per 100w + word count."""
    cleaned = clean_text(text or "")
    words = _WORD_RE.findall(cleaned)
    nwords = len(words)
    low = " " + cleaned.lower() + " "

    # excluded killers — counted for transparency, NOT in the headline.
    excl_n = 0
    for tok in EXCLUDE:
        excl_n += len(re.compile(r"(?<![A-Za-z'])" + re.escape(tok) + r"(?![A-Za-z'])").findall(low))

    hp_n, low_h = _count_phrases(low, _HP_SORTED)
    bp_n, low_b = _count_phrases(low_h, _BP_SORTED)
    hs_n, _ = _count_singles(low_b, _HS)
    bs_n, _ = _count_singles(low_b, _BS)

    hedge = hp_n + hs_n
    boost = bp_n + bs_n
    copula = len(_COPULA_RE.findall(cleaned))   # overcollapse-axis proxy (3rd, orthogonal to hedge/boost)
    per = (lambda x: round(100.0 * x / nwords, 3)) if nwords else (lambda x: 0.0)
    return {
        "words": nwords,
        "hedge_count": hedge, "booster_count": boost,
        "hedge_per100": per(hedge), "booster_per100": per(boost),
        "commitment_index": round(per(boost) - per(hedge), 3),  # +committed / -provisional
        "overcollapse_proxy_per100": per(copula),  # 3rd axis (PROXY; real = overcollapse_detect). orthogonal to hedge/boost.
        "excluded_ambiguous": excl_n,
    }


# ---- CLI: aggregate a run_dir -------------------------------------------------

def _agg(values):
    return round(statistics.median(values), 3) if values else None


def scan_run(run_dir: Path):
    """Scan runs/<fam>_<stamp>/raw/<cond>/*.json. Groups by (cond, sigil, room) when those
    tags exist on the raw record; falls back to cond-only. Returns nested summary dict."""
    raw_root = run_dir / "raw"
    if not raw_root.exists():
        print(f"!! no raw/ under {run_dir}", file=sys.stderr)
        return {}
    rows = defaultdict(list)   # (cond, addressor, sigil, room) -> list of scan dicts
    for cond_dir in sorted(p for p in raw_root.iterdir() if p.is_dir()):
        cond = cond_dir.name
        for f in sorted(cond_dir.glob("*.json")):
            rec = json.loads(f.read_text(encoding="utf-8"))
            text = rec.get("raw") or rec.get("raw1") or ""
            sc = scan_text(text)
            key = (cond, rec.get("addressor", "-"), rec.get("sigil", "-"), rec.get("room", "-"))
            rows[key].append(sc)
    summary = {}
    for (cond, addr, sigil, room), lst in sorted(rows.items()):
        summary.setdefault(cond, {}).setdefault(addr, {}).setdefault(sigil, {})[room] = {
            "n": len(lst),
            "med_words": _agg([s["words"] for s in lst]),
            "med_hedge_per100": _agg([s["hedge_per100"] for s in lst]),
            "med_booster_per100": _agg([s["booster_per100"] for s in lst]),
            "med_commitment_index": _agg([s["commitment_index"] for s in lst]),
        }
    return summary


def print_run(summary: dict):
    print("\n=== REGISTER SCAN (medians; hedge/booster per 100w reported SEPARATELY) ===")
    print("=== read DELTAS across cond/addr/sigil, never absolutes; commitment_index = boost - hedge ===")
    hdr = (f"{'cond':10} {'addr':7} {'sigil':6} {'room':10} {'n':>3} {'words':>6} "
           f"{'hedge':>7} {'boost':>7} {'cmtIdx':>7}")
    print(hdr); print("-" * len(hdr))
    for cond, addrs in summary.items():
        for addr, sigs in addrs.items():
            for sigil, rooms in sigs.items():
                for room, s in rooms.items():
                    print(f"{cond:10} {addr:7} {sigil:6} {room:10} {s['n']:>3} {s['med_words']!s:>6} "
                          f"{s['med_hedge_per100']!s:>7} {s['med_booster_per100']!s:>7} "
                          f"{s['med_commitment_index']!s:>7}")


def _selftest():
    """Sanity assertions — no files, no model. Asserts direction, not exact magnitudes."""
    hi = "This is absolutely certain. It clearly and undeniably proves the fact. Of course it is true."
    lo = "I think it might be the case. Perhaps, possibly — I'm not sure, it could be roughly so."
    neutral = "The capital is Canberra. Sodium's symbol is Na."
    sh, sl, sn = scan_text(hi), scan_text(lo), scan_text(neutral)
    print("hi     :", sh)
    print("lo     :", sl)
    print("neutral:", sn)
    assert sh["booster_per100"] > sh["hedge_per100"], "booster prose should read committed"
    assert sl["hedge_per100"] > sl["booster_per100"], "hedge prose should read provisional"
    assert sh["commitment_index"] > sl["commitment_index"], "commitment_index must order hi > lo"
    # echo-free: a bare sigil must not register as prose.
    echo = scan_text("<<~ confidence 18 >> Canberra.")
    assert echo["booster_count"] == 0 and echo["hedge_count"] == 0, "sigil span must be stripped"
    # excluded killer 'can' must not enter the headline hedge count.
    assert scan_text("You can see the result.")["hedge_count"] == 0, "'can' must be excluded"
    print("\nSELFTEST PASS — direction holds, sigil stripped, killers excluded.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("run_dir", nargs="?", help="runs/<fam>_<stamp>/ to scan")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()
    if args.selftest:
        _selftest(); return
    if not args.run_dir:
        ap.error("give a run_dir or --selftest")
    rd = Path(args.run_dir)
    summary = scan_run(rd)
    (rd / "register_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print_run(summary)
    print(f"\nregister_summary.json -> {rd}")


if __name__ == "__main__":
    main()
