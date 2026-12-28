/**
 * lost-words-come-back-once — a wiki that opens asks each layer it writes what its history lost, and a person meets each answer one time.
 *
 * Two devices hold one wiki's working and draft layers. They write apart with no wiki open, then meet; each case opens a wiki over what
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

const SLUG = "apart", WORKING = wikiSlotUri(SLUG, "working"), DRAFT = wikiSlotUri(SLUG, "draft"), PAGE = "lar:///t/page", HEARD = "lar:///t/heard";
const origin = { kind: "tw-local", instanceId: "a-hand" } as const;
type Docs = { readonly working: DocHandle<LarDoc>; readonly draft: DocHandle<LarDoc> };

const store = (docs: Docs, kind: keyof Docs) => new AutomergeDocStore(docs[kind], kind === "draft" ? DRAFT : WORKING);
const save = (docs: Docs, text: string) => store(docs, "working").put({ tiddler: { title: PAGE, text } }, origin);
const standing = async (docs: Docs): Promise<string[]> => {
  const drafts = store(docs, "draft");
  return Promise.all((await drafts.listVisible()).map(async (title) => String((await drafts.get(title))!.tiddler.text)));
};
const close = async (docs: Docs): Promise<void> => { const drafts = store(docs, "draft"); for (const title of await drafts.listVisible()) await drafts.remove(title, origin); };
const hears = async (one: Docs, other: Docs): Promise<void> => { await one.working.merge(other.working); await one.draft.merge(other.draft); };

/** Both devices hold two pages; then one writes on in the first and the other deletes both, neither hearing the other. */
async function apart(): Promise<{ desk: Docs; phone: Docs }> {
  const home = openRepo({ backend: new MemoryBackend() }), away = openRepo({ backend: new MemoryBackend() });
  const desk = { working: await home.create<LarDoc>(emptyLarDoc()), draft: await home.create<LarDoc>(emptyLarDoc()) };
  await save(desk, "old words");
  await store(desk, "working").put({ tiddler: { title: HEARD, text: "words the phone heard whole" } }, origin);
  const phone = { working: await away.clone(desk.working), draft: await away.clone(desk.draft) };
  await save(desk, "written at the desk");
  for (const title of [PAGE, HEARD]) await store(phone, "working").remove(title, origin);
  return { desk, phone };
}

describe.skipIf(wikiSkip)(`lost words come back once${skipNote}`, () => {
  const open: Array<() => Promise<void>> = [];
  afterEach(async () => { for (const end of open.splice(0)) await end(); });

  /** One opening of the wiki at a device, and its close. `late` binds the draft layer only once the wiki stands. */
  const opens = async (docs: Docs, { late = false }: { late?: boolean } = {}): Promise<void> => {
    const composite = new CompositeStore(), draft = { slot: DRAFT, handle: docs.draft };
    const laid = layIslandComposition({ composite, recipe: { wikiSlug: SLUG }, ready: [{ slot: WORKING, handle: docs.working }, ...(late ? [] : [draft])] });
    const seed = await readIslandSeed(composite, []);
    const tw5 = await bootTestWiki({ seed: seed.preloads });
    const { adaptor } = mountIslandShore(tw5, laid, seed);
    const end = async (): Promise<void> => { await adaptor.stop(); tw5.dispose(); };
    open.push(end);
    await seedDrained(tw5);
    if (late) await standLayersOf(laid, new Map())([draft]);
    open.pop();
    await end();
  };

  test("the words stand as a draft at the opening, though the draft layer joins after the wiki stands", async () => {
    for (const late of [false, true]) {
      const { desk, phone } = await apart();
      await hears(desk, phone);
      expect(await standing(desk)).toEqual([]);
      await opens(desk, { late });
      expect([await store(desk, "working").get(PAGE), await standing(desk)], `late ${late}`).toEqual([null, ["written at the desk"]]);
    }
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
    await hears(desk, phone); await opens(desk);
    await close(desk);
    // The phone hears the page's history alone: the draft layer still travels when it opens.
    await phone.working.merge(desk.working); await opens(phone);
    expect(await standing(phone)).toEqual(["written at the desk"]);
    await hears(phone, desk); await hears(desk, phone);
    expect([await standing(desk), await standing(phone)]).toEqual([[], []]);
    await opens(desk); await opens(phone);
    expect([await standing(desk), await standing(phone)], "both open again").toEqual([[], []]);
  });

  test("a person's further words in the draft stand through a restart, and opening again writes nothing", async () => {
    const { desk, phone } = await apart();
    await hears(desk, phone); await opens(desk);
    const drafts = store(desk, "draft"), [title] = await drafts.listVisible();
    await drafts.put({ tiddler: { ...(await drafts.get(title!))!.tiddler, text: "written at the desk, and on" } }, origin);
    const heads = [desk.working.heads(), desk.draft.heads()];
    await opens(desk);
    expect(await standing(desk)).toEqual(["written at the desk, and on"]);
    expect([desk.working.heads(), desk.draft.heads()]).toEqual(heads);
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
