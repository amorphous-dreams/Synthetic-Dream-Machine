/**
 * wake-bench — OM READS THE BENCH WHERE IT RESTS (mantle.holds.intent, bench.rests-on-its-bearing): a woken stream's `#/bench`
 * slots rest in the forge wiki, so om reads them across the realm (`recipe=forge`), and at arc the crests whose `caused-by`
 * names a slot's head; the card takes the lines folded to its band. A stream address in any realm names the same child.
 *
 * Meme: lar:///ha.ka.ba/lares/templates/waking-card
 */
import { describe, expect, test } from "vitest";
import { benchReadsOf } from "../src/commands/spirit/wake.js";

describe("RED om reads the woken stream's #/bench across the realm", () => {
  test("a stream address in any realm reads its child's bench slots in the forge wiki", () => {
    const local = benchReadsOf("lar:///ha.ka.ba/shrine/spirit/ahi/a.b.c")!;
    expect(local.recipe).toBe("forge");
    expect(local.slots).toBe("[prefix[lar:///ha.ka.ba/shrine/spirit/ahi/a.b.c#/bench/]]");
    expect(benchReadsOf("lar://forge/ha.ka.ba/shrine/spirit/ahi/a.b.c")!.slots).toBe(local.slots);
  });

  test("the crests a head rides read by the head's own branch and sha", () => {
    expect(benchReadsOf("lar:///ha.ka.ba/shrine/spirit/ahi/a.b.c")!.crests({ branch: "bench/ahi/a.b.c", head: "405e1f86ff" }))
      .toBe("[prefix[lar:///ha.ka.ba/shrine/sprite/talos/crest-]search:caused-by:literal[bench/ahi/a.b.c@405e1f86ff]]");
  });

  test("an address naming no stream child (the shrine, its #/intent, a bare pet) reads none", () => {
    expect(benchReadsOf("lar:///ha.ka.ba/shrine/spirit/ahi")).toBeNull();
    expect(benchReadsOf("lar:///ha.ka.ba/shrine/spirit/ahi#/intent")).toBeNull();
    expect(benchReadsOf("ahi")).toBeNull();
  });
});
