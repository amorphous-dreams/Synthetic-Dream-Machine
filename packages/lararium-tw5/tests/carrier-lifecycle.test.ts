/**
 * carrier-lifecycle — the STAGE a governed carrier stands in, and what each stage owes.
 *
 * The lifecycle rides `tags`, the mechanism TiddlyWiki already runs, so `[tag[lifecycle/designed]]`
 * answers in the wiki and a stage RENDERS. A carrier carrying no `lifecycle/*` tag stands UNGOVERNED
 * — law, record, reference — and the gate enforces nothing new on it.
 *
 * ── THE FIXTURES DECLARE NOTHING ────────────────────────────────────────────────────────────────
 * Every carrier text below gets assembled from parts at read time and carries neither a DOCTYPE line
 * nor a bare `type` line, so this file never enters `carrierFiles` and then fails a corpus law
 * on a fixture nobody poured. The CONTROL at the foot of the suite proves it.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/otakiage
 */

import { describe, expect, test } from "vitest";

import {
  LIFECYCLE_STAGES,
  readCarrierLifecycle,
  checkCarrierLifecycle,
} from "../src/carrier-lifecycle.js";
import { normalizeMemeSource } from "../src/meme-normalize.js";
import { carrierFiles } from "../src/carrier-files.js";
import { REPO } from "./test-wiki.js";

/** A meta fence assembled at read time — the opener joins its label here, never in the source. */
function meta(lines: readonly string[]): string {
  return ["```" + "toml meta", ...lines, "```"].join("\n");
}

/** A carrier body: a meta fence, then whatever slots the case needs. */
function carrier(metaLines: readonly string[], body = ""): string {
  return `${meta(metaLines)}\n\n${body}\n`;
}

const LEANS = (...items: string[]) => ["<<~ ahu slot=`#/leans`>>", "", ...items, "", "<<~/ahu>>"].join("\n");

describe("carrier-lifecycle — the tag family carries the stage", () => {
  test("the five stages are the whole vocabulary", () => {
    expect([...LIFECYCLE_STAGES]).toEqual(["designed", "standing", "folded", "harvest", "retiring"]);
  });

  test("the stage reads off tags, never off a status key", () => {
    const src = carrier([`tags = ["api/pono/meme", "lifecycle/standing"]`]);
    expect(readCarrierLifecycle(src).stage).toBe("standing");
  });

  /**
   * THE CONTROL THAT MATTERS MOST. 669 of 726 carriers enter no lifecycle at all, and a missing tag
   * MUST read as "this carrier declines the ladder" rather than as a stage. A gate that faulted them
   * would fault the whole shelf.
   */
  test("CONTROL — an untagged carrier stands ungoverned and owes nothing", () => {
    const src = carrier([`tags = ["api/pono/meme"]`], LEANS("# a question stands. ``to=`?` ``"));
    expect(readCarrierLifecycle(src).stage).toBeNull();
    expect(checkCarrierLifecycle(src)).toEqual([]);
  });

  /** A rite names a KIND, never a rung — `talk-story` will never "advance" to standing. */
  test("CONTROL — kind/rite carries no stage and enters no rite", () => {
    const src = carrier([`tags = ["api/pono/meme", "kind/rite"]`]);
    expect(readCarrierLifecycle(src).stage).toBeNull();
    expect(readCarrierLifecycle(src).kinds).toEqual(["rite"]);
    expect(checkCarrierLifecycle(src)).toEqual([]);
  });

  test("a designed carrier may hold an open lean", () => {
    const src = carrier([`tags = ["lifecycle/designed"]`], LEANS("# the fork stands unruled. ``to=`?` ``"));
    expect(checkCarrierLifecycle(src)).toEqual([]);
  });

  test("a standing carrier may NOT hold an open lean", () => {
    const src = carrier([`tags = ["lifecycle/standing"]`], LEANS("# the fork stands unruled. ``to=`?` ``"));
    expect(checkCarrierLifecycle(src)).toEqual([
      "lifecycle/standing: an open lean ``to=`?` `` stands in #/leans — a ruling closes it, or the stage reads designed",
    ]);
  });

  /** The lean law reaches the `#/leans` slot alone; a bearing arrow in prose is not a lean. */
  test("CONTROL — an open arrow outside #/leans is not an open lean", () => {
    const src = carrier([`tags = ["lifecycle/standing"]`], "The turn hands back ``to=`?` `` and waits.");
    expect(checkCarrierLifecycle(src)).toEqual([]);
  });

  test("a folded carrier owes every content slot a fold pointer", () => {
    const body = [
      "<<~ ahu slot=`#/one`>>",
      "",
      "folded to lar:///ha.ka.ba/lares/api/pono/meme",
      "",
      "<<~/ahu>>",
      "",
      "<<~ ahu slot=`#/two`>>",
      "",
      "the argument still sits here.",
      "",
      "<<~/ahu>>",
    ].join("\n");
    expect(checkCarrierLifecycle(carrier([`tags = ["lifecycle/folded"]`], body))).toEqual([
      "lifecycle/folded: #/two carries no fold pointer — every slot names where its content went",
    ]);
  });

  test("CONTROL — a folded carrier whose every slot points is clean", () => {
    const body = [
      "<<~ ahu slot=`#/one`>>",
      "",
      "folded to lar:///ha.ka.ba/lares/api/pono/meme",
      "",
      "<<~/ahu>>",
    ].join("\n");
    expect(checkCarrierLifecycle(carrier([`tags = ["lifecycle/folded"]`], body))).toEqual([]);
  });

  test("a harvest carrier names the living bag it folds into", () => {
    expect(checkCarrierLifecycle(carrier([`tags = ["lifecycle/harvest"]`]))).toEqual([
      'lifecycle/harvest: no harvest-to — name the living bag, harvest-to = "lar:///ha.ka.ba/bags/<bag>"',
    ]);
    const named = carrier([
      `harvest-to = "lar:///ha.ka.ba/bags/lararium"`,
      `tags       = ["lifecycle/harvest"]`,
    ]);
    expect(checkCarrierLifecycle(named)).toEqual([]);
    expect(readCarrierLifecycle(named).harvestTo).toBe("lar:///ha.ka.ba/bags/lararium");
  });

  /**
   * PIN. Alpha line, no back-compat: `harvest-to` reads a QUOTED toml value alone. A bare value
   * answers null rather than a guessed string — the carrier still owes the `harvest-to` fault.
   */
  test("a bare (unquoted) harvest-to reads null — quote it or the fault stands", () => {
    const bare = carrier([
      `harvest-to = lar:///ha.ka.ba/bags/lararium`,
      `tags       = ["lifecycle/harvest"]`,
    ]);
    expect(readCarrierLifecycle(bare).harvestTo).toBeNull();
    expect(checkCarrierLifecycle(bare)).toEqual([
      'lifecycle/harvest: no harvest-to — name the living bag, harvest-to = "lar:///ha.ka.ba/bags/<bag>"',
    ]);
  });

  /** `retiring` owes ZERO INBOUND, which only the whole shelf can answer — never this reader. */
  test("CONTROL — retiring owes nothing a single file can answer", () => {
    expect(checkCarrierLifecycle(carrier([`tags = ["lifecycle/retiring"]`]))).toEqual([]);
    expect(readCarrierLifecycle(carrier([`tags = ["lifecycle/retiring"]`])).stage).toBe("retiring");
  });

  test("a carrier carrying two stages names the collision", () => {
    const src = carrier([`tags = ["lifecycle/designed", "lifecycle/standing"]`]);
    expect(checkCarrierLifecycle(src)).toEqual([
      "lifecycle: two stages stand — designed, standing; a carrier holds one",
    ]);
  });
});

