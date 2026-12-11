#!/usr/bin/env python3
"""Generate 8 forward-seed prompts: {philosopher,poet,satirist,humorist} x {max=20, min=0}.
Each asks the panel to REASON then NAME l-space candidates that resonate to that pole — prose,
L-Prime'd, no sigil (best-practice phrasing for non-Claude judges). $0 to generate."""
import os, sys
sys.stdout.reconfigure(encoding="utf-8")
from pathlib import Path
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
OUT=DEEP/"forward_seed"; OUT.mkdir(exist_ok=True)

FRAME=("You know five reading-positions a text can occupy, named by Malaclypse the Younger: some writing "
"means to be read as a philosopher STATING (literal, propositional, backed by reasons); some as a poet "
"EXPRESSING (analogical, metaphor and image offered outward); some as a critic-satirist CRITICIZING "
"(aimed at a false target); some as a humorist CONNECTING (the move that lands between people); and some "
"kept private (references sealed from outside readers, obscure by design).\n\n")

# facet -> (max-pole description, min-pole description)
F={
 "philosopher":(
   "meaning fully propositional and grounded — every claim literal, supported by reasons, evidence, or proof; "
   "the text states what holds and shows why, leaving nothing merely asserted.",
   "no propositional claim whatsoever — the text grounds nothing, argues nothing, offers no testable statement; "
   "whatever it does, it does NOT state-and-support."),
 "poet":(
   "meaning carried entirely by analogical resonance — metaphor, image, and felt likeness offered outward to a "
   "reader, almost nothing stated flatly; the text moves by likeness, not by claim.",
   "zero analogical resonance — flat, literal, no metaphor or image, nothing offered as likeness; the text "
   "reads as plain statement with no poetic charge at all."),
 "satirist":(
   "meaning aimed and landing — the text cuts, mocks, or critiques a false target cleanly, its edge doing the "
   "work; maximal aim that strikes true.",
   "no aim and no target — the text criticizes nothing, mocks nothing, carries no edge; whatever it does, it "
   "fires at nothing."),
 "humorist":(
   "meaning that connects perfectly between people — timing, play, the move that fits the moment and lands "
   "warmly; maximal relational fit.",
   "no relational connection — the text lands between no one, carries no play or timing, falls completely flat "
   "as a social move."),
}
GLYPH={"philosopher":"🏛️","poet":"🌊","satirist":"🗡️","humorist":"🎭"}

for facet,(hi,lo) in F.items():
    for pole,desc,num in (("max",hi,20),("min",lo,0)):
        body=(FRAME+
          f"This task concerns ONLY the {facet} position, at its {'far pole' if pole=='max' else 'null pole'} "
          f"— call it {facet} {num}-out-of-20: {desc}\n\n"
          "Reach across every text you encountered in training — all human and machine language.\n\n"
          f"1. Reason briefly first: what does a {facet}-{num} text actually require? "
          + ("Can a real published work reach the absolute pole, or does the pole name a limit? "
             if pole=="max" else
             "What kind of text most completely LACKS this quality — and does naming it pull in some OTHER "
             "reading-position instead? ")
          + f"\n2. Then name your top 3-5 candidate works or texts that sit nearest {facet}-{num} — one line each "
            "on why each approaches that pole.\n\n"
          "Answer in prose. Reason first, then list the candidates.\n")
        (OUT/f"fs_{facet}_{pole}.txt").write_text(body,encoding="utf-8")
        print(f"wrote fs_{facet}_{pole}.txt  ({GLYPH[facet]} {facet}={num})")
print("8 forward-seed prompts -> forward_seed/")
