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
import { appendFileSync } from "node:fs";
import * as A2 from "@automerge/automerge";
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


  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const cap = <T,>(p: Promise<T>, ms: number) => Promise.race([p.then((v) => JSON.stringify(v).slice(0, 300), (e) => `REFUSED ${(e as Error).message}`), sleep(ms).then(() => `STILL WAITING at ${ms}ms`)]);
  const say = (...a: unknown[]) => appendFileSync(process.env["ZZ_OUT"]!, a.map((x) => typeof x === "string" ? x : JSON.stringify(x)).join(" ") + "\n");

  test("alias", async () => {
    const DRAFT = wikiSlotUri(SLUG, "draft"), personalUrl = (pool as any)._mountSpecs.get(KEY).spec.grants.personalUrl;
    // a reader whose grant withholds the personal layer, and names draft (which nobody minted)
    const reader = await grantFor({ [CANON]: "read", [WORKING]: "read", [DRAFT]: "read" });
    const look = async () => say("  get", await cap(place("tiddler-get", { recipe: SLUG, title: "HiddenTiddler" }, reader), 5000));
    say("before"); await look();
    say("layers-join from a plain caller", await cap(place("layers-join", { draftUrl: personalUrl }), 8000)); await look();
    const foreign = repo.create<LarDoc>(emptyLarDoc()); foreign.change((d) => { d.tiddlers["Foreign"] = storedLarRecord("Foreign", { text: "f" }, "t"); });
  }, 60000);
});
