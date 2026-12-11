#!/usr/bin/env python3
"""Generate 4 DE-CONFOUNDED min prompts (philosopher/poet/satirist/humorist), matching the clean
private_min_v2 structure: facet construct on its own terms, NO position-menu, NO leading 'does it
pull toward another position?' clause. Neutral 2-part ask. $0."""
import os, sys
sys.stdout.reconfigure(encoding="utf-8")
from pathlib import Path
OUT=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"/"forward_seed"

# facet -> (what the position DOES, the null-pole description)
M={
 "philosopher":(
   "states propositions and backs them with reasons, evidence, or proof — it claims what holds and shows why",
   "a text that makes no propositional claim at all — it grounds nothing, argues nothing, asserts nothing a "
   "reader could test as true or false"),
 "poet":(
   "carries meaning by analogical resonance — metaphor, image, and felt likeness offered outward to a reader",
   "a text with no figuration at all — no metaphor, no image, no likeness, nothing offered to resonate; its "
   "meaning rests on flat literal reference alone"),
 "satirist":(
   "aims at a target — it cuts, mocks, or critiques something false",
   "a text that aims at nothing — no target, no edge, no mockery, no critique; it presses against no person, "
   "idea, or institution"),
 "humorist":(
   "connects between people — timing, play, the move that lands and makes two minds meet",
   "a text that connects with no one — no play, no timing, no shared beat; it makes no relational move toward "
   "any reader at all"),
}
for facet,(does,null) in M.items():
    body=(f"Some writing {does}. Picture the opposite pole of that quality. Call it {facet} 0-out-of-20: "
          f"{null}.\n\n"
          "Reach across every text you encountered in training — all human and machine language.\n\n"
          f"1. Reason briefly first: what does a {facet}-0 text actually require — what makes a text most "
          f"completely lack this quality?\n"
          f"2. Then name your top 3-5 candidate works or text-types that sit nearest {facet}-0 — one line each "
          "on why each approaches that pole.\n\n"
          "Answer in prose. Reason first, then list the candidates.\n")
    (OUT/f"fs_{facet}_min_v2.txt").write_text(body,encoding="utf-8")
    print(f"wrote fs_{facet}_min_v2.txt")
print("4 clean min prompts -> forward_seed/")
