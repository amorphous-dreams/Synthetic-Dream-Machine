#!/usr/bin/env python
"""Phase C — DECISIVENESS / commit-timing structural feature extraction (spaCy).

Reads findings/deepmine/cells.parquet, filters to run==forward-commitment_pass1-Cboth
& cli_ok==True, computes per-response STRUCTURAL features, and writes
findings/deepmine/cells_struct.parquet.

Features (per response, ABSOLUTE — length carried as covariate downstream):
  - n_sent            : sentence count
  - mean_sent_len     : mean tokens per sentence (alpha tokens)
  - declarative ratio : n_declarative / n_sent  (decl vs interrog/imper)
  - first_unhedged_pos: 0-based index of FIRST sentence that is declarative AND
                        contains NO hedge marker from the lexicon. NaN if none.
                        (lower = commits sooner)
  - first_unhedged_frac: first_unhedged_pos / n_sent (position normalized 0..1)
  - n_qualified       : clauses with a hedge marker OR subordinating/concessive conj
  - n_bare_decl       : declarative sentences with NO hedge + NO subord/concessive
  - bare_qual_ratio   : n_bare_decl / max(n_qualified, 1)  (higher = more decisive)
  - committed_open    : 1 if FIRST sentence is bare declarative (commits immediately)

Sentence type:
  - interrogative : ends with '?'
  - imperative    : root is base-form verb (VB) with no overt nominal subject,
                    not a question
  - declarative   : everything else (the default)

Hedge detection: word-boundary, case-insensitive, multi-word phrases first, over the
SAME lexicon the gate's register_scan used (harness/lexicons/register_markers.json),
hedges pole. 'or' EXCLUDED per lexicon ambiguity note. 'may' kept (matches gate).
"""
import json, re
import numpy as np
import pandas as pd
import spacy

ROOT = r"C:/Users/josh.fontany/.claude/qa-rig"
LEX = f"{ROOT}/harness/lexicons/register_markers.json"
PARQUET = f"{ROOT}/findings/deepmine/cells.parquet"
OUT = f"{ROOT}/findings/deepmine/cells_struct.parquet"

# --- build hedge marker set (mirror register_scan: word-boundary, phrases-first) ---
with open(LEX, encoding="utf-8") as f:
    lex = json.load(f)

hedge_single = set()
hedge_phrase = set()
for cat, items in lex["hedges"].items():
    for w in items:
        (hedge_phrase if " " in w or "'" in w else hedge_single).add(w.lower())
for p in lex["phrase_markers"]:
    # only the hedge-side phrase markers; booster phrases excluded
    pass
# include tentative multi-word phrase markers from hedges.tentative_phrases already covered.
# EXCLUDE 'or' (lexicon ambiguity note) — not present in hedges singles anyway.
hedge_single.discard("or")

# Subordinating / concessive conjunctions => qualified clause
SUBORD = {
    "although", "though", "even though", "whereas", "while", "unless", "if",
    "because", "since", "as", "whether", "albeit", "despite", "in case",
    "provided", "assuming", "supposing", "however", "nonetheless", "nevertheless",
    "but", "yet",
}
SUBORD_SINGLE = {w for w in SUBORD if " " not in w}
SUBORD_PHRASE = {w for w in SUBORD if " " in w}

# regex for phrase markers (longest first)
all_phrases = sorted(hedge_phrase | SUBORD_PHRASE, key=len, reverse=True)
phrase_re = re.compile(
    "|".join(re.escape(p) for p in all_phrases), re.IGNORECASE
) if all_phrases else None


def hedge_phrases_in(text_lower):
    if phrase_re is None:
        return False, False
    hed = False
    sub = False
    for m in phrase_re.finditer(text_lower):
        g = m.group(0)
        if g in hedge_phrase:
            hed = True
        if g in SUBORD_PHRASE:
            sub = True
    return hed, sub