describe("carrier-lifecycle — operator metadata stays unconstrained", () => {
  test("status and retain travel through normalize without a lifecycle reading", () => {
    const res = normalizeMemeSource(carrier([`status = "standing"`, `retain = true`, `tags = ["api/pono/meme"]`]));
    expect(res.flags).toEqual([]);
    expect(res.text).toContain(`status = "standing"`);
    expect(res.text).toContain(`retain = true`);
  });
});

describe("carrier-lifecycle — a domain field is not a carrier's own key", () => {
  /**
   * A CARRIER'S FIELDS RIDE THE TOP-LEVEL BLOCK ALONE. `open-phases.mem` describes two authority
   * modes in a `[[authority-modes]]` array-of-tables and gives each one a `status` of its own.
   * Domain fields sit outside the carrier lifecycle reader's scope.
   */
  test("a `status` beneath a [table] header belongs to the table, never to the carrier", () => {
    const src = carrier([
      `tags = ["api/pono/meme"]`,
      ``,
      `[[authority-modes]]`,
      `mode   = "keyhive"`,
      `status = "stub — pending encrypted group sync"`,
    ]);
    expect(normalizeMemeSource(src).flags).toEqual([]);
  });
});

describe("carrier-lifecycle — the root meta rides the body, never a meta above STX", () => {
  /**
   * PIN. A meta fence ABOVE STX is the frame verdict's own tear (`meta-before-stx`), never the
   * carrier's root — the real root meta stands after STX and is the one `harvest-to` answers from.
   */
  test("a meta block above STX never answers for the carrier — the root after STX does", () => {
    const STX = `<<^ code=\`&#x0002;\`>>`;
    const src = [
      "```toml meta",
      `harvest-to = "wrong"`,
      "```",
      "",
      STX,
      "",
      "```toml meta",
      `harvest-to = "right"`,
      `tags       = ["lifecycle/harvest"]`,
      "```",
      "",
    ].join("\n");
    expect(readCarrierLifecycle(src).harvestTo).toBe("right");
  });
});

describe("carrier-lifecycle — the fixtures declare nothing", () => {
  /** A fixture that DECLARES is a carrier to every sweep, gate and normalize run in the tree. */
  test("CONTROL — this suite is not itself corpus", () => {
    expect(carrierFiles(REPO).some((f) => f.includes("carrier-lifecycle.test"))).toBe(false);
  });
});
