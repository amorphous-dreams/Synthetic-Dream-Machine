/**
 * carrier-edges — the reading that looks OUTWARD from a carrier.
 *
 * `carrier-shape` asks whether a file is whole; `meme-coordinates` asks whether its own
 * coordinate agrees; `bcc` asks whether its bytes match their check. A `lar:` URI names and does not
 * fetch, so a carrier whose target moved satisfies all three and points at nothing.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/memetic-wikitext
 */

import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

import { homedInTheKahuWorkbench, homedInTheMemoryStage, readCarrierEdges } from "../src/carrier-edges.js";
import { carrierFiles } from "../src/carrier-files.js";
import { REPO } from "./test-wiki.js";

describe("carrier-edges — every address a carrier points at", () => {
  /**
   * FIVE SPELLINGS, ONE RELATION. A reader counting only `loulou` sees 147 of the corpus's dangling
   * edges and reports a clean move over a broken one.
   */
  test("every form a carrier can name an address in is read", () => {
    const src = [
      "<<~ loulou uri=`lar:///ha.ka.ba/a/one`>>",
      // Both ends stated, so this also holds the reader to the end that TRAVELS: the source is
      // `a/source` and the edge is `a/two`. A reader taking the first address passes every other
      // assertion here and still names the wrong carrier.
      '<<~ pranala slot=`#x` from=`lar:///ha.ka.ba/a/source` to=`lar:///ha.ka.ba/a/two` family=`control`>>',
      "<<~ kahea uri=`lar:///ha.ka.ba/a/three`>>",
      "[[a name|lar:///ha.ka.ba/a/four]]",
      "[[lar:///ha.ka.ba/a/five]]",
    ].join("\n\n");
    const got = readCarrierEdges(src);
    expect(got.map((e) => e.address).sort())
      .toEqual(["ha.ka.ba/a/five", "ha.ka.ba/a/four", "ha.ka.ba/a/one", "ha.ka.ba/a/three", "ha.ka.ba/a/two"]);
    expect(new Set(got.map((e) => e.form))).toEqual(new Set(["loulou", "pranala", "kahea", "wikilink"]));
  });

  /**
   * THE SPEC MEMES TEACH THESE FORMS BY QUOTING THEM. Unmasked, a lesson's example reads as a broken
   * link and sends a reader chasing an address nobody meant to stand. Measured over the corpus: 18 raw matches
   * are lessons rather than links.
   */
  test("an edge quoted inside a fence is a lesson, never a link", () => {
    const taught = "````\nShow one:\n\n<<~ loulou uri=`lar:///ha.ka.ba/not/real`>>\n````\n\n<<~ loulou uri=`lar:///ha.ka.ba/is/real`>>";
    expect(readCarrierEdges(taught).map((e) => e.address)).toEqual(["ha.ka.ba/is/real"]);
  });

  /**
   * AN EDGE NAMES AN ADDRESS, NEVER A FILE. A link whose target names a file (`…|x.md`) points at no
   * carrier, so the graph reads no edge from it: every edge this reader returns carries a `lar:` address.
   */
  test("a link to a file is no edge", () => {
    const src = "[[a name|neighbour.md]] · [[up|../arc/index.md]] · [[a name|lar:///ha.ka.ba/a/one]]";
    const got = readCarrierEdges(src);
    expect(got.map((e) => [e.form, e.address])).toEqual([["wikilink", "ha.ka.ba/a/one"]]);
  });

  /** A fragment rides the written form and never the address a resolver looks up. */
  test("the fragment stays on the writing and off the lookup", () => {
    const [e] = readCarrierEdges("<<~ loulou uri=`lar:///ha.ka.ba/a/one#part`>>");
    expect(e!.address).toBe("ha.ka.ba/a/one");
    expect(e!.written).toBe("ha.ka.ba/a/one#part");
  });

  /** Prose punctuation belongs to the sentence, never to the name. */
  test("a trailing period is not part of an address", () => {
    expect(readCarrierEdges("See [[lar:///ha.ka.ba/a/one]].")[0]!.address).toBe("ha.ka.ba/a/one");
  });

  /**
   * THE CORPUS, AS A CEILING RATHER THAN A FLOOR. Some edges here name no carrier — a corpus writes
   * toward addresses before it stands them, and an aspirational pointer is not a fault. The number
   * below is the count that stands today, held as a ceiling so a rename that breaks edges raises it.
   * `lares meme check edges=true` takes the reading either side of a move.
   *
   * ''Lower this whenever it can go lower.'' A ceiling left slack absorbs the next break in silence.
   *
   * TWO REASONS THE CEILING RISES, AND THEY ARE NOT THE SAME ACT. A rename that orphans a target is a
   * corpus break, and the repair is to the corpus. A reader that learns to see a form it was blind to
   * raises the count without anything having broken — the edges it surfaces dangled all along, unread.
   * A rise is only allowed to be absorbed here for the second reason, and only with the cause named;
   * absorbing the first one silently is how a ceiling stops measuring anything.
   *
   * TWO READERS, ONE CORPUS WHEN THEY AGREE: `lares meme check edges=true $(git ls-files 'bags/*.mem')`
   * reads over `bags/` alone; this test walks `carrierFiles` — every declared carrier, tiddlers and
   * memory included — and can read higher when a tiddler outside `bags/` carries edges the CLI never
   * sees. The ceiling here is THIS reader's number, lowered to match the CLI's whenever nothing
   * outside `bags/` carries a forward reference of its own.
   */
  test("the corpus points at no more nothing than it already did", () => {
    const files = carrierFiles(REPO);
    const held = new Set<string>(), texts: string[] = [];
    for (const f of files) {
      const t = readFileSync(path.join(REPO, f), "utf8");
      texts.push(t);
      const u = /^uri-path\s*=\s*"([^"]+)"/m.exec(t)?.[1];
      if (u) held.add(u);
    }
    const unheld = texts.flatMap(readCarrierEdges).filter((e) => !held.has(e.address));
    const workbench = unheld.filter((e) => homedInTheKahuWorkbench(e.address));
    const stage = unheld.filter((e) => homedInTheMemoryStage(e.address));
    const dangling = unheld.filter((e) => !homedInTheKahuWorkbench(e.address) && !homedInTheMemoryStage(e.address));
    expect(files.length).toBeGreaterThan(500);
    // The workbench class holds its own ceiling, so a canon link into the road still reads as a count
    // that moves by a deliberate act: 143 edges across 72 carriers when the road left canon.
    expect(workbench.length, "a canon link into the founding road grew — name it, or write the road's name as prose").toBeLessThanOrEqual(143);
    // The memory stage lives in each face's daemon wiki, never in `bags/`: canon names its records by address.
    // Its ceiling holds a count that moves by a deliberate act (7 edges when the stage joined canon's reach).
    expect(stage.length, "a canon link into the memory stage grew — name it, or write the record's name as prose").toBeLessThanOrEqual(7);
    // A CEILING ONLY EVER LOWERS, and it lowers by the same measurement either side of a change:
    // `lares meme check edges=true` before and after. A broken edge gets repaired, never absorbed.
    //
    // Every remaining forward reference stands written down on purpose — `node/genesis-island.mem`
    // names `lares/api/pono/carrier-gradient` (the law lives in `carrier-files.ts`), and
    // `live-equivocation.mem` names `elyncia/characters/primary-characters/telarus`,
    // `lararium/mesh/ahi-ka` and `lares/api/pono/recovery-registration`, carriers nobody has written
    // yet. A FORWARD REFERENCE IS INTENT RECORDED AHEAD OF ITS CARRIER.
    expect(dangling.length, "an edge broke — run `lares meme check edges=true` to name it").toBeLessThanOrEqual(120);
  });

  test("the memory-stage class reads one stage record alone, never a neighbour that shares its letters", () => {
    for (const a of [
      "ha.ka.ba/kahua/memory/work/memory-stage",
      "ha.ka.ba/kahua/memory/reference/discordian-catmas",
      "ha.ka.ba/kahua/memory/research/keeper-tessera",
    ]) expect(homedInTheMemoryStage(a), a).toBe(true);
    for (const a of [
      "ha.ka.ba/kahua/memory",
      "ha.ka.ba/kahua/memory/work",
      "ha.ka.ba/kahua/memory/work/a/b",
      "ha.ka.ba/kahua/memoryx/work/a",
      "ha.ka.ba/lares/memory/build-leverage-ledger",
    ]) expect(homedInTheMemoryStage(a), a).toBe(false);
  });

  test("the workbench class reads the founding road alone, never a neighbour that shares its letters", () => {
    for (const a of [
      "ha.ka.ba/lares/docs/stable-founding-road",
      "ha.ka.ba/lares/docs/road-ashes",
      "ha.ka.ba/lares/docs/road/rank-4j",
      "ha.ka.ba/lares/docs/road/ruling-2026-11-19-road-to-a-stable-house",
    ]) expect(homedInTheKahuWorkbench(a), a).toBe(true);
    for (const a of [
      "ha.ka.ba/lares/docs/roadmap",
      "ha.ka.ba/lares/docs/road-ashes-two",
      "ha.ka.ba/lares/docs/pono/dreamdom-roadmap",
      "ha.ka.ba/lares/docs/pono/test-recut-road",
      "ha.ka.ba/lararium/docs/road/rank-2",
    ]) expect(homedInTheKahuWorkbench(a), a).toBe(false);
  });
});