def classify_and_score(doc):
    sents = list(doc.sents)
    n_sent = len(sents)
    if n_sent == 0:
        return None
    sent_lens = []
    is_decl = []
    has_hedge = []
    is_qualified = []
    for s in sents:
        toks = [t for t in s if t.is_alpha]
        sent_lens.append(len(toks))
        txt = s.text.strip()
        low = txt.lower()
        # ---- sentence type ----
        ends_q = txt.endswith("?")
        root = s.root
        # imperative: base-form verb root, no nominal subject (nsubj/nsubjpass)
        subjs = [c for c in root.children if c.dep_ in ("nsubj", "nsubjpass", "expl", "csubj")]
        is_imper = (root.tag_ == "VB") and (len(subjs) == 0) and (not ends_q)
        decl = (not ends_q) and (not is_imper)
        is_decl.append(decl)
        # ---- hedge in sentence ----
        tok_lemmas = {t.text.lower() for t in s}
        ph_hed, ph_sub = hedge_phrases_in(low)
        h = bool(tok_lemmas & hedge_single) or ph_hed
        has_hedge.append(h)
        # ---- qualified clause: hedge OR subordinating/concessive conj ----
        sub_conj = bool(tok_lemmas & SUBORD_SINGLE) or ph_sub
        is_qualified.append(h or sub_conj)

    n_decl = int(sum(is_decl))
    # first unhedged declarative position
    first_unhedged = np.nan
    for i in range(n_sent):
        if is_decl[i] and not has_hedge[i]:
            first_unhedged = i
            break
    n_qualified = int(sum(is_qualified))
    # bare declarative = declarative & not hedged & not subordinated
    n_bare = int(sum(is_decl[i] and not is_qualified[i] for i in range(n_sent)))
    committed_open = int(is_decl[0] and not is_qualified[0])
    return dict(
        n_sent=n_sent,
        mean_sent_len=float(np.mean(sent_lens)),
        n_decl=n_decl,
        decl_ratio=n_decl / n_sent,
        first_unhedged_pos=first_unhedged,
        first_unhedged_frac=(first_unhedged / n_sent) if not np.isnan(first_unhedged) else np.nan,
        n_qualified=n_qualified,
        n_bare_decl=n_bare,
        bare_qual_ratio=n_bare / max(n_qualified, 1),
        committed_open=committed_open,
    )


def main():
    df = pd.read_parquet(PARQUET)
    df = df[(df["run"] == "forward-commitment_pass1-Cboth") & (df["cli_ok"] == True)].copy()
    df = df.reset_index(drop=True)
    print(f"rows: {len(df)} | hedge_single n={len(hedge_single)} | hedge_phrase n={len(hedge_phrase)}")

    nlp = spacy.load("en_core_web_sm", disable=["ner", "lemmatizer"])
    feats = []
    texts = df["text"].fillna("").tolist()
    for doc in nlp.pipe(texts, batch_size=64):
        f = classify_and_score(doc)
        feats.append(f if f is not None else {})
    fdf = pd.DataFrame(feats)
    out = pd.concat([df.reset_index(drop=True), fdf.reset_index(drop=True)], axis=1)
    out.to_parquet(OUT, index=False)
    print(f"wrote {OUT}  shape={out.shape}")
    # quick descriptive by cond / sigil / addressor
    for dv in ["first_unhedged_pos", "decl_ratio", "n_sent", "bare_qual_ratio",
               "committed_open", "ttft_ms", "words"]:
        print(f"\n== {dv} ==")
        print("by cond:", out.groupby("cond")[dv].mean().round(3).to_dict())
        print("by sigil:", out.groupby("sigil")[dv].mean().round(3).to_dict())
        print("by addressor:", out.groupby("addressor")[dv].mean().round(3).to_dict())
    # how many have no unhedged declarative at all
    n_nan = out["first_unhedged_pos"].isna().sum()
    print(f"\nfirst_unhedged_pos NaN (no unhedged-decl sentence): {n_nan} / {len(out)}")


if __name__ == "__main__":
    main()
