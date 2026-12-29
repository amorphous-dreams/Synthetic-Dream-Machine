/**
 * lost-words-come-back-once — a wiki that opens asks each layer it writes what its history lost, and a person meets each answer one time.
 *
 * Two devices hold one wiki's working and personal layers. They write apart with no wiki open, then meet; each case opens a wiki over what
 * stands. No folder mirrors anything here: the browser and the node run this one road. The draft a person closes stays closed over a
 * restart, on the other device, and where that device rescued the same words before it heard.
 */
import { afterEach, describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type DocHandle } from "@lararium/mesh/automerge";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { layIslandComposition, mountIslandShore, seedDrained, standLayersOf } from "../src/island-recipe.js";
import { readIslandSeed } from "../src/island-seed.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { shore } from "./wiki-shore-rig.js";

const SLUG = "apart", WORKING = wikiSlotUri(SLUG, "working"), PERSONAL = wikiSlotUri(SLUG, "personal"), PAGE = "lar:///t/page", HEARD = "lar:///t/heard";
const origin = { kind: "tw-local", instanceId: "a-hand" } as const;
type Docs = { readonly working: DocHandle<LarDoc>; readonly personal: DocHandle<LarDoc> };

const store = (docs: Docs, kind: keyof Docs) => new AutomergeDocStore(docs[kind], kind === "personal" ? PERSONAL : WORKING);
const save = (docs: Docs, text: string) => store(docs, "working").put({ tiddler: { title: PAGE, text } }, origin);
const waiting = async (docs: Docs): Promise<string[]> => (await store(docs, "working").listVisible()).filter((title) => title.startsWith("Draft of"));
const standing = async (docs: Docs): Promise<string[]> => {
  const drafts = store(docs, "working");
  return Promise.all((await waiting(docs)).map(async (title) => String((await drafts.get(title))!.tiddler.text)));
};
/** A person closes each draft, and each line that says words rest beneath a mark. */
const close = async (docs: Docs): Promise<void> => {
  for (const title of await waiting(docs)) await store(docs, "working").remove(title, origin);
  for (const title of await store(docs, "personal").listVisible()) await store(docs, "personal").remove(title, origin);
};
const hears = async (one: Docs, other: Docs): Promise<void> => { await one.working.merge(other.working); await one.personal.merge(other.personal); };

/** Both devices hold two pages; then one writes on in the first and the other deletes both, neither hearing the other. */
async function apart(): Promise<{ desk: Docs; phone: Docs }> {
  const home = openRepo({ backend: new MemoryBackend() }), away = openRepo({ backend: new MemoryBackend() });
  const desk = { working: await home.create<LarDoc>(emptyLarDoc()), personal: await home.create<LarDoc>(emptyLarDoc()) };
  await save(desk, "old words");
  await store(desk, "working").put({ tiddler: { title: HEARD, text: "words the phone heard whole" } }, origin);
  const phone = { working: await away.clone(desk.working), personal: await away.clone(desk.personal) };
  await save(desk, "written at the desk");
  for (const title of [PAGE, HEARD]) await store(phone, "working").remove(title, origin);
  return { desk, phone };
}

