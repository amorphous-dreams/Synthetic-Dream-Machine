/**
 * guest-wiki — a guest leaves a shared wiki, and an owner ends its share, over real Automerge catalogs and the real landing.
 *
 * W1 a share that ends takes the wiki off the list of a guest that saved nothing; a word arriving late from its other device brings it back
 * W2 a guest that saved words keeps the wiki on them alone, and a share that stands again lays over them
 * W3 a guest leaves, no later landing writes there or answers otherwise, and coming back lets the next one land
 * W4 what the guest's two devices did apart settles on the guest's own act
 * W5 a layer that would not read leaves everything standing, and the share with it, so the same line runs again
 * W7 a name taken out of a share ends it for that guest, and a writer turned reader keeps the wiki
 * W8 two makers' wikis of one word sign apart, whichever share landed first, and a share that ended leaves the word as it was
 * W9 a bag shared alone leaves its guest's list when its share ends, and no wiki stands in its place
 * W6 a word nobody shared, a wiki of the face's own, a word two makers used and a floor each refuse by name
 */
import { expect, test } from "vitest";
import { emptyLarDoc, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import type { DocHandle } from "@lararium/mesh/automerge";
import { catalogEntryFor } from "@lararium/mesh/catalog-entry";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { isEndedShare, leftWikiOf } from "@lararium/mesh/left-wiki";
import { userIdOf } from "@lararium/mesh/user-id";
import { storedRecord } from "@lararium/mesh/stored-record";
import { nameWikiStore } from "@lararium/mesh/wiki-stores";
import { recipeSlugsOf, type VerbContext } from "@lararium/tw5";
import { canonHomeOver } from "../src/canon-home.js";
import { faceHomeOver } from "../src/face-home.js";
import { endHandedWiki, makeLeaveWikiReactor, settleLeftWikis, watchLeftWikis, type GuestWikiPorts } from "../src/guest-wiki.js";
import { applyShares } from "../src/share-apply.js";
import { memoryRepo } from "./memory-repo.js";

const ANA = "0x" + "a1".repeat(32), BEN = "0x" + "b2".repeat(32), CLEO = "0x" + "c3".repeat(32);
const GARDEN = "id-gggggggggggggggggggggggggg";
/** Each maker's own wiki, by the id their book gave it; each publishes it as "garden". */
const ID_OF: Record<string, string> = { [ANA]: GARDEN, [CLEO]: "id-cccccccccccccccccccccccccc" };
type Doc = DocHandle<LarDoc>;

async function house(makers: readonly string[] = [ANA]) {
  const repo = memoryRepo(), doc = async (): Promise<Doc> => await repo.create<LarDoc>(emptyLarDoc()) as Doc;
  const entry = async (half: Doc, title: string, text: string, fields: Record<string, string>): Promise<void> => {
    await half.change((d) => { d.tiddlers[title] = storedRecord(catalogEntryFor(null, title, text, fields, "test")!); });
  };
  const halves = new Map<string, Doc>();
  for (const maker of makers) {
    const half = await doc(); halves.set(maker, half);
    const id = ID_OF[maker]!;
    await entry(half, bagUri(id), (await doc()).url, { kind: "registry" });
    await entry(half, recipeUri("catalog", id), "", { "recipe-name": id, bags: bagUri(id) });
  }
  const ben = await doc(), layers = new Map<string, Doc>(), moved: string[] = [], begun = new Set<string>();
  const faults = { layer: false };
  const layerAt = async (slug: string, kind: string): Promise<Doc> => { const key = `${slug}/${kind}`; if (!layers.has(key)) layers.set(key, await doc()); return layers.get(key)!; };
  const ports: GuestWikiPorts = {
    half: async () => ben as never, moved: (slug) => { moved.push(slug); },
    layer: async (slug, kind) => { if (faults.layer) throw new Error("document-unavailable: the layer did not answer"); return layers.get(`${slug}/${kind}`) as never ?? null; },
    canonHome: canonHomeOver(faceHomeOver(repo, { begins: (id) => { begun.add(id); }, holds: async (id) => begun.has(id) }), () => new Uint8Array(32).fill(7)),
  };
  const faces = [...makers, BEN].map((key, handleIndex) => ({ handleIndex, key, petname: `face-${handleIndex}`, group: key, catalog: async () => (halves.get(key) ?? ben) as never }));
  const flags = new Set<string>(), again: string[] = [];
  const land = (unshare?: string[], more: { read?: string; retract?: unknown; kind?: "bag" } = {}) => applyShares({
    entries: async () => makers.map((owner) => ({ slug: ID_OF[owner]!, handle: "garden", kind: more.kind ?? "wiki" as const, read: more.read ?? BEN, write: "", owner })), salt: "salt", faces,
    grant: async () => ({ locks: ["11".repeat(32)], fresh: false }), revoke: async () => {}, ...(unshare ? { unshare } : {}), ...(more.retract ? { retract: more.retract } : {}),
    ended: (_face: number, slug: string, maker: string) => endHandedWiki(ports, slug, maker), standsAgain: (_face: number, slug: string) => { again.push(slug); },
    flag: { set: async (title: string) => { flags.add(title); }, clear: async (title: string) => { flags.delete(title); } },
  } as never);
  const at = (title: string) => ben.doc()!.tiddlers[title] as never;
  return {
    ben, ports, faults, moved, again, land, halves,
    saves: async (title: string, kind = "personal") => { await (await layerAt(GARDEN, kind)).change((d) => { d.tiddlers[title] = { tiddler: { title, text: "ben's" } } as never; }); },
    layerAt, at, listed: () => Object.keys(ben.doc()!.tiddlers).filter((title) => title === recipeUri("catalog", GARDEN) || title === bagUri(GARDEN)).length,
    leave: (args: Record<string, unknown> = { slug: "garden" }) => makeLeaveWikiReactor(ports)(args, {} as VerbContext) as Promise<Record<string, unknown>>,
  };
}
const UNSHARE = [`${ANA}/${GARDEN}`];

test("W1 a share that ends takes the wiki off the list of a guest that saved nothing, and a word arriving late brings it back on that word", async () => {
  const h = await house();
  expect(await h.land()).toMatchObject({ granted: 1 });
  expect(h.listed(), "CONTROL: the share stands on Ben's list").toBe(2);
  await h.layerAt(GARDEN, "personal");
  const watch = watchLeftWikis(h.ports, h.ben as never, (_slug, error) => { throw error; });
  expect(await h.land(UNSHARE)).toMatchObject({ revoked: 1 });
  expect([h.listed(), leftWikiOf(h.ben.doc(), GARDEN)?.by]).toEqual([0, "maker"]);
  await watch.read();
  expect(h.listed(), "no word, no wiki").toBe(0);
  await h.saves("Snail");
  await watch.read();
  expect(h.listed()).toBe(2);
  expect([isEndedShare(h.at(recipeUri("catalog", GARDEN))), leftWikiOf(h.ben.doc(), GARDEN)]).toEqual([true, null]);
  watch.stop();
});

test("W2 a guest that saved a word keeps the wiki on it alone, the owner's canon gone; a share that stands again hands the owner's back", async () => {
  const h = await house(), bag = bagUri(GARDEN);
  await h.land(); await h.saves("Snail");
  const words = JSON.stringify((await h.layerAt(GARDEN, "personal")).doc()), hers = tiddlerText(h.at(bag));
  await h.land(UNSHARE);
  expect(h.listed()).toBe(2);
  expect([isEndedShare(h.at(bag)), isEndedShare(h.at(recipeUri("catalog", GARDEN)))]).toEqual([true, true]);
  expect(tiddlerText(h.at(bag)), "the bag names a canon of Ben's own").not.toBe(hers);
  expect(await endHandedWiki(h.ports, GARDEN, ANA), "run again, it moves nothing").toBe("untouched");
  expect(await endHandedWiki(h.ports, GARDEN, CLEO), "another maker's end reaches no share of Ana's").toBe("untouched");
  await h.land();
  expect(tiddlerText(h.at(bag))).toBe(hers);
  expect([isEndedShare(h.at(bag)), isEndedShare(h.at(recipeUri("catalog", GARDEN))), h.again]).toEqual([false, false, [GARDEN]]);
  expect(JSON.stringify((await h.layerAt(GARDEN, "personal")).doc()), "and no word of Ben's moved").toBe(words);
});

test("W3 a guest leaves, no later landing writes there or answers otherwise, and coming back lets the next one land", async () => {
  const h = await house();
  await h.land(); await h.saves("Snail");
  await nameWikiStore(h.ben as never, GARDEN, (await h.layerAt("ana", "working")).url, "share-apply", { owner: ANA, locks: ["11".repeat(32)] });
  const quiet = await h.land();
  expect(await h.leave()).toEqual({ slug: GARDEN, word: "garden", status: "left", ownWords: true });
  const left = JSON.stringify(h.ben.doc());
  expect(Object.keys(h.ben.doc()!.tiddlers), "one record stands where the wiki stood").toHaveLength(1);
  expect(await h.land(), "the landing answers as it did before").toEqual(quiet);
  expect(JSON.stringify(h.ben.doc())).toBe(left);
  expect(await h.leave()).toMatchObject({ status: "already-left" });
  expect(await h.leave({ list: true })).toEqual({ left: [{ slug: GARDEN, word: "garden", maker: ANA }] });
  expect(await h.leave({ slug: "garden", back: true })).toMatchObject({ status: "back" });
  expect(h.listed(), "his words open at once, before Ana's next landing").toBe(2);
  await h.land();
  expect([isEndedShare(h.at(bagUri(GARDEN))), await h.leave({ slug: "garden", back: true })]).toEqual([false, { slug: GARDEN, word: "garden", status: "not-left", ownWords: true }]);
});

test("W4 entries a landing wrote on one device beside a leave on another settle on the leave", async () => {
  const h = await house();
  await h.land();
  const landed = JSON.parse(JSON.stringify(h.ben.doc()!.tiddlers)) as Record<string, unknown>;
  await h.leave();
  await h.ben.change((d) => { for (const [title, record] of Object.entries(landed)) d.tiddlers[title] = record as never; });
  expect(h.listed()).toBe(2);
  await settleLeftWikis(h.ports, (_slug, error) => { throw error; });
  expect([h.listed(), leftWikiOf(h.ben.doc(), GARDEN)?.by]).toEqual([0, "guest"]);
});

test("W5 a layer that would not read counts as words nobody may drop: the entries and the share both stand, and the same line ends it later", async () => {
  const h = await house();
  await h.land();
  const before = JSON.stringify(h.ben.doc());
  h.faults.layer = true;
  const waits = await h.land(UNSHARE);
  expect(waits).toMatchObject({ revoked: 0 });
  expect(JSON.stringify(waits["standing"]), "the answer names the share as standing").toContain(GARDEN);
  expect(JSON.stringify(h.ben.doc())).toBe(before);
  h.faults.layer = false;
  expect(await h.land(UNSHARE)).toMatchObject({ revoked: 1 });
  expect(h.listed()).toBe(0);
});

test("W6 a word nobody shared, a wiki of the face's own, a word two makers used and a floor each refuse by name", async () => {
  const h = await house([ANA, CLEO]);
  await expect(h.leave({ slug: "garden" })).rejects.toThrow(/^no-such-wiki:/);
  await h.ben.change((d) => { d.tiddlers[bagUri("shed")] = storedRecord(catalogEntryFor(null, bagUri("shed"), "automerge:x", {}, "test")!); });
  await expect(h.leave({ slug: "shed" })).rejects.toThrow(/^own-wiki:/);
  await expect(h.leave({})).rejects.toThrow(/^leave-incomplete:/);
  await h.land();
  await expect(h.leave({ slug: "garden" })).rejects.toThrow(/^address-word-shared:.*id-.*id-/);
  expect(await h.leave({ slug: GARDEN }), "the id names one").toMatchObject({ slug: GARDEN, status: "left" });
  await expect(makeLeaveWikiReactor({ ...h.ports, half: async () => null })({ slug: "garden" }, {} as VerbContext)).rejects.toThrow(/^no-face:/);
});

test("W7 a writer turned reader keeps the wiki; the same guest's name taken out of the share ends it", async () => {
  const h = await house(), retract = [{ slug: UNSHARE[0]!, grantee: 1 }];
  await h.land();
  await h.land(undefined, { retract });
  expect([h.listed(), leftWikiOf(h.ben.doc(), GARDEN)], "the entry still names Ben a reader").toEqual([2, null]);
  expect(await h.land(undefined, { retract, read: "" })).toMatchObject({ retracted: 1 });
  expect([h.listed(), leftWikiOf(h.ben.doc(), GARDEN)?.by]).toEqual([0, "maker"]);
});

test("W8 two makers' wikis of one word sign apart, alike on two devices that heard of them in either order, and past the end of one share", async () => {
  const name = "07".repeat(32), signs = (h: Awaited<ReturnType<typeof house>>) => Object.fromEntries(recipeSlugsOf(h.ben.doc()!.tiddlers, "catalog").sort().map((slug) => [slug, userIdOf(name, slug)]));
  const laptop = await house([ANA, CLEO]), phone = await house([CLEO, ANA]);
  await laptop.land(); await phone.land();
  const said = signs(laptop);
  expect(Object.keys(said).sort()).toEqual([GARDEN, "id-cccccccccccccccccccccccccc"].sort());
  expect(new Set(Object.values(said)).size).toBe(2);
  expect(signs(phone)).toEqual(said);
  await laptop.saves("Snail");
  await laptop.land(UNSHARE);
  expect(isEndedShare(laptop.at(recipeUri("catalog", GARDEN))), "CONTROL: Ana's share ended").toBe(true);
  expect(signs(laptop)).toEqual(said);
});

test("W9 a bag shared alone leaves its guest's list when its share ends, and nothing stands in its place; CONTROL: a share that stands again brings it back", async () => {
  const h = await house();
  await h.land(undefined, { kind: "bag" });
  expect([h.at(bagUri(GARDEN)) !== undefined, h.at(recipeUri("catalog", GARDEN)) !== undefined]).toEqual([true, false]);
  await h.land(UNSHARE, { kind: "bag" });
  expect(Object.keys(h.ben.doc()!.tiddlers).filter((title) => title.includes(GARDEN))).toEqual([]);
  await h.land(undefined, { kind: "bag" });
  expect(tiddlerText(h.at(bagUri(GARDEN)))).toBe(tiddlerText(h.halves.get(ANA)!.doc()!.tiddlers[bagUri(GARDEN)]));
});
