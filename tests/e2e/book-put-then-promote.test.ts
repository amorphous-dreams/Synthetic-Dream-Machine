/**
 * book-put-then-promote.test.ts — a book its keeper minted takes a put and promotes it, with no wiki opened between.
 *
 * The walk `tools/mesh-scenarios.sh meme` rides on its first hearth, on one staged vessel:
 *
 *   put title=<book>:lar:/// create=true  →  put title=lar://<book>/…  →  act MOVE <uri> --from <book working> --to <book canon>
 *
 *   B1 RED      the put's own answer names the layer it rested in, and a MOVE from THAT layer carries the family.
 *   B2 CONTROL  the canon read says the author's words under the hash of canon's own file. The lines that named the working layer's hands stay
 *               behind, so the put's hash names other bytes.
 */
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { describe, test, expect, beforeAll, afterAll, vi } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { stagedTarget, targetInstance, wikiCanonBagDir, wikiWorkspaceDir, type LarInstance } from "../harness/instance.js";

const BOOK    = "put-promote-book";
const URI     = "lar:///t.witness.npc/inventory";
const MEME = [
  "<<^ code=`&#x0001;` from=`?` to=`" + URI + "`>>", "<<^ code=`&#x0002;`>>", "",
  "```toml meta", 'uri-path = "t.witness.npc/inventory"', 'bag = "backpack: rope, lantern"', "```", "",
  "<<~ ahu slot=`#/a`>>", "", "! a", "", "<<~/ahu>>", "",
  "<<^ code=`&#x0003;`>>", "", "<<^ code=`&#x0004;` to=`?`>>", "",
].join("\n");

let lar: LarInstance;

beforeAll(async () => { lar = await targetInstance(); });
afterAll(async () => {
  await lar.stop();
  if (lar.mode === "staged") rmSync(lar.root, { recursive: true, force: true });
});

describe.skipIf(!stagedTarget)("a minted book takes a put and promotes it", () => {
  test("B1 RED the put rests in the book's working layer and a MOVE from there carries the family; B2 CONTROL canon answers the author's words under its own file's hash", async () => {
    const minted = await lar.cli(["put", `title=${BOOK}:lar:///`, "create=true", "json=true"]);
    expect(minted.json?.["ok"], `mint refused: ${JSON.stringify(minted.json)}`).toBe(true);
    const id = String((minted.json?.["data"] as { slug?: unknown }).slug), WORKING = `lar:///ha.ka.ba/wikis/${id}/working`, CANON = `lar:///ha.ka.ba/bags/${id}`;

    const file = join(lar.root, "npc.mem");
    writeFileSync(file, MEME);
    const put = await lar.cli(["put", `title=${wikiTitle(BOOK, URI)}`, `file=${file}`, "json=true"]);
    expect(put.json?.["ok"], `put refused: ${JSON.stringify(put.json)}`).toBe(true);
    const putData = put.json?.["data"] as { bag?: string } | undefined;
    expect(putData?.bag, `the put names its layer: ${JSON.stringify(put.json)}`).toBe(WORKING);

    const moved = await lar.cli(["lar:///carriage.bag.moves", `title=${URI}`, `from=${WORKING}`, `to=${CANON}`, "yes=true", "json=true"]);
    expect(moved.json?.["ok"], `MOVE refused: ${JSON.stringify(moved.json)}`).toBe(true);
    expect(Number((moved.json?.["data"] as { moved?: unknown } | undefined)?.moved ?? 0)).toBeGreaterThan(0);
    expect(String((moved.json?.["data"] as { audit?: unknown } | undefined)?.audit)).toMatch(/^lar:\/\/\/ha\.ka\.ba\/vessel\/answers\/outcomes\/\S+$/);
    // THE DISK FOLLOWS THE MOVE: the carrier leaves the working mirror and stands in the book's canon mirror.
    const mirrors = (): boolean[] => [wikiCanonBagDir(lar.root, BOOK), wikiWorkspaceDir(lar.root, BOOK)].map((dir) => existsSync(join(dir, "t.witness.npc/inventory.mem")));
    await vi.waitFor(() => expect(mirrors()).toEqual([true, false]), { timeout: 45_000, interval: 500 });

    // A CONTAINER NAMES A RECIPE, AND A BAG RIDES AS ONE LAYER OF IT (7e3bb452b): the canon read names the book's recipe beside its bag.
    const got = await lar.cli(["get", `title=${wikiTitle(BOOK, URI)}`, `bag=${BOOK}`, "meme=true", "mu=!0", "json=true"]);
    expect(got.json?.["ok"], `canon read refused: ${JSON.stringify(got.json)}`).toBe(true);
    const meme = (got.json?.["data"] as { meme?: { canonicalHash?: string; text?: string } } | undefined)?.meme;
    expect(meme?.text).toContain("backpack: rope, lantern");
    expect(meme?.text).not.toMatch(/^(creator|modifier)\s*=/m);
    const canonFile = readFileSync(join(wikiCanonBagDir(lar.root, BOOK), "t.witness.npc/inventory.mem"));
    expect(meme?.canonicalHash?.replace(/^sha256[:-]/, "")).toBe(createHash("sha256").update(canonFile).digest("hex"));
  });
});
