/**
 * keep-house-only — THE KEEP CUTS HOUSE-ONLY CONTENT (K2). A sourced wiki's one workspace folder rests beside the canon
 * source; where that folder rests inside the checkout, git already holds it, so a KEEP leaves it out and names it under the
 * manifest's `elsewhere`. The rule reads where each mirror rests, never a slug list; a plain export keeps carrying it.
 *
 *   H1  a keep over a house whose sourced working layer rests in the checkout (`<checkout>/wikis/lares`) carries none of its files
 *       and names it under `elsewhere` (its slug, its working bag, the checkout-relative place); every house-only class rides whole;
 *   H2  the same working layer resting OUTSIDE the checkout (a house with no checkout beside its canon) still rides the keep, and
 *       `elsewhere` names nothing;
 *   H3  a plain export (no keep) over the checkout's workspace carries it as before, and names no `elsewhere`.
 */
import { checkHouseTeardown } from "./support/check-house-teardown.js";
import { plantKeptSeat } from "./support/kept-seat.js";
import { closeScratch, openScratch, type Scratch } from "../../lararium-node/tests/support/scratch-fixture.js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { repoRoot } from "@lararium/mesh/node";
import { houseExport, type BundleDoors } from "../src/commands/house-bundle.js";
import { verifyBundle } from "../src/bundle-manifest.js";

// A restore opens the keep seat at the remote cost (`support/kept-seat.ts`): a case takes seconds, not milliseconds.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const F1 = "11111111-1111-4111-8111-111111111111";
const tid = (title: string, text: string): string => `title: ${title}\ntype: text/vnd.tiddlywiki\n\n${text}\n`;
let house: Scratch;
let root: string, out: string;
const put = (rel: string, text: string): void => { const p = join(root, ...rel.split("/")); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };

/** A sourced working layer resting in the checkout's `wikis/` dir: the suite plants its own (a clean clone holds none, since
 *  every canon carrier rests in `bags/`) under a slug no other run names, and takes it away after. It holds one file, so an
 *  export has something to show. */
const checkoutWikis = join(repoRoot, "wikis");
// A clean clone holds no wikis/; the fixture leaves the checkout as it found it.
const wikisStood = existsSync(checkoutWikis);
const SOURCED = `keep-house-only-${process.pid}`;
beforeAll(() => {
  const at = join(checkoutWikis, SOURCED, "ha.ka.ba", SOURCED);
  mkdirSync(at, { recursive: true });
  writeFileSync(join(at, "page.tid"), `title: lar:///ha.ka.ba/${SOURCED}/page\ntype: text/vnd.tiddlywiki\n\na page the checkout holds\n`);
});
afterAll(() => { rmSync(wikisStood ? join(checkoutWikis, SOURCED) : checkoutWikis, { recursive: true, force: true }); });

function doors(canonWikis: string): BundleDoors {
  const no = async (): Promise<never> => { throw new Error("no import here"); };
  return {
    census: async () => ({ clean: true, items: [], unanswered: [] }),
    faces: async () => [{ handleIndex: 0, petname: "steward", relation: F1, handle: null, seat: false, chair: null, kahua: [] }],
    tempConsented: () => [],
    rename: no, declareHandle: no, standSeat: no, ingest: no, mintBag: no, kahuaLift: no,
    heldSlugs: async () => new Set<string>(),
    canonWikis: () => canonWikis,
    sourced: (slug) => slug === SOURCED,
  };
}

beforeEach(async () => {
  house = openScratch({ gitConfig: "private" });
  root = house.root;
  writeFileSync(join(root, ".lar-test-scratch"), "keep house-only suite\n");
  await plantKeptSeat(root);
  out = join(root, "workspaces", "backup", "house");
  mkdirSync(dirname(out), { recursive: true });
  // House-only classes: the face's daemon working layer, its kahua stage, a user wiki's working layer, a minted bag.
  put("faces/steward/wikis/daemon/ha.ka.ba/kahua/memory/heron.tid", tid("lar:///ha.ka.ba/kahua/memory/heron", "remember the heron"));
  put("faces/steward/bags/kahua/ha.ka.ba/kahua/memory/heron.tid", tid("lar:///ha.ka.ba/kahua/memory/heron", "remember the heron"));
  put("realms/notes/wikis/notes/ha.ka.ba/notes/pond.tid", tid("lar:///ha.ka.ba/notes/pond", "the pond at dusk"));
  put("realms/garden/bags/garden/ha.ka.ba/garden/rose.tid", tid("lar:///ha.ka.ba/garden/rose", "a rose"));
});
afterEach(() => { closeScratch(house); });

const workspace = (): string => join(root, "workspaces", "backup");
const houseOnly = ["faces/f0/working/ha.ka.ba/kahua/memory/heron.tid", "faces/f0/kahua/ha.ka.ba/kahua/memory/heron.tid", "wikis/notes/working/ha.ka.ba/notes/pond.tid", "bags/garden/ha.ka.ba/garden/rose.tid"];

checkHouseTeardown();

describe("the keep cuts house-only content", () => {
  test("H1 RED: a keep leaves a working layer resting in the checkout out and names it under `elsewhere`; CONTROL: every house-only class rides whole", async () => {
    expect(existsSync(join(checkoutWikis, SOURCED))).toBe(true);
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: doors(checkoutWikis), workspace: workspace(), houseOnly: true });
    expect(manifest.files.filter((f) => f.path.startsWith(`wikis/${SOURCED}/`))).toEqual([]);
    expect(manifest.elsewhere).toEqual([{ slug: SOURCED, layer: "wiki-working", bag: `lar:///ha.ka.ba/wikis/${SOURCED}/working`, holder: "checkout", path: relative(repoRoot, join(checkoutWikis, SOURCED)).split("\\").join("/") }]);
    for (const p of houseOnly) expect(manifest.files.map((f) => f.path)).toContain(p);
    expect(verifyBundle(out).manifest.elsewhere).toEqual(manifest.elsewhere);
  });

  test("H2 RED-CONTROL: the same working layer resting outside the checkout still rides the keep, and `elsewhere` names nothing", async () => {
    const outside = join(root, "canon", "wikis");
    put(`canon/wikis/${SOURCED}/ha.ka.ba/x/page.tid`, tid("lar:///ha.ka.ba/x/page", "a page"));
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: doors(outside), workspace: workspace(), houseOnly: true });
    expect(manifest.files.map((f) => f.path)).toContain(`wikis/${SOURCED}/working/ha.ka.ba/x/page.tid`);
    expect(manifest.elsewhere ?? []).toEqual([]);
  });

  test("H3 CONTROL: a plain export carries the checkout's workspace as before and names no `elsewhere`", async () => {
    const plain = join(mkdtempSync(join(tmpdir(), "lar-keep-plain-out-")), "bundle");
    try {
      const { manifest } = await houseExport(plain, { acceptOmissions: false, doors: doors(checkoutWikis) });
      expect(manifest.files.some((f) => f.path.startsWith(`wikis/${SOURCED}/working/`))).toBe(true);
      expect(manifest.elsewhere).toBeUndefined();
    } finally { rmSync(dirname(plain), { recursive: true, force: true }); }
  });
});