describe.skipIf(wikiSkip)(`lost words come back once${skipNote}`, () => {
  const open: Array<() => Promise<void>> = [];
  afterEach(async () => { for (const end of open.splice(0)) await end(); });

  /** One opening of the wiki at a device, and its close. `late` names the layers that join only once the wiki stands. */
  const opens = async (docs: Docs, { late = [], during }: { late?: readonly (keyof Docs)[]; during?: (settled: () => Promise<void>) => Promise<void> } = {}): Promise<void> => {
    const composite = new CompositeStore(), layers = (["working", "personal"] as const).map((kind) => ({ kind, slot: kind === "working" ? WORKING : PERSONAL, handle: docs[kind] }));
    const laid = layIslandComposition({ composite, recipe: { wikiSlug: SLUG }, ready: layers.filter(({ kind }) => !late.includes(kind)) });
    const seed = await readIslandSeed(composite, []);
    const tw5 = await bootTestWiki({ seed: seed.preloads });
    const { adaptor } = mountIslandShore(tw5, laid, seed);
    const end = async (): Promise<void> => { await adaptor.stop(); tw5.dispose(); };
    open.push(end);
    await seedDrained(tw5);
    if (late.length > 0) await standLayersOf(laid, new Map())(layers.filter(({ kind }) => late.includes(kind)));
    await during?.(async () => { await new Promise((done) => setTimeout(done, 0)); await adaptor.handsRested(); });
    open.pop();
    await end();
  };

  test("RED: the words stand as a draft at the opening, though a layer joins after the wiki stands, the one that takes the saves included", async () => {
    for (const late of [[], ["personal"], ["working", "personal"]] as const) {
      const { desk, phone } = await apart();
      await hears(desk, phone);
      expect(await standing(desk)).toEqual([]);
      await opens(desk, { late });
      expect([await store(desk, "working").get(PAGE), await standing(desk)], `late ${late.join(" and ")}`).toEqual([null, ["written at the desk"]]);
    }
  });

  test("RED: an edit that reaches an open wiki after its delete stands as one draft, though it arrives in pieces", async () => {
    const { desk, phone } = await apart();
    await opens(phone, { during: async (settled) => {
      for (const text of ["written at the desk", "written at the desk, and on", "written at the desk, and on to the end"]) {
        await save(desk, text); await hears(phone, desk); await settled();
        expect(await standing(phone), text).toEqual([text]);
      }
    } });
    await hears(desk, phone); await opens(desk);
    expect(await standing(desk), "the desk finds that same draft").toEqual(["written at the desk, and on to the end"]);
  });

  test("a draft a person wrote on in stands beside the fuller words", async () => {
    const { desk, phone } = await apart();
    await opens(phone, { during: async (settled) => {
      await hears(phone, desk); await settled();
      const [title] = await waiting(phone), drafts = store(phone, "working");
      await drafts.put({ tiddler: { ...(await drafts.get(title!))!.tiddler, text: "a person went on here" } }, origin);
      await save(desk, "written at the desk, and on"); await hears(phone, desk); await settled();
      expect((await standing(phone)).sort()).toEqual(["a person went on here", "written at the desk, and on"]);
    } });
  });

  test("a device that heard less never puts its shorter words in the place of the whole ones", async () => {
    const { desk, phone } = await apart();
    await hears(phone, desk);
    const away = openRepo({ backend: new MemoryBackend() }), slow = { working: await away.clone(phone.working), personal: await away.clone(phone.personal) };
    await save(desk, "written at the desk, and on"); await hears(phone, desk);
    await opens(phone);
    // The slow device hears the phone's draft with every change that stands beneath it, and its own shorter one gives way.
    await opens(slow);
    expect(await standing(slow)).toEqual(["written at the desk"]);
    await hears(slow, phone); await opens(slow);
    expect(await standing(slow)).toEqual(["written at the desk, and on"]);
    await hears(phone, slow); await opens(phone);
    expect(await standing(phone)).toEqual(["written at the desk, and on"]);
  });

  test("a closed draft stays closed over a restart, and on the other device", async () => {
    const { desk, phone } = await apart();
    await hears(desk, phone); await opens(desk);
    await close(desk);
    await opens(desk);
    expect(await standing(desk), "the desk opens again").toEqual([]);
    await hears(phone, desk); await opens(phone);
    expect(await standing(phone), "the phone opens after it heard").toEqual([]);
  });

  test("a closed draft stays closed though the other device rescued the same words before it heard", async () => {
    const { desk, phone } = await apart();
    await hears(desk, phone); await hears(phone, desk); await opens(desk);
    await close(desk);
    // Both opened over the one history before either heard the other's draft; then the desk closed its own.
    await opens(phone);
    expect(await standing(phone)).toEqual(["written at the desk"]);
    await hears(phone, desk); await hears(desk, phone);
    expect([await standing(desk), await standing(phone)]).toEqual([[], []]);
    await opens(desk); await opens(phone);
    expect([await standing(desk), await standing(phone)], "both open again").toEqual([[], []]);
  });

  test("a person's further words in the draft stand through a restart, and opening again writes nothing", async () => {
    const { desk, phone } = await apart();
    await hears(desk, phone); await opens(desk);
    const drafts = store(desk, "working"), [title] = await waiting(desk);
    await drafts.put({ tiddler: { ...(await drafts.get(title!))!.tiddler, text: "written at the desk, and on" } }, origin);
    const heads = [desk.working.heads(), desk.personal.heads()];
    await opens(desk);
    expect(await standing(desk)).toEqual(["written at the desk, and on"]);
    expect([desk.working.heads(), desk.personal.heads()]).toEqual(heads);
  });

  test("RED: words beneath a mark their hand never saw stand as one line; closed on either device, it stays closed; a page written again takes it away", async () => {
    const home = openRepo({ backend: new MemoryBackend() }), away = openRepo({ backend: new MemoryBackend() });
    const desk = { working: await home.create<LarDoc>(emptyLarDoc()), personal: await home.create<LarDoc>(emptyLarDoc()) };
    await save(desk, "old words");
    const phone = { working: await away.clone(desk.working), personal: await away.clone(desk.personal) };
    await save(desk, "written at the desk"); await store(phone, "working").tombstone(PAGE, origin);
    const lines = async (docs: Docs): Promise<unknown[]> => { const at = store(docs, "personal"); return Promise.all((await at.listVisible()).map(async (title) => { const { page, bag, tags } = (await at.get(title))!.tiddler; return [title.startsWith("$:/lares/rests-beneath/"), page, bag, tags]; })); };
    const said = [[true, PAGE, WORKING, ["$:/tags/Alert"]]];
    // Each device opens over the page's history alone, then their personal layers meet: one line, not two.
    await desk.working.merge(phone.working); await phone.working.merge(desk.working);
    await opens(desk); await opens(phone);
    await hears(desk, phone); await hears(phone, desk);
    expect([await lines(desk), await lines(phone), (await store(desk, "working").get(PAGE))!.meta?.deleted]).toEqual([said, said, true]);
    const heads = desk.personal.heads(); await opens(desk);
    expect(desk.personal.heads(), "opening again writes nothing").toEqual(heads);
    const kept = { working: await away.clone(desk.working), personal: await away.clone(desk.personal) };
    // Closed apart on both, then met: still closed, and an opening stands nothing.
    await close(desk); await close(phone); await hears(desk, phone); await hears(phone, desk);
    await opens(desk); await opens(phone);
    expect([await lines(desk), await lines(phone)]).toEqual([[], []]);
    // Where nobody closed it, the page written again while the wiki stood shut takes the line with it.
    await store(kept, "working").remove(PAGE, origin); await save(kept, "written again"); await opens(kept);
    expect(await lines(kept)).toEqual([]);
  });

  test("a clash of one line closed once stays closed over a restart", async () => {
    const { desk, phone } = await apart();
    await save(phone, "a page made anew");
    await hears(desk, phone);
    await hears(phone, desk);
    await save(desk, "the desk says"); await save(phone, "the phone says");
    await hears(desk, phone); await opens(desk);
    const live = String((await store(desk, "working").get(PAGE))!.tiddler.text), lost = live === "the desk says" ? "the phone says" : "the desk says";
    expect(await standing(desk)).toContain(lost);
    await close(desk); await opens(desk);
    expect(await standing(desk)).toEqual([]);
  });
});

test.skipIf(wikiSkip)("RED: a mark arrives over words typed here: one line stands at once, no draft; writing the page again lifts the mark and takes the line", async () => {
  const s = await shore({ working: [{ title: PAGE, text: "old words" }] });
  await s.peer("working", (theirs) => theirs.tombstone(PAGE, origin), async () => { s.type(PAGE, "typed here"); await s.rest(); });
  const lines = (): unknown[] => s.alerts().map((title) => [title.startsWith("$:/lares/rests-beneath/"), s.fields(title)["page"]]);
  expect([s.says(PAGE), s.beneath("working", PAGE), lines(), s.kept(PAGE)]).toEqual([null, "typed here", [[true, PAGE]], []]);
  s.lay({ title: PAGE, text: "written again" }); await s.rest(); await s.rest();
  expect([s.held("working", PAGE), lines()]).toEqual(["written again", []]);
  await s.stop();
});
