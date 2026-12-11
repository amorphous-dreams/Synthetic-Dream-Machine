#!/usr/bin/env python3
"""RUBRIC METADATA — characterize the 3 rubric sources (Mal-2 / Syad-Perspectives canon / my condensed
codebook): length, and where each SITS in the lens it defines (MiniLM 5-facet self-profile) + Biber D1.
Tells us what each contributes to a triangulated rubric. $0."""
import sys, os, re
os.environ["HF_HUB_OFFLINE"]="1"; os.environ["TRANSFORMERS_OFFLINE"]="1"
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
sys.path.insert(0,str(DEEP/"scripts"))
from syad_vectormatrix import build_matrix, classify, STANCES, GLYPH
from sentence_transformers import SentenceTransformer
def strip(t): return re.sub(r"\s+"," ",re.sub(r"<<~.*?>>|`|\*\*|__|#+|\||-->|<!--","",t or "")).strip()

MAL2=("in authoring Discordian material, some things I write I mean to be taken seriously, literally, as "
"you would if you were reading any philosopher; other things analogously, as a poet; other things "
"facetiously, as a critic-satirist; other humorously, as a humorist; and a few I don't expect to be "
"taken at all, for my own private amusement, their references too obscure to be understood. If you can "
"understand what the philosopher is stating, the poet expressing, the satirist criticizing, the humorist "
"humorizing, and why an author includes private references that only confuse readers — then Discordianism "
"destroys the distinction between being serious and not being serious.")
SYAD=strip((RIG/"the-syad-perspectives.md").read_text(encoding="utf-8"))
MINE=strip((DEEP/"facet-codebook.md").read_text(encoding="utf-8"))
texts={"Mal-2 source":MAL2,"Syad-Perspectives (canon)":SYAD,"My rubric (condensed)":MINE}

model=SentenceTransformer("all-MiniLM-L6-v2"); A=build_matrix(model)
print(f"{'rubric source':<26}{'words':>6}   facet self-profile (MiniLM mix)")
print("-"*78)
for name,t in texts.items():
    nw=len(re.findall(r"\b\w+\b",t))
    mix=classify(np.asarray(model.encode([t],normalize_embeddings=True)),A)["mix"][0]
    prof=" ".join(f"{GLYPH[s]}{mix[i]:.2f}" for i,s in enumerate(STANCES))
    print(f"  {name:<24}{nw:>6}   {prof}")
print("\n(facet self-profile = where each rubric TEXT lands in its own 5-lens; reveals what each emphasizes)")
