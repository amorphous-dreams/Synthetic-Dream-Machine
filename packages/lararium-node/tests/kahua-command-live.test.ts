/**
 * kahua-command-live — the `lares kahua` store-door tiddlers over a really founded face: the founding pinned the stage in the
 * face's signed log, and every boot adopts that pin (no tiddler pins it again); a direct act stands no island, so a lift refuses `lokahi-cap-unread`; on a
 * standing vessel's reactor the island's cap answer gates apart from the grant; the root's grant lifts and withdraws.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KAHUA_BAG } from "@lararium/mesh/wiki-recipe";
import { emptyLarDoc, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { kahuaMemeDigest } from "@lararium/mesh/kahua-staged";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { PERSONA_MEMBERSHIP_PREFIX } from "@lararium/mesh/lar-uris";
import { runFoundTheFace } from "../src/index.js";
import { ownedStore } from "../src/owned-store.js";
import { STORE_DOOR_VERBS, storeDoorDirect, storeDoorReactors } from "../src/store-door-verbs.js";
import { larBootstrapPath, larSealHome } from "../src/vessel-paths.js";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { direct } from "./direct-store.js";
import { foundDirect, openTestCustody, seatSeedCharter } from "./found-route.js";
import { readSocialBootstrap } from "../src/social-bootstrap.js";

/** THE HAND THE CLI OPENS: pass-through to sealed custody, or (per test) a custody holding the device atom alone. */
const hand = vi.hoisted(() => ({ mode: "custody" as "custody" | "atom-only" | "atom-hand", reads: 0 }));
vi.mock("../src/node-vessel-identity.js", async (original) => {
  const real = await original<typeof import("../src/node-vessel-identity.js")>();
  return { ...real, loadPersonaGroupRootSeed: async (index?: number) => {
    hand.reads++;
    if (hand.mode === "atom-only") throw new Error("[persona-vault] this custody holds the device atom alone");
    if (hand.mode === "atom-hand") return new Uint8Array(32).fill(0x5a);
    return real.loadPersonaGroupRootSeed(index);
  } };
});

const ROOT = join(tmpdir(), `lar-kahua-live-${Date.now()}`);
const storage = join(ROOT, "hearth", "vessel"), genesis = join(ROOT, "genesis");
const BUILT_GENESIS = join(new URL("../", import.meta.url).pathname, "..", "..", "genesis");
afterAll(() => { try { rmSync(ROOT, { recursive: true, force: true }); } catch { /* best effort */ } });

let group = "";
const tid = (verb: Parameters<typeof storeDoorDirect>[0], args: Record<string, unknown>) =>
  withLarRoot(ROOT, async () => { await openTestCustody(); return storeDoorDirect(verb, args, { sealHome: larSealHome(), storageDir: storage }); });

