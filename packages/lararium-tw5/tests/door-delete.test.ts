/** A DELETE: what leaves, what returns, and what stays recoverable; an ambiguous one refuses and moves nothing. */
import { beforeEach, describe, expect, test } from "vitest";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { CANON, DAEMON, MEME, PERSONAL, everywhere, historyRig, memeText, only, reader, restIn, rig, SEALED, WORKING_POINTER, type Cap, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

let r: Rig;
const A_SLOT = `${MEME}#/a`, B_SLOT = `${MEME}#/b`;
const PLAIN = { decision: "removed", mode: "plain" }, NEEDS_MODE = { decision: "refused", refusal: "delete-mode-needed", tombstoned: [], retracted: [] };

describe.skipIf(wikiSkip)(`a delete through the wiki${skipNote}`, () => {
  beforeEach(async () => { r = await rig({ shore: true, personal: true }); });

  test("a title one layer holds leaves with no mark; a face with no write there moves nothing", async () => {
    await r.seat(DAEMON, { title: "Solo", text: "mine" });
    await expect(r.del({ title: "Solo" }, reader)).rejects.toThrow(/cap-denied/);
    expect(r.text("Solo")).toBe("mine");
    expect(await r.del({ title: "Solo" })).toMatchObject({ ...PLAIN, tombstoned: [], retracted: ["Solo"] });
    expect(r.stands("Solo")).toBe(false);
    expect(await r.del({ title: "Solo" })).toMatchObject({ decision: "absent" });
  });

  test("a face with no seat hides a shared page from its own view: the mark rests in its own layer, and the shared page stands", async () => {
    await r.seat(DAEMON, { title: "Pie", text: "shared" });
    r.wiki.addTiddler({ title: WORKING_POINTER, text: PERSONAL } as never);
    const seatless: Cap = async (access, bag) => (access === "read" || bag === PERSONAL ? { ok: true } : { ok: false, reason: "no-grant" });
    expect(await r.del({ title: "Pie", mode: "kapae" }, seatless)).toMatchObject({ decision: "removed", tombstoned: ["Pie"], consequence: { acts: [{ act: "tombstone", bag: PERSONAL }] } });
    expect([r.stands("Pie"), await r.layer(DAEMON, "Pie")]).toEqual([false, "shared"]);
  });

  test("a title in three layers: a plain delete takes the top copy and the next one shows, `reveal` says the same, `kapae` shades them all", async () => {
    const seat = async (): Promise<void> => { for (const [bag, text] of [[CANON, "canon"], [DAEMON, "working"], [PERSONAL, "personal"]] as const) await r.seat(bag, { title: "Tri", text }); };
    const layers = (): Promise<(string | null)[]> => Promise.all([PERSONAL, DAEMON, CANON].map((bag) => r.layer(bag, "Tri")));
    await seat();
    expect(await r.del({ title: "Tri" }, everywhere)).toMatchObject({ ...PLAIN, retracted: ["Tri"], tombstoned: [], shows: DAEMON });
    expect([r.text("Tri"), await layers()]).toEqual(["working", [null, "working", "canon"]]);
    expect(await r.del({ title: "Tri" }, everywhere)).toMatchObject({ ...PLAIN, shows: CANON });
    expect([r.text("Tri"), await layers()], "no mark stands over canon's copy").toEqual(["canon", [null, null, "canon"]]);
    expect(await r.del({ title: "Tri" }, everywhere), "canon's own copy leaves by no hand").toMatchObject(NEEDS_MODE);
    await seat();
    expect(await r.del({ title: "Tri", mode: "reveal" }), "a layer this face cannot write").toMatchObject({ decision: "refused", refusal: "reveal-top-unwritable" });
    await expect(r.del({ title: "Tri", mode: "burn" }, everywhere)).rejects.toMatchObject({ reason: "delete-mode-unknown" });
    expect(await layers()).toEqual(["personal", "working", "canon"]);
    expect(await r.del({ title: "Tri", mode: "reveal" }, everywhere)).toMatchObject({ decision: "removed", retracted: ["Tri"], tombstoned: [] });
    expect([r.text("Tri"), await layers()]).toEqual(["working", [null, "working", "canon"]]);
    await seat();
    expect(await r.del({ title: "Tri", mode: "kapae" }, everywhere)).toMatchObject({ decision: "removed", tombstoned: ["Tri"], retracted: [] });
    expect([r.stands("Tri"), await layers()]).toEqual([false, ["(kapae)", "working", "canon"]]);
  });

  test("canon never leaves by a hand's delete: a kāpae in the working layer shades it, and a reveal of that kāpae returns it", async () => {
    await r.seat(CANON, { title: "Law", text: "house words" });
    expect(await r.del({ title: "Law" })).toMatchObject(NEEDS_MODE);
    expect(await r.del({ title: "Law", mode: "reveal" })).toMatchObject({ refusal: "reveal-top-unwritable" });
    expect(await r.del({ title: "Law", mode: "kapae" })).toMatchObject({ decision: "removed", tombstoned: ["Law"] });
    expect([r.stands("Law"), await r.layer(DAEMON, "Law"), await r.layer(CANON, "Law")]).toEqual([false, "(kapae)", "house words"]);
    expect(await r.del({ title: "Law" })).toMatchObject(NEEDS_MODE);
    expect(await r.del({ title: "Law", mode: "reveal" })).toMatchObject({ decision: "removed", retracted: ["Law"] });
    expect(r.text("Law")).toBe("house words");
  });

  test("a reveal another face left takes a record or a bare mark whole, and its replay spares what stands there since", async () => {
    r = await rig({ shore: true });
    await r.seat(DAEMON, { title: "Solo", text: "mine" }, { title: "Ghost", text: "gone" });
    await r.composite.storeForBag(DAEMON)!.tombstone("Ghost", r.ORIGIN);
    await r.landed();
    const left = { mode: "reveal", leftBy: "steward", leftId: "v1" };
    expect(await r.del({ title: "Solo", ...left })).toMatchObject({ decision: "removed", retracted: ["Solo"], tombstoned: [] });
    expect(await r.del({ title: "Ghost", mode: "reveal", leftBy: "steward", leftId: "v2" })).toMatchObject({ decision: "removed", retracted: ["Ghost"] });
    for (const title of ["Solo", "Ghost"]) expect(await r.layer(DAEMON, title), title).toBe(null);
    await r.seat(DAEMON, { title: "Solo", text: "written since" });
    await r.landed();
    Object.assign(r.composite.storeForBag(DAEMON)!, { carriesMessage: async (message: string) => message === "votum:v1" });
    expect(await r.del({ title: "Solo", ...left })).toMatchObject({ decision: "absent", already: "votum:v1" });
    expect(await r.layer(DAEMON, "Solo"), "the replay takes nothing").toBe("written since");
  });

  test("RED: a plain delete over a layer nobody could read takes my copy and says a lower one may show; a kāpae there asks the mode", async () => {
    const UNREAD = "lar:///ha.ka.ba/bags/corpus/unread";
    const seat = async (): Promise<void> => { await r.seat(DAEMON, { title: "Solo", text: "mine" }, { title: "Ghost", text: "gone" }); await r.composite.storeForBag(DAEMON)!.tombstone("Ghost", r.ORIGIN); await r.landed(); };
    for (const [stack, asks] of [[[DAEMON, UNREAD, CANON], true], [[UNREAD, DAEMON, CANON], false]] as const) {
      r = await rig({ shore: true });
      await seat();
      r.composite.markUnreached([...stack], [UNREAD]);
      expect(await r.del({ title: "Ghost" }), `a mark ${asks}`).toMatchObject(asks ? NEEDS_MODE : { ...PLAIN, retracted: ["Ghost"] });
      expect(await r.layer(DAEMON, "Ghost")).toBe(asks ? "(kapae)" : null);
      const gone = await r.del({ title: "Solo" });
      expect(gone, `a page ${asks}`).toMatchObject({ ...PLAIN, retracted: ["Solo"], tombstoned: [] });
      expect(/a layer beneath stands unread here/.test(String(gone["note"]))).toBe(asks);
      expect([r.stands("Solo"), await r.layer(DAEMON, "Solo")], "no mark rises").toEqual([false, null]);
      // The same words again: nothing of the delete stands in their way.
      await r.seat(DAEMON, { title: "Solo", text: "mine" });
      expect([r.text("Solo"), await r.layer(DAEMON, "Solo")]).toEqual(["mine", "mine"]);
    }
    // A page shows from beneath the layer nobody read: the answer names both.
    r = await rig({ shore: true });
    await r.seat(CANON, { title: "Solo", text: "canon's" }); await r.seat(DAEMON, { title: "Solo", text: "mine" });
    r.composite.markUnreached([DAEMON, UNREAD, CANON], [UNREAD]);
    expect(await r.del({ title: "Solo", dry: "summary" })).toMatchObject({ shows: CANON, note: expect.stringMatching(/unread/) });
    r = await rig({ shore: true });
    r.composite.addLayer({ bagId: UNREAD, store: Object.assign(new MemoryTiddlerStore(UNREAD), { unknown: () => true }), writable: false }, 1);
    await seat();
    expect(await r.del({ title: "Solo", dry: "summary" })).toMatchObject({ note: expect.stringMatching(/unread/) });
    expect(await r.del({ title: "Solo" }), "a stand-in for an unread document").toMatchObject({ ...PLAIN, retracted: ["Solo"], note: expect.stringMatching(/unread/) });
    expect(await r.layer(DAEMON, "Solo")).toBe(null);
  });

  test("a session record in the temp slot leaves by the proof its write rode", async () => {
    const TEMP = wikiSlotUri("daemon", "temp"), STATE = "$:/state/lares/test/yin";
    r.composite.addLayer({ bagId: TEMP, store: new MemoryTiddlerStore(TEMP), writable: true, defaultWritable: false });
    await r.seat(TEMP, { title: STATE, text: "a fact" });
    await expect(r.del({ title: STATE }, reader)).rejects.toThrow(/cap-denied/);
    expect(await r.del({ title: STATE })).toMatchObject({ ...PLAIN, retracted: [STATE] });
    expect([r.stands(STATE), await r.layer(DAEMON, STATE)]).toEqual([false, null]);
  });

  test("a meme leaves whole in one change by `family`, and stands without it; what only points at it stays", async () => {
    await r.family("a", "b");
    r.wiki.addTiddler({ title: `${MEME}/child`, type: CARRIER_TYPE, text: "its own meme" });
    const DRAFT = `Draft of '${A_SLOT}'`;
    r.wiki.addTiddler({ ...r.wiki.getTiddler(A_SLOT)!.fields, title: DRAFT, "draft.of": A_SLOT, "draft.title": A_SLOT });
    await r.hold(DAEMON, MEME, A_SLOT, B_SLOT, `${MEME}/child`, DRAFT);
    r.changes.length = 0;
    const refused = await r.del({ title: MEME });
    expect(refused).toMatchObject({ decision: "refused", refusal: "tiddler-delete-in-a-family" });
    expect(refused["why"]).toMatch(/lares delete title="lar:\/\/\/t\/x" family=true/);
    expect(r.changes).toEqual([]);
    expect(await r.del({ title: DRAFT }), "a draft of a slot belongs to no family").toMatchObject({ ...PLAIN, retracted: [DRAFT] });
    r.changes.length = 0;
    const gone = await r.del({ title: MEME, family: true });
    expect(gone).toMatchObject({ ...PLAIN, retracted: [MEME, A_SLOT, B_SLOT], consequence: { leaves: [{ title: `${MEME}/child`, why: "path-child-stands-as-its-own-meme" }] } });
    expect(r.changes).toEqual([{ puts: [], tombstones: [], retracts: [MEME, A_SLOT, B_SLOT], bag: DAEMON }]);
    expect([MEME, A_SLOT, B_SLOT, `${MEME}/child`].map(r.stands)).toEqual([false, false, false, true]);
  });

  test("a meme with no sections leaves by a plain delete: the family word guards records the hand never named", async () => {
    await r.family();
    await r.hold(DAEMON, MEME);
    expect(await r.del({ title: MEME })).toMatchObject({ ...PLAIN, retracted: [MEME] });
    expect(r.stands(MEME)).toBe(false);
  });

  test("an edited meme lets go whole by `family`: the meme beneath shows again", async () => {
    await r.family("a", "b");
    const words = { [MEME]: r.text(MEME)!, [A_SLOT]: r.text(A_SLOT)!, [B_SLOT]: r.text(B_SLOT)! };
    await r.hold(CANON, MEME, A_SLOT, B_SLOT);
    for (const title of [MEME, A_SLOT]) await r.seat(DAEMON, { ...(r.wiki.getTiddler(title)!.fields as { title: string }), text: title === MEME ? words[MEME]! : "mine" });
    expect(r.text(A_SLOT)).toBe("mine");
    expect(await r.del({ title: MEME, family: true })).toMatchObject({ tombstoned: [] });
    expect([r.text(A_SLOT), await r.layer(DAEMON, A_SLOT)]).toEqual([words[A_SLOT], null]);
    expect(await r.del({ title: MEME, family: true }), "canon own copy leaves by no plain delete").toMatchObject(NEEDS_MODE);
  });

  test("hiding a section canon holds marks that section alone: the page keeps its text, hears canon's later words, and shows whole again", async () => {
    await r.family("a", "b");
    await r.hold(CANON, MEME, A_SLOT, B_SLOT);
    for (const title of [MEME, A_SLOT, B_SLOT]) await r.composite.storeForBag(DAEMON)!.remove(title, r.ORIGIN);
    const before = [MEME, A_SLOT, B_SLOT].map((title) => r.text(title));
    expect(await r.del({ title: A_SLOT, mode: "kapae" })).toMatchObject({ decision: "removed", mode: "kapae", tombstoned: [A_SLOT] });
    expect([r.stands(A_SLOT), r.stands(B_SLOT), r.text(MEME), await r.layer(DAEMON, MEME)]).toEqual([false, true, before[0], null]);
    const later = `${before[0]}\n\na later word of canon's`;
    await r.seat(CANON, { ...(r.wiki.getTiddler(MEME)!.fields as { title: string }), text: later });
    expect([r.text(MEME), r.stands(A_SLOT)]).toEqual([later, false]);
    await r.seat(CANON, { ...(r.wiki.getTiddler(MEME)!.fields as { title: string }), text: before[0]! });
    expect(await r.del({ title: A_SLOT, mode: "reveal" })).toMatchObject({ decision: "removed", mode: "reveal" });
    expect([MEME, A_SLOT, B_SLOT].map((title) => r.text(title))).toEqual(before);
    expect(await r.layer(DAEMON, MEME)).toBeNull();
  });

  test("a slot leaves with the call that names it; a loose title leaves alone; a mode names no cut", async () => {
    await r.family("a", "b");
    await expect(r.del({ title: A_SLOT, mode: "kapae" })).rejects.toMatchObject({ reason: "delete-mode-unread" });
    expect(await r.del({ title: A_SLOT })).toMatchObject({ decision: "removed", mode: "cut", parent: MEME, tombstoned: expect.arrayContaining([A_SLOT]) });
    expect([r.stands(A_SLOT), r.stands(B_SLOT), r.text(MEME)!.includes("#/a")]).toEqual([false, true, false]);
    r.wiki.addTiddler({ title: "lar:///t/gone#/a", type: CARRIER_TYPE, text: "orphan" });
    r.wiki.addTiddler({ title: "lar:///t/gone#/a/b", type: CARRIER_TYPE, text: "its child" });
    expect(await r.del({ title: "lar:///t/gone#/a", family: true })).toMatchObject({ retracted: ["lar:///t/gone#/a"] });
    expect(r.stands("lar:///t/gone#/a/b")).toBe(true);
  });

  test("a family reveal lifts the members this hand holds and names the canon it keeps", async () => {
    await r.family("a");
    await r.hold(CANON, MEME, A_SLOT);
    await r.composite.storeForBag(DAEMON)!.remove(A_SLOT, r.ORIGIN);
    await r.seat(DAEMON, { ...r.fields(MEME)!, status: "mine" });
    expect(await r.del({ title: MEME, family: true, mode: "reveal" })).toMatchObject({ retracted: [MEME], tombstoned: [], consequence: { leaves: expect.arrayContaining([{ title: A_SLOT, why: `reveal-keeps:${CANON}` }]) } });
    expect([r.stands(MEME), r.fields(MEME)!["status"], r.stands(A_SLOT)]).toEqual([true, undefined, true]);
  });

  test("letting an edit to a meme go takes that copy alone: the meme beneath shows, and the sections nobody edited stay with it", async () => {
    await r.family("a", "b");
    await r.hold(CANON, MEME, A_SLOT, B_SLOT);
    for (const slot of [A_SLOT, B_SLOT]) await r.composite.storeForBag(DAEMON)!.remove(slot, r.ORIGIN);
    await r.seat(DAEMON, { ...r.fields(MEME)!, status: "mine" });
    expect(await r.del({ title: MEME, family: true })).toMatchObject({ decision: "removed", retracted: [MEME], tombstoned: [], shows: CANON });
    expect([r.stands(MEME), r.fields(MEME)!["status"], r.stands(A_SLOT), r.stands(B_SLOT)]).toEqual([true, undefined, true, true]);
    expect(await r.del({ title: MEME, family: true }), "canon's own copy leaves by no plain delete").toMatchObject(NEEDS_MODE);
  });

  test("letting my edit go over canon's page leaves a section other people's layer holds standing, and the answer names it", async () => {
    await r.family("a");
    await r.hold(CANON, MEME, A_SLOT);
    await r.composite.storeForBag(DAEMON)!.remove(MEME, r.ORIGIN);
    await r.seat(DAEMON, { ...r.fields(A_SLOT)!, status: "theirs" });
    await r.seat(PERSONAL, { ...r.fields(MEME)!, status: "mine" });
    r.wiki.addTiddler({ title: WORKING_POINTER, text: PERSONAL } as never);
    const seatless: Cap = async (access, bag) => (access === "read" || bag === PERSONAL ? { ok: true } : { ok: false, reason: "no-grant" });
    expect(await r.del({ title: MEME, family: true }, seatless)).toMatchObject({ decision: "removed", retracted: [MEME], tombstoned: [], shows: CANON,
      consequence: { leaves: expect.arrayContaining([{ title: A_SLOT, why: `reveal-keeps:${DAEMON}` }]) } });
    expect([r.stands(MEME), r.fields(MEME)!["status"], r.fields(A_SLOT)!["status"]]).toEqual([true, undefined, "theirs"]);
  });

  test("a meme of this layer alone keeps whole where one of its sections rests out of reach", async () => {
    await r.family("a");
    await r.hold(CANON, A_SLOT);
    await r.hold(DAEMON, MEME);
    await r.composite.storeForBag(DAEMON)!.remove(A_SLOT, r.ORIGIN);
    expect(await r.del({ title: MEME, family: true })).toMatchObject(NEEDS_MODE);
    expect([r.stands(MEME), r.stands(A_SLOT)]).toEqual([true, true]);
  });

  test("a slot this face may not read stays out of the answer", async () => {
    await r.family("a", "sealed");
    await restIn(r, SEALED, { title: `${MEME}#/sealed`, type: CARRIER_TYPE, text: "theirs" });
    expect(JSON.stringify(await r.del({ title: MEME }, only))).not.toContain("sealed");
    expect(JSON.stringify(await r.del({ title: MEME }))).toContain("#/sealed");
  });
});

describe("a delete from one bag's own store", () => {
  const title = "lar:///t/page";

  test("over an edit its reader never saw, the page leaves and the answer names the draft that keeps those words, and where they stood; a new write stands", async () => {
    for (const lane of [false, true]) {
      const h = await historyRig({ lane });
      const base = (await h.put({ title, text: "read", create: true }))["base"];
      await h.put({ title, text: "newer words" });
      const stood = `heads:${h.heads()}`;
      const covered = { named: [{ title }], at: stood };
      // Another face's lane knows no layer beneath it, so its delete marks the page and the words rest under the mark.
      const leaves = lane ? { tombstoned: [title], retracted: [], covered } : { tombstoned: [], retracted: [title], covered: { ...covered, draftTitle: expect.stringMatching(/^Draft of 'lar:\/\/\/t\/page' #[0-9a-f]{8}$/) } };
      expect(await h.del({ title, base, dry: "summary" })).toMatchObject(leaves);
      expect(await h.held(title)).toEqual({ text: "newer words", deleted: false });
      expect(await h.del({ title, base })).toMatchObject({ decision: "removed", ...leaves });
      expect(await h.held(title)).toEqual(lane ? { text: "newer words", deleted: true } : null);
      expect(await h.put({ title, text: "back again", create: true })).toMatchObject({ decision: "put" });
      expect(await h.held(title)).toEqual({ text: "back again", deleted: false });
    }
  });

  test("at the version it read it leaves whole and covers nothing; a base this layer never held still lands", async () => {
    const h = await historyRig();
    const base = (await h.put({ title, text: "read", create: true }))["base"];
    const gone = await h.del({ title, base });
    expect(gone).toMatchObject({ decision: "removed", tombstoned: [], retracted: [title] });
    expect([gone["covered"], await h.held(title)]).toEqual([undefined, null]);
    await h.put({ title, text: "again", create: true });
    expect(await h.del({ title, base: "sha256-0000" })).toMatchObject({ decision: "removed" });
  });

  describe.each([["another face's lane", true], ["a layer of the worn wiki", false]])("a left delete over %s lands once by its own mark, and what came back stands", (_road, lane) => {
    test.each([
      ["a page", { title }, { title, text: "it came back" }],
      ["a family", { title: MEME, family: true }, { title: MEME, text: memeText(["a", "b"]) }],
      ["one slot", { title: B_SLOT }, { title: MEME, text: memeText(["a", "b"]) }],
    ])("%s", async (_what, gone, back) => {
      const h = await historyRig({ lane });
      await h.put({ ...back, create: true });
      const left = { ...gone, leftBy: "steward", leftId: "d1" };
      expect(await h.del(left)).toMatchObject({ decision: "removed" });
      expect((await h.held(gone.title))?.deleted).not.toBe(false);
      await h.put(back);
      const settled = h.heads();
      expect(await h.del(left)).toMatchObject({ decision: "absent", already: "votum:d1" });
      expect([h.heads(), (await h.held(gone.title))?.deleted]).toEqual([settled, false]);
      expect(await h.del({ ...left, leftId: "d2" })).toMatchObject({ decision: "removed" });
    });
  });

  test.skipIf(wikiSkip)("over canon, a mark keeps the lower words hidden: each member canon holds is set aside, any other leaves whole", async () => {
    r = await rig({ shore: true });
    await r.family("a", "b");
    await r.hold(CANON, MEME, A_SLOT);
    await r.hold(DAEMON, MEME, A_SLOT, B_SLOT);
    expect(await r.del({ bag: "daemon", because: "custody", title: MEME, family: true })).toMatchObject({ decision: "removed", tombstoned: [MEME, A_SLOT], retracted: [B_SLOT] });
    expect([await r.layer(DAEMON, MEME), await r.layer(DAEMON, B_SLOT), r.stands(MEME), await r.layer(CANON, A_SLOT)]).toEqual(["(kapae)", null, false, expect.stringContaining("body of a")]);
  });

  test.skipIf(wikiSkip)("takes the wiki's law with a reason named: a root asks `family`, a slot leaves by the cut, a mode refuses", async () => {
    r = await rig({ shore: true });
    const BAG = { bag: "daemon", because: "custody" };
    await r.put({ ...BAG, title: MEME, text: memeText(["a", "b"]) });
    for (const because of [undefined, "whim"]) await expect(r.del({ bag: "daemon", because, title: MEME, family: true })).rejects.toMatchObject({ reason: "bag-delete-unreasoned" });
    await expect(r.del({ ...BAG, title: MEME, family: true }, reader)).rejects.toThrow(/cap-denied: edit/);
    await expect(r.del({ ...BAG, title: MEME, family: true, mode: "kapae" })).rejects.toMatchObject({ reason: "delete-mode-unread" });
    expect(await r.del({ ...BAG, title: MEME })).toMatchObject({ refusal: "tiddler-delete-in-a-family", bag: DAEMON });
    expect(await r.layer(DAEMON, B_SLOT)).toContain("body of b");
    expect(await r.del({ ...BAG, title: B_SLOT })).toMatchObject({ mode: "cut", parent: MEME });
    expect(await r.layer(DAEMON, A_SLOT)).toContain("body of a");
    expect(await r.del({ ...BAG, title: MEME, family: true })).toMatchObject({ ...PLAIN, bag: DAEMON, because: "custody" });
    for (const title of [MEME, A_SLOT, B_SLOT]) expect([null, "(kapae)"]).toContain(await r.layer(DAEMON, title));
    expect(await r.del({ ...BAG, title: MEME, family: true })).toMatchObject({ decision: "absent" });
  });
});
