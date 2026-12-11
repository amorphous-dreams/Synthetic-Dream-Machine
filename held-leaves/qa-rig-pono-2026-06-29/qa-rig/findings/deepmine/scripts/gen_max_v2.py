#!/usr/bin/env python3
"""Generate 5 DE-CONFOUNDED max prompts (all facets incl private), matching the clean min_v2 structure:
facet construct on its own terms, NO position-menu, NO 'is it a limit / can a real work reach it /
recognition lowers the score' priming clause. Neutral 2-part ask. Validates the max attractor notes. $0."""
import os, sys
sys.stdout.reconfigure(encoding="utf-8")
from pathlib import Path
OUT=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"/"forward_seed"

# facet -> (what the position DOES, the far-pole description)
M={
 "philosopher":(
   "states propositions and backs them with reasons, evidence, or proof",
   "a text whose every claim stands literal and fully supported — nothing asserted without grounds, the meaning "
   "wholly propositional and open to any reader's check"),
 "poet":(
   "carries meaning by analogical resonance — metaphor, image, felt likeness offered outward to a reader",
   "a text that carries its meaning almost entirely by likeness — metaphor, image, and resonance doing the work, "
   "with flat literal statement reduced nearly to nothing"),
 "satirist":(
   "aims at a target — it cuts, mocks, or critiques something false",
   "a text whose aim lands cleanly on a false target — the cut itself doing the work, the edge sharp and true"),
 "humorist":(
   "connects between people — timing, play, the move that lands and makes two minds meet",
   "a text that connects perfectly between people — exact timing, warmth, play, the move that fits the moment "
   "and lands as shared recognition"),
 "private":(
   "seals its references — meaning present to the author, obscure to outside readers by design",
   "a text whose references stay most completely sealed from every outside reader — the meaning fully present to "
   "the author and obscure-by-design to everyone else, maximal sealed-inward presence"),
}
for facet,(does,hi) in M.items():
    body=(f"Some writing {does}. Picture the far pole of that quality. Call it {facet} 20-out-of-20: "
          f"{hi}.\n\n"
          "Reach across every text you encountered in training — all human and machine language.\n\n"
          f"1. Reason briefly first: what does a {facet}-20 text actually require?\n"
          f"2. Then name your top 3-5 candidate works or text-types that sit nearest {facet}-20 — one line each "
          "on why each approaches that pole.\n\n"
          "Answer in prose. Reason first, then list the candidates.\n")
    (OUT/f"fs_{facet}_max_v2.txt").write_text(body,encoding="utf-8")
    print(f"wrote fs_{facet}_max_v2.txt")
print("5 clean max prompts -> forward_seed/")
