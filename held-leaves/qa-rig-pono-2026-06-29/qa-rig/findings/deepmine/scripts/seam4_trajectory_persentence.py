#!/usr/bin/env python
"""SEAM 4 — TRAJECTORY (Kilo). Re-score register PER SENTENCE, emit long table for GCA.

Scope: pass1-Cboth only (3,420 rows, M=5). Uses the SAME lexicon/scoring as the gate
(harness/register_scan.scan_text) applied to each sentence. register = commitment_index
(booster_per100 - hedge_per100) per sentence.

GCA in R fits: register ~ (ot1+ot2+ot3)*invocation + (ot1|item).
We export per-sentence rows with: cell keys, sentence_index, n_sent, register, words_sent.
Orthogonal polynomials (ot1/ot2/ot3) are built in R via poly() over normalized position so
they are orthogonal across the full position grid (standard GCA practice, Mirman 2014).

invocation factor (pre-registered): the treatment contrast is cond (C1-raw=no-boot vs
C3-next=boot-present). We carry cond + sigil + addressor so R can run the de-aliased
sub-tables. PRIMARY GCA = boot contrast (cond) at the neutral cell (addressor=none,sigil=none)
AND pooled; the ot2 x cond interaction is the registered primary.
"""
import sys, json
from pathlib import Path
import numpy as np
import pandas as pd
import spacy

ROOT = Path(r"C:/Users/josh.fontany/.claude/qa-rig")
sys.path.insert(0, str(ROOT / "harness"))
import register_scan as RS  # noqa: E402  (scan_text uses the gate lexicon)

PARQUET = ROOT / "findings/deepmine/cells.parquet"
OUT = ROOT / "findings/deepmine/scripts/seam4_persentence.csv"

KEYS = ["run", "cond", "addressor", "sigil", "room", "item", "seed"]

def main():
    df = pd.read_parquet(PARQUET)
    df = df[(df["run"] == "forward-commitment_pass1-Cboth") & (df["cli_ok"])].copy()
    df = df.reset_index(drop=True)
    df["uid"] = df.index  # stable response id

    nlp = spacy.load("en_core_web_sm", disable=["ner", "lemmatizer"])
    rows = []
    texts = df["text"].fillna("").tolist()
    metas = df[KEYS + ["uid"]].to_dict("records")

    for meta, doc in zip(metas, nlp.pipe(texts, batch_size=64)):
        sents = [s.text.strip() for s in doc.sents if s.text.strip()]
        n_sent = len(sents)
        if n_sent == 0:
            continue
        for i, s in enumerate(sents):
            sc = RS.scan_text(s)
            w = sc["words"]
            rows.append({
                **meta,
                "sent_index": i,
                "n_sent": n_sent,
                "pos_frac": i / max(n_sent - 1, 1),  # 0..1 across the response
                "register": sc["commitment_index"],
                "hedge_per100": sc["hedge_per100"],
                "booster_per100": sc["booster_per100"],
                "words_sent": w,
            })

    out = pd.DataFrame(rows)
    out.to_csv(OUT, index=False)
    print("wrote", OUT, out.shape)
    print("responses with >=1 sentence:", out["uid"].nunique(), "of", df["uid"].nunique())
    print("median sentences/response:", out.groupby("uid").size().median())
    print(out.groupby("cond")["register"].describe())

if __name__ == "__main__":
    main()
