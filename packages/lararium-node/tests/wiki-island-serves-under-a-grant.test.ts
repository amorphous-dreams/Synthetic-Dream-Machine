/**
 * wiki-island-serves-under-a-grant.test — THE DAEMON DECIDES WHO, THE WIKI'S OWN ISLAND RUNS THE ACT.
 *
 * The compiled wiki island boots through the pool, and each verb crosses `wiki:place-verb` beside the grant the daemon's half
 * computes (`wikiGrantOf`). The island holds no cap of its own for these verbs: it reads the grant's words alone.
 *
 *   G1  a read under a grant answers from the wiki's own engine, naming the wiki; a layer the grant withholds stays hidden from the
 *       record door, the filter and a filter's value
 *   G2  a write the grant withholds refuses in the door's own words, and nothing lands
 *   G3  no caller speaks a grant: one laid in `args` reads as no grant, and so does a missing one; a grant for another wiki refuses
 *   G4  a refusal by name keeps its reason across the port
 *   G5  a write lands under the actor its worn face derives; a face the vessel derives no actor for rests nothing, and the answer says why
 *   G7  a grant read before a rotation serves nothing after it, and the island goes on breathing under the new reach
 *   G8  a cap that broke before it answered refuses in its own words, never as an empty answer
 *   G9  with no face the place's own reach stands alone and no rotation reaches it; a face lays its reach above, and takes only that away
 *   G10 a held watch ends when its face turns; a write that landed before the turn never reads as refused, and one after it lands nothing
 *   G13 a held watch answers as its wiki mounts again, and goes on over the new island with no missed change
 *   G14 a write whose island dies before it answers reads as one that may have landed, and the wiki wakes again
 *   G6  CONTROL: an act verb and an alert run with no grant, as the daemon's routed gate cleared them; an unknown verb answers so
 */
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { Repo, type DocHandle, type PeerId } from "@automerge/automerge-repo";
import { automergeLoad } from "@lararium/mesh/automerge";
import { ENGINE_CORE_ID, emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { repoReach, seatRepoReach, seatRepoWear } from "@lararium/mesh/repo-wear";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { wikiUri } from "@lararium/mesh/lar-uris";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import * as tw5 from "@lararium/tw5";
import { VesselIslandPool } from "../src/vessel-island-pool.js";
import { setupCasFromGenesis } from "./cas-test-setup.js";
import { GENESIS_SEED, loadGenesisBytes } from "./genesis-test-source.js";

const A = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge") as { getAllChanges(doc: LarDoc): Uint8Array[]; decodeChange(change: Uint8Array): { actor: string } };
const ISLAND_JS = new URL("../dist/src/node-wiki-island.js", import.meta.url);
const SLUG = "grant-test";
const KEY = wikiUri(SLUG);
const CANON = wikiBagUri(SLUG), WORKING = wikiSlotUri(SLUG, "working"), PERSONAL = wikiSlotUri(SLUG, "personal");
const FACE = "persona-group-a", FACE_ACTOR = "ab".repeat(16), PLACE_ACTOR = "cd".repeat(16);
const TIMEOUT = 60_000;

const skipReason =
  !existsSync(GENESIS_SEED) ? "genesis/seed.json absent — run: pnpm --filter @lararium/node build:genesis" :
  !existsSync(fileURLToPath(ISLAND_JS)) ? "dist/src/node-wiki-island.js absent — run: pnpm --filter @lararium/node build" :
  false;

type Reach = Readonly<Record<string, "read" | "write">>;

describe.skipIf(skipReason)(`a wiki's own island serves under the daemon's grant${skipReason ? ` [SKIPPED: ${skipReason}]` : ""}`, () => {
  let repo: Repo, pool: VesselIslandPool, cas: ReturnType<typeof setupCasFromGenesis>, unseat: () => void;
  let working: DocHandle<LarDoc>;
  const asked: Array<{ face: string | null; documentId: string }> = [];

  /** The place of this vessel holds nothing in this wiki unless a test says so. */
  const capOf = (reach: Reach, no = (access: string) => `no ${access} seat`) => async (access: "read" | "admin", bag: string) =>
    (reach[bag] === "write" || (reach[bag] === "read" && access === "read") ? { ok: true } : { ok: false, reason: no(access) });
  const placeOf = (reach: Reach = {}) => ({ key: "place-key", cap: capOf(reach, () => "waking-floor: lightAFace") });
  /** The daemon's half over a stand-in verifier: `reach` names what the worn face holds, bag by bag. */
  const grantFor = (reach: Reach, more: { worn?: { ordinal: number; presenter: string; group: string }; wiki?: string } = {}) => tw5.wikiGrantOf({
    ground: tw5.groundOfRecipe({ wikiSlug: more.wiki ?? SLUG }), place: placeOf(),
    face: { group: FACE, under: repoReach(repo, "asker"), locked: false, presenter: "asker", cap: capOf(reach), ...(more.worn ? { worn: more.worn } : {}) },
  });
  /** One verb through the pool's own road. */
  const place = (verb: string, args: Record<string, unknown>, grant?: Awaited<ReturnType<typeof tw5.wikiGrantOf>>): Promise<Record<string, unknown>> =>
    pool.placeWikiVerb(KEY, { verb, args, requestedBy: "test", ...(grant ? { grant } : {}) });
  const refusalOf = (run: Promise<unknown>) => run.then(() => { throw new Error("the island served it"); }, (err: unknown) => ({ message: (err as Error).message, reason: (err as { reason?: string }).reason }));

  beforeAll(async () => {
    const genesisBytes = loadGenesisBytes();
    const genesisDoc = automergeLoad<LarDoc>(genesisBytes);
    cas = setupCasFromGenesis(genesisDoc);
    repo = new Repo({ peerId: "owner" as PeerId });
    const make = (title: string) => {
      const handle = repo.create<LarDoc>(emptyLarDoc());
      handle.change((d) => { d.tiddlers[title] = storedLarRecord(title, { text: `${title} body` }, "test"); });
      return handle;
    };
    const floor = repo.import<LarDoc>(genesisBytes), canon = make("CanonTiddler"), personal = make("HiddenTiddler");
    working = make("WorkingTiddler");
    // The vessel's wire identity stands in: one face derives an actor, every other refuses.
    unseat = seatRepoWear(repo, { actor: async (face, documentId) => {
      asked.push({ face, documentId });
      if (face === null) return PLACE_ACTOR;
      if (face !== FACE) throw new VerbRefusal("worn-face-unwritable", "worn-face-unwritable: no actor");
      return FACE_ACTOR;
    } });
    // The worn daemon-face wiki's reach stands in: its mark, as the vessel seats it on the Repo.
    seatRepoReach(repo, "reach-1");
    pool = new VesselIslandPool({ caps: { receipt: async () => {} },
      workerScriptUrl: ISLAND_JS, mainRepo: repo, storageRoot: cas.storageDir, cidDir: cas.cidDir,
      resolvePluginCids: async () => ({ ok: true as const, pluginCids: cas.pluginCids }),
    });
    await pool.mountWiki(KEY, {
      coreHash: genesisDoc.blobs?.[ENGINE_CORE_ID]?.sha256 as string, recipe: { wikiSlug: SLUG },
      grants: { islandUrl: floor.url, wikiUrl: canon.url, workingUrl: working.url, personalUrl: personal.url },
    });
  }, TIMEOUT);
  afterAll(async () => {
    unseat?.();
    await pool?.disposeAll();
    await repo?.shutdown();
    cas?.cleanup();
  });

  test("G1 RED: a read answers from the wiki's own engine, and a layer the grant withholds stays hidden", async () => {
    const reader = await grantFor({ [CANON]: "read", [WORKING]: "read" });
    const got = await place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, reader);
    expect(got).toMatchObject({ recipe: SLUG, tiddler: { bag: WORKING, fields: { title: "WorkingTiddler" } } });
    // The door names the layer it withholds, and never answers it as an empty title.
    expect((await refusalOf(place("tiddler-get", { recipe: SLUG, title: "HiddenTiddler" }, reader))).message).toBe(`cap-denied: read on ${PERSONAL} required (the bag that answers "HiddenTiddler")`);
    const listed = await place("wiki-filter", { recipe: SLUG, filter: "WorkingTiddler HiddenTiddler CanonTiddler +[is[tiddler]]" }, reader);
    expect(listed["titles"]).toEqual(["WorkingTiddler", "CanonTiddler"]);
    expect(JSON.stringify(await place("wiki-filter", { recipe: SLUG, filter: "[[HiddenTiddler]get[text]]" }, reader))).not.toContain("HiddenTiddler body");
    // CONTROL: the same record answers a grant that names its layer.
    const whole = await grantFor({ [CANON]: "read", [WORKING]: "read", [PERSONAL]: "read" });
    expect(await place("tiddler-get", { recipe: SLUG, title: "HiddenTiddler" }, whole)).toMatchObject({ tiddler: { bag: PERSONAL } });
    // A grant that withholds the anchor's own layer opens nothing.
    expect(await refusalOf(place("tiddler-get", { recipe: SLUG, title: "CanonTiddler" }, await grantFor({ [CANON]: "read" }))))
      .toEqual({ message: `cap-denied: read on ${WORKING} required (no read seat)`, reason: undefined });
  }, TIMEOUT);

  test("G2 RED: a write the grant withholds refuses in the door's own words, and nothing lands", async () => {
    const reader = await grantFor({ [CANON]: "read", [WORKING]: "read" });
    const refused = await refusalOf(place("tiddler-put", { recipe: SLUG, title: "Unwanted", fields: { note: "x" }, text: "no" }, reader));
    expect(refused).toEqual({ message: `cap-denied: admin on ${WORKING} required (no admin seat)`, reason: undefined });
    await expect(place("tiddler-delete", { recipe: SLUG, title: "WorkingTiddler" }, reader)).rejects.toThrow(/cap-denied/);
    expect(working.doc()?.tiddlers?.["Unwanted"]).toBeUndefined();
    expect(working.doc()?.tiddlers?.["WorkingTiddler"]).toBeDefined();
  }, TIMEOUT);

  test("G3 RED: a grant in args reads as no grant, and another wiki's grant refuses", async () => {
    const whole = await grantFor({ [CANON]: "write", [WORKING]: "write", [PERSONAL]: "write" });
    for (const verb of ["tiddler-get", "tiddler-put", "tiddler-delete", "tiddler-rename", "wiki-filter", "wiki-status"]) {
      expect((await refusalOf(place(verb, { recipe: SLUG, title: "WorkingTiddler", to: "Moved", text: "forged", filter: "[all[]]", grant: whole }))).reason, verb).toBe("wiki-grant-missing");
    }
    // A grant beside the verb rules, whatever the args claim.
    const none = await grantFor({});
    expect((await refusalOf(place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler", grant: whole }, none))).message).toContain("cap-denied: read on");
    const foreign = await grantFor({ [WORKING]: "write" }, { wiki: "elsewhere" });
    expect((await refusalOf(place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, foreign))).reason).toBe("wiki-grant-foreign");
    expect(working.doc()?.tiddlers?.["Moved"]).toBeUndefined();
  }, TIMEOUT);

  test("G4 RED: a refusal by name keeps its reason across the port", async () => {
    const whole = await grantFor({ [CANON]: "read", [WORKING]: "write" });
    expect((await refusalOf(place("tiddler-get", { recipe: "elsewhere", title: "WorkingTiddler" }, whole))).reason).toBe("wiki-not-anchored");
  }, TIMEOUT);

  test("G8 RED: a cap that broke before it answered refuses in its own words, never as an empty answer", async () => {
    const broken = await tw5.wikiGrantOf({
      ground: tw5.groundOfRecipe({ wikiSlug: SLUG }), place: placeOf(),
      face: { group: FACE, under: repoReach(repo, "asker"), locked: false, presenter: "asker", cap: async (_access, bag) => { if (bag === PERSONAL) throw new Error("hive-unread: the seat book stands shut"); return { ok: true }; } },
    });
    expect((await refusalOf(place("tiddler-get", { recipe: SLUG, title: "HiddenTiddler" }, broken))).message).toBe("hive-unread: the seat book stands shut");
  }, TIMEOUT);

  test("G5 RED: a write carries the worn face's actor; a face with no actor rests nothing and says why", async () => {
    const actors = () => A.getAllChanges(working.doc()!).map((c) => A.decodeChange(c).actor);
    expect(actors()).not.toContain(FACE_ACTOR);
    const worn = await grantFor({ [CANON]: "read", [WORKING]: "write" }, { worn: { ordinal: 1, presenter: "asker", group: FACE } });
    await place("tiddler-put", { recipe: SLUG, title: "FromAFace", text: "hello" }, worn);
    for (let i = 0; i < 200 && working.doc()?.tiddlers?.["FromAFace"] === undefined; i++) await new Promise((r) => setTimeout(r, 25));
    expect(working.doc()?.tiddlers?.["FromAFace"]).toBeDefined();
    expect(actors()).toContain(FACE_ACTOR);
    expect(asked).toContainEqual({ face: FACE, documentId: working.documentId });

    const stranger = await grantFor({ [CANON]: "read", [WORKING]: "write" }, { worn: { ordinal: 2, presenter: "asker", group: "persona-group-b" } });
    // The put answers as the door does: the record stands unrested in the engine, and `restWhy` names the refusal.
    expect(await place("tiddler-put", { recipe: SLUG, title: "FromNoFace", text: "hello" }, stranger)).toMatchObject({ rested: false, restWhy: expect.stringContaining("worn-face-unwritable") });
    expect(working.doc()?.tiddlers?.["FromNoFace"]).toBeUndefined();
  }, TIMEOUT);

  test("G7 RED: a rotation makes every earlier grant stale, and the same island serves the next one", async () => {
    const before = await grantFor({ [CANON]: "read", [WORKING]: "write" });
    seatRepoReach(repo, "reach-2");
    expect((await refusalOf(place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, before))).reason).toBe("wiki-grant-stale");
    expect((await refusalOf(place("tiddler-put", { recipe: SLUG, title: "AfterTheTurn", text: "x" }, before))).reason).toBe("wiki-grant-stale");
    expect(working.doc()?.tiddlers?.["AfterTheTurn"]).toBeUndefined();
    expect(pool.has(KEY)).toBe(true);
    const after = await grantFor({ [CANON]: "read", [WORKING]: "read" });
    expect(await place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, after)).toMatchObject({ tiddler: { bag: WORKING } });
    // Turning back mints a mark of its own, so a grant of the first turn stays stale.
    seatRepoReach(repo, "reach-3")();
    // With no daemon-face wiki standing the island names that apart from a turn, and answers nothing empty.
    expect((await refusalOf(place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, after))).reason).toBe("wiki-grant-unread");
    seatRepoReach(repo, "reach-4");
    const turned = await refusalOf(place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, after));
    expect(turned.reason).toBe("wiki-grant-stale");
    // The refusal names the act a person can take, and never the face's raw id.
    expect(turned.message).toContain("ask again under the face worn now");
    expect(turned.message).not.toContain(FACE.slice(0, 12));
  }, TIMEOUT);

  test("G9 RED: every grant starts from the place, and a worn face lays its layer above", async () => {
    const placeGrant = (reach: Reach) => tw5.wikiGrantOf({ ground: tw5.groundOfRecipe({ wikiSlug: SLUG }), place: placeOf(reach) });
    const grant = await placeGrant({ [CANON]: "write", [WORKING]: "write" });
    seatRepoReach(repo, "reach-5");
    expect(await place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, grant)).toMatchObject({ tiddler: { bag: WORKING } });
    expect((await refusalOf(place("tiddler-get", { recipe: SLUG, title: "HiddenTiddler" }, grant))).message).toContain(`cap-denied: read on ${PERSONAL}`);
    await place("tiddler-put", { recipe: SLUG, title: "FromThePlace", text: "hello" }, grant);
    for (let i = 0; i < 200 && working.doc()?.tiddlers?.["FromThePlace"] === undefined; i++) await new Promise((r) => setTimeout(r, 25));
    expect(working.doc()?.tiddlers?.["FromThePlace"]).toBeDefined();
    // With no face the place writes, under the actor the vessel derives for it.
    expect(A.getAllChanges(working.doc()!).map((c) => A.decodeChange(c).actor)).toContain(PLACE_ACTOR);
    // No reach of its own opens nothing.
    expect((await refusalOf(place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, await placeGrant({})))).message).toBe(`cap-denied: read on ${WORKING} required (waking-floor: lightAFace)`);
    // A face adds its layer above: the place's reach stays beneath it, and a face that turns takes the verbs asked under it alone.
    const layered = await tw5.wikiGrantOf({ ground: tw5.groundOfRecipe({ wikiSlug: SLUG }), place: placeOf({ [WORKING]: "write" }),
      face: { group: FACE, under: repoReach(repo, "asker"), locked: false, presenter: "asker", cap: capOf({ [PERSONAL]: "read" }) } });
    expect(await place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, layered)).toMatchObject({ tiddler: { bag: WORKING } });
    expect(await place("tiddler-get", { recipe: SLUG, title: "HiddenTiddler" }, layered)).toMatchObject({ tiddler: { bag: PERSONAL } });
    seatRepoReach(repo, "reach-6");
    expect((await refusalOf(place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, layered))).reason).toBe("wiki-grant-stale");
    expect(await place("tiddler-get", { recipe: SLUG, title: "WorkingTiddler" }, grant)).toMatchObject({ tiddler: { bag: WORKING } });
  }, TIMEOUT);

  test("G10 RED: a watch ends when its face turns; a write that reached the document before the turn answers as landed, and one after it lands nothing", async () => {
    const whole = await grantFor({ [CANON]: "write", [WORKING]: "write", [PERSONAL]: "read" }, { worn: { ordinal: 1, presenter: "asker", group: FACE } });
    const held = refusalOf(place("filter-watch", { recipe: SLUG, filter: "[prefix[AfterTheTurn]]", id: "held" }, whole));
    const turned = new Promise<void>((resolve) => {
      const heard = (): void => { if (working.doc()?.tiddlers?.["LandedFirst"] === undefined) return; working.off("change", heard); seatRepoReach(repo, "reach-10"); resolve(); };
      working.on("change", heard);
    });
    const answer = await place("tiddler-put", { recipe: SLUG, title: "LandedFirst", text: "hello" }, whole);
    await turned;
    expect((await held).reason).toBe("wiki-grant-stale");
    // The turn may meet the put's answer on its way out, or miss it; a landed write reads as landed on either road.
    expect(answer).toMatchObject({ title: "LandedFirst", decision: "put" });
    expect((await refusalOf(place("tiddler-put", { recipe: SLUG, title: "AfterTheTurn", text: "hello" }, whole))).reason).toBe("wiki-grant-stale");
    expect(working.doc()?.tiddlers?.["AfterTheTurn"]).toBeUndefined();
  }, TIMEOUT);

  test("G11 RED: what the door read for one ask crosses beside it: a receipt names the caller's own request, a card lists, and a title that spells an address stays that title", async () => {
    const whole = await grantFor({ [CANON]: "write", [WORKING]: "write", [PERSONAL]: "read" });
    const card = { realm: "forge", slug: "elsewhere", place: "forge:lar://elsewhere/", faces: ["asker"] };
    const asked = { ...whole, ask: { act: { action: "call", requestId: "cli-1" }, cards: { asker: "asker", wikis: [card] } } };
    const title = "lar://elsewhere/ha.ka.ba/literal";
    await place("tiddler-put", { recipe: SLUG, title, text: "x" }, asked);
    expect(await place("tiddler-get", { recipe: SLUG, title }, asked)).toMatchObject({ tiddler: { fields: { title, text: "x" } } });
    expect((await place("wiki-filter", { recipe: SLUG, filter: "[all[shadows+tiddlers]tag[lar:///ha.ka.ba/wikis]]" }, asked))["titles"]).toEqual(["forge:lar:///ha.ka.ba/wikis/elsewhere"]);
    const layout = { recipe: SLUG, title: "$:/themes/tiddlywiki/vanilla/options/sidebarlayout", text: "fixed-fluid" };
    const writer = await grantFor({ [CANON]: "write", [WORKING]: "write", [PERSONAL]: "write", [wikiSlotUri(SLUG, "temp")]: "write" });
    await place("tiddler-put", layout, writer);
    expect(await place("wiki-action", { recipe: SLUG, name: "sidebar-layout", expected: "fixed-fluid", resulting: "fluid-fixed" }, { ...writer, ask: asked.ask })).toMatchObject({ decision: "put", receipt: "cli-1" });
    const { pack } = await place("wiki-carriers", { recipe: SLUG }, asked) as { pack: { as: string } };
    expect(await place("wiki-carriers", { recipe: SLUG, as: pack.as }, asked)).toEqual({ as: pack.as });
  }, TIMEOUT);

  test("G16 RED: the herm's own island answers a no-face call that names it by address; a blank address refuses, and a write refuses and lands nothing", async () => {
    const HERM = "herm", HKEY = wikiUri(HERM);
    const genesisBytes = loadGenesisBytes(), genesisDoc = automergeLoad<LarDoc>(genesisBytes);
    const make = (title: string) => { const h = repo.create<LarDoc>(emptyLarDoc()); h.change((d) => { d.tiddlers[title] = storedLarRecord(title, { text: `${title} body` }, "test"); }); return h; };
    const page = make("HermPage");
    await pool.mountWiki(HKEY, { coreHash: genesisDoc.blobs?.[ENGINE_CORE_ID]?.sha256 as string, recipe: { wikiSlug: HERM },
      grants: { islandUrl: repo.import<LarDoc>(genesisBytes).url, wikiUrl: make("HermCanon").url, workingUrl: page.url, personalUrl: make("HermOwn").url } });
    const bare = await tw5.wikiGrantOf({ ground: tw5.groundOfRecipe({ wikiSlug: HERM }), place: placeOf({ [wikiBagUri(HERM)]: "read", [wikiSlotUri(HERM, "working")]: "read" }) });
    const ask = (title: string) => pool.placeWikiVerb(HKEY, { verb: "call", args: { verb: "get", params: { title } }, requestedBy: "test", grant: bare });
    // Either spelling asks, and the answer spells the herm's page as the daemon's door spells it.
    for (const title of ["lar://herm/#HermPage", "herm:lar:///#HermPage"]) {
      expect(await ask(title)).toMatchObject({ address: "herm:lar:///#HermPage", tiddler: { fields: { text: "HermPage body" } } });
    }
    // A filter at the herm's address searches the herm, with no face and no daemon.
    const found = await pool.placeWikiVerb(HKEY, { verb: "call", args: { verb: "get", params: { title: "lar://herm/", filter: "[search:text[HermPage body]]" } }, requestedBy: "test", grant: bare });
    expect(found).toMatchObject({ recipe: HERM, titles: ["HermPage"], total: 1 });
    // A blank wiki names the caller's own daemon wiki, which the herm never answers as.
    expect((await refusalOf(ask("HermPage"))).reason).toBe("wiki-not-anchored");
    const put = pool.placeWikiVerb(HKEY, { verb: "call", args: { verb: "put", params: { title: "lar://herm/#Unwanted", text: "no" } }, requestedBy: "test", grant: bare });
    expect((await refusalOf(put)).reason).toBe("call-needs-daemon");
    expect(page.doc()?.tiddlers?.["Unwanted"]).toBeUndefined();
  }, TIMEOUT);

  test("G6 CONTROL: act verbs and alerts run with no grant, and an unknown verb answers so", async () => {
    await place("COPY", { title: "CanonTiddler", "from-bag": CANON, "to-bag": WORKING, "change-id": "grant-control" });
    expect(await place("system-alert", { message: "m", cause: "test", kind: "probe" })).toMatchObject({ seeded: true });
    // A layer joins by the vessel's own message, so no verb reaches it.
    expect((await refusalOf(place("layers-join", {}))).message).toBe('no handler for "layers-join"');
    // A face that lights after the island stood brings its catalog, and the same island takes it and goes on answering.
    const lit = repo.create<LarDoc>(emptyLarDoc()), kept = pool.keptSpec(KEY)!;
    expect(await pool.replaceSpec(KEY, { ...kept, grants: { ...kept.grants, faceCatalogUrl: lit.url } })).toBe("joined");
    expect(await place("system-alert", { message: "m", cause: "test", kind: "probe" })).toMatchObject({ seeded: true });
  }, TIMEOUT);

  test("G13 RED: a watch whose wiki mounts again on another seat answers where it stood, and goes on from there over the new island", async () => {
    const whole = await grantFor({ [CANON]: "write", [WORKING]: "write", [PERSONAL]: "write" }, { worn: { ordinal: 1, presenter: "asker", group: FACE } });
    const ask = { recipe: SLUG, filter: "[prefix[Moved]]", fields: "text" };
    const listening = pool.placeWikiVerb(KEY, { verb: "filter-watch", args: ask, requestedBy: "test", grant: whole, held: true });
    await vi.waitFor(async () => expect((await place("wiki-filter", { recipe: SLUG, filter: "[prefix[$:/state/lares/watch/]]" }, whole))["total"]).toBe(1));
    const kept = pool.keptSpec(KEY)!;
    expect(await pool.replaceSpec(KEY, { ...kept, grants: { ...kept.grants, writeSlot: "personal" } })).toBe("remounted");
    const stood = await listening;
    expect(stood).toMatchObject({ band: "moved", had: [] });
    await place("tiddler-put", { recipe: SLUG, title: "MovedLine", text: "hello" }, whole);
    expect(await place("filter-watch", { ...ask, id: stood["id"], asOf: stood["asOf"] }, { ...whole, ask: { act: { action: "watch", requestId: "moved-1" }, answered: stood["had"] as string[] } }))
      .toMatchObject({ band: "changed", entries: [{ title: "MovedLine", fields: { text: "hello" } }] });
  }, TIMEOUT);

  test("G14 RED: an island that dies between a write and its answer says the write may have landed, and the next ask wakes the wiki with it", async () => {
    const whole = await grantFor({ [CANON]: "write", [WORKING]: "write", [PERSONAL]: "write" });
    const kept = pool.keptSpec(KEY)!, personal = await repo.find<LarDoc>(kept.grants.personalUrl as never);
    const { worker } = (pool as unknown as { _slots: Map<string, { worker: { terminate(): void } }> })._slots.get(KEY)!;
    const dies = (): void => { if (personal.doc()?.tiddlers?.["LastWords"] !== undefined) { personal.off("change", dies); worker.terminate(); } };
    personal.on("change", dies);
    const lost = await refusalOf(place("tiddler-put", { recipe: SLUG, title: "LastWords", text: "hello" }, whole));
    expect(lost).toMatchObject({ reason: "write-unanswered", message: expect.stringMatching(/may already stand.* title='LastWords'/) });
    expect(await pool.ensureWiki(KEY)).toBe(true);
    expect(await place("tiddler-get", { recipe: SLUG, title: "LastWords" }, whole)).toMatchObject({ tiddler: { fields: { text: "hello" } } });
  }, TIMEOUT);
});