beforeAll(async () => {
  mkdirSync(storage, { recursive: true });
  mkdirSync(genesis, { recursive: true });
  cpSync(BUILT_GENESIS, genesis, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
  await withLarRoot(ROOT, () => foundDirect({ storageDir: storage, genesisDir: genesis }));
  await withLarRoot(ROOT, () => seatSeedCharter({ name: "vessel-kahua" }));
  await withLarRoot(ROOT, () => direct(runFoundTheFace)({ storageDir: storage, genesisDir: genesis }));
  await withLarRoot(ROOT, async () => {
    const packed = ({ tiddlers: readSocialBootstrap(larBootstrapPath()) }) as { tiddlers: Record<string, { text?: string }> };
    group = Object.entries(packed.tiddlers).find(([title]) => title.startsWith(`${PERSONA_MEMBERSHIP_PREFIX}/`))![1].text!;
    const bags = personaSiblingBagIds(personaBagIdFor(group))!;
    const catalogUrl = await ownedStore(storage, async (repo) => {
      const catalog = repo.create<LarDoc>({ tiddlers: {
        [bags.persona]: { tiddler: { title: bags.persona, text: packed.tiddlers[bags.persona]!.text } },
        [bags.intents]: { tiddler: { title: bags.intents, text: packed.tiddlers[bags.intents]!.text } },
      } } as unknown as LarDoc);
      await repo.flush([catalog.documentId]);
      return catalog.url as string;
    });
    writeFileSync(join(storage, "catalog-url"), catalogUrl, "utf8");
  });
}, 240_000);


/** A standing vessel's face tiddler: its island answers the cap; the session wears face h0; its local canon holds `staged`. */
const standing = (verb: Parameters<typeof storeDoorDirect>[0], args: Record<string, unknown>, held: boolean, staged: ReadonlyArray<{ title: string; text: string }> = STAGED) =>
  withLarRoot(ROOT, async () => {
    await openTestCustody();
    return ownedStore(storage, async (repo) => {
      const catalogUrl = readFileSync(join(storage, "catalog-url"), "utf8").trim();
      // THE FACE'S LOCAL CANON bags/daemon-<F> as the standing vessel opens it: the tiddlers a lift names stand staged there.
      const canon = repo.create<LarDoc>(emptyLarDoc());
      canon.change((d) => { for (const r of staged) d.tiddlers[r.title] = storedLarRecord(r.title, { text: r.text }, "put"); });
      const reactors = storeDoorReactors({ storageDir: storage, sealHome: larSealHome(), repo, catalogUrl, faceCanon: async () => canon,
        askIsland: async (asked) => (asked === "kahua-cap" ? { verb: asked, held, ...(held ? {} : { reason: "not a member" }) } : {}) });
      return reactors[verb](args, { worn: { ordinal: 0, presenter: `0x${"b1".repeat(32)}` } } as never) as Promise<Record<string, unknown>>;
    });
  });
/** A face's stage read on a standing vessel whose daemon mount stands at `mount`: the store door names the mount honestly. */
const readUnderMount = (face: number, mount: number) =>
  withLarRoot(ROOT, async () => {
    await openTestCustody();
    return ownedStore(storage, async (repo) => {
      const catalogUrl = readFileSync(join(storage, "catalog-url"), "utf8").trim();
      const reactors = storeDoorReactors({ storageDir: storage, sealHome: larSealHome(), repo, catalogUrl, mountFace: () => mount });
      // The CLI's `--face N` rides a session wearing face N: the face tiddler reads as that face.
      return reactors["kahua-read"]({ face }, { worn: { ordinal: face, presenter: `0x${"b1".repeat(32)}` } } as never) as Promise<Record<string, unknown>>;
    });
  });
/** A stage read on a standing vessel that proved `lit` faces lit, each under its relation: the composition's own proof. */
const readProvedLit = (face: number, mount: number, lit: Readonly<Record<number, string>>) =>
  withLarRoot(ROOT, async () => {
    await openTestCustody();
    return ownedStore(storage, async (repo) => {
      const catalogUrl = readFileSync(join(storage, "catalog-url"), "utf8").trim();
      const reactors = storeDoorReactors({ storageDir: storage, sealHome: larSealHome(), repo, catalogUrl, mountFace: () => mount,
        composedRelation: (ordinal: number) => lit[ordinal] ?? null });
      return reactors["kahua-read"]({ face }, { worn: { ordinal: face, presenter: `0x${"b1".repeat(32)}` } } as never) as Promise<Record<string, unknown>>;
    });
  });
const src = [{ title: "daemon/note", revision: "r1" }];
const STAGED = [{ title: "note", text: "x" }, { title: "seat", text: "x" }];
const X = kahuaMemeDigest({ text: "x", fields: {} });

describe("lares kahua over a founded face", () => {
  test("RED: the founding pinned the stage and no tiddler pins it again: the store door carries no `kahua-mint`, and the catalog holds no bags/kahua tiddler; CONTROL: a list reads the founded face's stage", async () => {
    expect((STORE_DOOR_VERBS as readonly string[]).includes("kahua-mint")).toBe(false);
    const registered = await ownedStore(storage, async (repo) => {
      const catalog = (await repo.find<LarDoc>(readFileSync(join(storage, "catalog-url"), "utf8").trim() as never)).doc()!;
      return tiddlerText(catalog.tiddlers[KAHUA_BAG]);
    });
    expect(registered).toBeNull();
    expect(await tid("kahua-read", { action: "list" })).toMatchObject({ items: [] });
  }, 240_000);

  test("RED: a face's stage read under `--face N` reads that face's own stage and names the daemon mount as `mount`, with `mounted` true only for the mount's own face; it never says the vessel wears a face", async () => {
    const own = await readUnderMount(0, 0);
    expect(own).toMatchObject({ mount: 0, mounted: true });
    expect(own).not.toHaveProperty("worn");
    const other = await readUnderMount(0, 1);
    expect(other).toMatchObject({ mount: 1, mounted: false });
    expect(Array.isArray(other["items"])).toBe(true);
    expect(other).not.toHaveProperty("worn");
  }, 240_000);

  test("RED: a lit face whose stage read refuses (a non-worn face the fold cannot load) still names the relation the composition proved it under, its stage marked unread with the cause; CONTROL: a face the composition never proved lit refuses as before", async () => {
    const relation = "0b5e7c1a-2d3f-4a5b-8c6d-7e8f9a0b1c2d";
    // h1 stands lit beside the worn h0 under `relation`, and this custody holds no anchors for it: the fold refuses face-not-held.
    const lit = await readProvedLit(1, 0, { 1: relation });
    expect(lit).toMatchObject({ relation, items: [], stage: "unread", mount: 0, mounted: false });
    expect(String(lit["unread"])).toMatch(/face-not-held/);
    expect(JSON.stringify(await readProvedLit(1, 0, {}))).toMatch(/face-not-held/);
    expect(await readProvedLit(1, 0, {})).not.toHaveProperty("relation");
  }, 240_000);

  test("RED: a direct lift opens no local canon and refuses unstaged; a standing vessel's lift of an unstaged tiddler refuses; a face holding no cap refuses; CONTROL: held, the root lifts a staged tiddler, lists and withdraws", async () => {
    expect(JSON.stringify(await tid("kahua-lift", { title: "note", digest: X, taint: [], sources: src }))).toMatch(/kahua-lift-unstaged/);
    expect(JSON.stringify(await standing("kahua-lift", { title: "note", digest: X, taint: [], sources: src }, true, []))).toMatch(/kahua-lift-unstaged/);
    expect(JSON.stringify(await standing("kahua-lift", { title: "note", digest: X, taint: [], sources: src }, false))).toMatch(/lokahi-cap-absent/);
    expect(JSON.stringify(await standing("kahua-lift", { title: "note", digest: X, sources: src }, true))).toMatch(/taint/);
    const lifted = await standing("kahua-lift", { title: "note", digest: X, taint: [], sources: src }, true) as { cid: string };
    expect(lifted.cid).toMatch(/^[0-9a-f]{64}$/);
    const listed = await tid("kahua-read", {}) as { items: Array<{ title: string }>; relation: unknown };
    expect(listed.items.map((i) => i.title)).toEqual(["note"]);
    // The list names the face relation its private folders carry, read off the verified log (null where none pins).
    expect(listed.relation === null || /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(String(listed.relation))).toBe(true);
    expect(Object.hasOwn(listed, "relation")).toBe(true);
    await standing("kahua-withdraw", { target: lifted.cid }, true);
    expect(((await tid("kahua-read", {})) as { items: unknown[] }).items).toEqual([]);
    const got = await tid("kahua-read", { action: "get", title: "note", history: true }) as { item: unknown; history: Array<{ withdrawn: boolean }> };
    expect(got.item).toBeNull();
    expect(got.history).toMatchObject([{ withdrawn: true }]);
  }, 240_000);

  test("RED: the CLI re-reads sealed custody on every lift, and a hand holding only the atom (an AI seat) refuses operator-grant-absent; CONTROL: the root's custody lifts", async () => {
    try {
      hand.mode = "atom-only"; hand.reads = 0;
      expect(JSON.stringify(await standing("kahua-lift", { title: "seat", digest: X, taint: [], sources: src }, true))).toMatch(/operator-grant-absent/);
      hand.mode = "atom-hand";
      expect(JSON.stringify(await standing("kahua-lift", { title: "seat", digest: X, taint: [], sources: src }, true))).toMatch(/operator-grant-absent/);
      expect(hand.reads).toBe(2);
      expect(((await tid("kahua-read", { action: "get", title: "seat" })) as { item: unknown }).item).toBeNull();
      hand.mode = "custody";
      expect(await standing("kahua-lift", { title: "seat", digest: X, taint: [], sources: src }, true)).toMatchObject({ cid: expect.stringMatching(/^[0-9a-f]{64}$/) });
      expect(hand.reads).toBe(3);
    } finally { hand.mode = "custody"; }
  }, 240_000);

  test("CONTROL: a proposal issues under the atom with no grant in play", async () => {
    const proposed = await tid("kahua-propose", { proposals: [{ title: "idea", revision: "r1", text: "body", taint: [] }] }) as { id: string };
    expect(proposed.id).toMatch(/^[0-9a-f]{64}$/);
  }, 240_000);
});
