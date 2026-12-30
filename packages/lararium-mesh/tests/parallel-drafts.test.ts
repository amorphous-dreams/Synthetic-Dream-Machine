/**
 * TALK-STORY CONFLICT SURFACING — a concurrent edit SURFACES as attributed parallel drafts.
 *
 * `put` merges a record field by field, so two actors who set one field concurrently resolve by
 * Automerge's deterministic last-writer-wins. The CRDT may pick which value READS live; it must never
 * let the other value vanish. The store reads `getConflicts` on every field a record merge assigns and
 * answers each concurrent value as a TW5 draft (`Draft of '<title>' by <who>`, `draft.of`), attributed
 * to the actor that wrote it — the live value stays live, the losers stay reachable, nothing decides.
 */
import { describe, test, expect } from "vitest";
import { getChangesMetaSince } from "@automerge/automerge";
import type { DocHandle } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin, LarTiddlerRecord } from "../src/tiddler-store.js";
import { draftsOffLive, untouchedRescue, type ParallelDraftsChange, type RestsBeneath } from "../src/parallel-drafts.js";
import { save as automergeSave } from "@automerge/automerge";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** Equal as TW5 reads a field: an instant (L2: a `Date`) by its time, anything else by identity. */
const sameValue = (a: unknown, b: unknown): boolean =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;

const TITLE = "lar:///t/story";
const origin: ChangeOrigin = { kind: "tw-local", instanceId: "test" };

const rec = (text: string, modifier: string, modified = "20261005000000000"): LarTiddlerRecord =>
  ({ tiddler: { title: TITLE, text, modifier, modified } });

/** Two peers on one history: B is a clone of A, so each writes under its own actor. */
async function twoPeers(): Promise<{ a: AutomergeDocStore; b: AutomergeDocStore; ha: DocHandle<LarDoc>; hb: DocHandle<LarDoc> }> {
  const repo = openRepo({ backend: new MemoryBackend() });
  const ha = await repo.create<LarDoc>(emptyLarDoc());
  const hb = await repo.clone(ha);
  return { a: new AutomergeDocStore(ha, "bag-a"), b: new AutomergeDocStore(hb, "bag-a"), ha, hb };
}

describe("★ a concurrent edit surfaces as attributed parallel drafts ★", () => {
  test("two actors set one field concurrently: after the merge BOTH values stay reachable, attributed", async () => {
    const { a, b, ha, hb } = await twoPeers();
    await a.put(rec("base", "Root"), origin);
    hb.merge(ha);

    const seen: ParallelDraftsChange[] = [];
    a.onParallelDrafts((c) => { seen.push(c); });

    await a.put(rec("from Alice", "Alice", "20261005000000001"), origin);
    await b.put(rec("from Bob", "Bob", "20261005000000002"), origin);
    ha.merge(hb);

    const live = (await a.get(TITLE))!.tiddler.text;
    expect(["from Alice", "from Bob"]).toContain(live);

    const drafts = a.parallelDrafts(TITLE);
    expect(drafts.map((d) => d.tiddler.title).sort()).toEqual([
      expect.stringMatching(/^Draft of 'lar:\/\/\/t\/story' by Alice #[0-9a-f]{8}$/),
      expect.stringMatching(/^Draft of 'lar:\/\/\/t\/story' by Bob #[0-9a-f]{8}$/),
    ]);
    expect(b.parallelDrafts(TITLE).map((d) => d.tiddler.title), "the other device names them alike once it hears").toEqual([]);
    hb.merge(ha);
    expect(b.parallelDrafts(TITLE).map((d) => d.tiddler.title).sort()).toEqual(drafts.map((d) => d.tiddler.title).sort());
    const byWho = Object.fromEntries(drafts.map((d) => [String(d.tiddler.modifier), d.tiddler]));
    expect(byWho["Alice"]!.text).toBe("from Alice");
    expect(byWho["Bob"]!.text).toBe("from Bob");
    for (const d of drafts) {
      expect(d.tiddler["draft.of"]).toBe(TITLE);
      expect(d.tiddler["draft.title"]).toBe(TITLE);
      expect(String(d.tiddler["lar-conflict-actor"])).toMatch(/^[0-9a-f]+$/);
      expect(String(d.tiddler["lar-conflict-fields"]).split(" ")).toEqual(expect.arrayContaining(["text", "modifier"]));
    }
    // Exactly one draft's `text` reads live; the other is the loser, kept. (Each key resolves on its
    // own, so `lar-conflict-live` names the fields per draft rather than one winner per record.)
    const liveFieldsOf = (d: LarTiddlerRecord) => String(d.tiddler["lar-conflict-live"]).split(" ");
    expect(drafts.filter((d) => liveFieldsOf(d).includes("text")).map((d) => d.tiddler.text)).toEqual([live]);
    expect(drafts[0]!.tiddler["lar-conflict-actor"]).not.toBe(drafts[1]!.tiddler["lar-conflict-actor"]);

    // The merge raised the surface once, naming this bag and title.
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.at(-1)!.title).toBe(TITLE);
    expect(seen.at(-1)!.bag).toBe("bag-a");
    expect(seen.at(-1)!.drafts).toHaveLength(2);
  });

  test("a concurrent CREATE of one title surfaces both whole records as drafts", async () => {
    const { a, b, ha, hb } = await twoPeers();
    await a.put(rec("Alice's first", "Alice"), origin);
    await b.put(rec("Bob's first", "Bob"), origin);
    ha.merge(hb);
    const drafts = a.parallelDrafts(TITLE);
    expect(drafts.map((d) => d.tiddler.text).sort()).toEqual(["Alice's first", "Bob's first"]);
    expect(drafts.every((d) => String(d.tiddler["lar-conflict-fields"]) === "*")).toBe(true);
  });

  test("the live writer re-saving its own value does not erase the loser", async () => {
    const { a, b, ha, hb } = await twoPeers();
    await a.put(rec("base", "Root"), origin);
    hb.merge(ha);
    await a.put(rec("from Alice", "Alice", "20261005000000001"), origin);
    await b.put(rec("from Bob", "Bob", "20261005000000002"), origin);
    ha.merge(hb);
    const live = (await a.get(TITLE))!.tiddler;

    // A save that moves only `modified` re-sends every other field unchanged.
    await a.put({ tiddler: { ...live, modified: "20261005000000009" } }, origin);
    const texts = a.parallelDrafts(TITLE).map((d) => d.tiddler.text).sort();
    expect(texts).toEqual(["from Alice", "from Bob"]);
  });

  test("CONTROL — a non-concurrent overwrite surfaces no draft", async () => {
    const { a, b, ha, hb } = await twoPeers();
    await a.put(rec("base", "Root"), origin);
    hb.merge(ha);
    const seen: ParallelDraftsChange[] = [];
    a.onParallelDrafts((c) => { seen.push(c); });

    await a.put(rec("from Alice", "Alice", "20261005000000001"), origin);
    hb.merge(ha);                       // Bob sees Alice's edit first …
    await b.put(rec("from Bob", "Bob", "20261005000000002"), origin);
    ha.merge(hb);                       // … so his overwrite follows it causally.

    expect((await a.get(TITLE))!.tiddler.text).toBe("from Bob");
    expect(a.parallelDrafts(TITLE)).toEqual([]);
    expect(seen).toEqual([]);
  });

  test("a projection that reads drafts hears the store's surfacing through `addProjection`; `draftsOffLive` keeps only the loser", async () => {
    const { a, b, ha, hb } = await twoPeers();
    await a.put(rec("base", "Root"), origin);
    hb.merge(ha);
    const heard: ParallelDraftsChange[] = [];
    const off = a.addProjection({ onUriChanged: () => {}, onParallelDrafts: (c: ParallelDraftsChange) => { heard.push(c); } } as never);

    await a.put(rec("from Alice", "Alice", "20261005000000001"), origin);
    await b.put(rec("from Bob", "Bob", "20261005000000002"), origin);
    ha.merge(hb);
    expect(heard.length).toBeGreaterThan(0);
    const live = (await a.get(TITLE))!.tiddler;
    const kept = draftsOffLive(heard.at(-1)!.drafts);
    // The `text` loser is always kept; last-writer-wins resolves each key on its own, so in a mosaic
    // the other actor's draft carries an off-live value too — and every kept draft carries one.
    expect(kept.map((d) => d.tiddler.text)).toContain(live.text === "from Alice" ? "from Bob" : "from Alice");
    for (const d of kept) {
      const fields = String(d.tiddler["lar-conflict-fields"]).split(" ");
      expect(fields.some((f) => !sameValue(d.tiddler[f], live[f]))).toBe(true);
    }
    const dropped = heard.at(-1)!.drafts.filter((d) => !kept.includes(d));
    for (const d of dropped) {
      for (const f of String(d.tiddler["lar-conflict-fields"]).split(" ")) expect(sameValue(d.tiddler[f], live[f]), f).toBe(true);
    }

    // The unsubscribe the projection holds silences its draft hearing too.
    off();
    const before = heard.length;
    await a.put(rec("Alice again", "Alice", "20261005000000003"), origin);
    await b.put(rec("Bob again", "Bob", "20261005000000004"), origin);
    ha.merge(hb);
    expect(heard.length).toBe(before);
  });

  test("CONTROL — a plain projection (no draft reader) registers exactly as before", async () => {
    const { a } = await twoPeers();
    const seen: string[] = [];
    const off = a.addProjection({ onUriChanged: (c) => { seen.push(c.title); } });
    await a.put(rec("base", "Root"), origin);
    expect(seen).toContain(TITLE);
    off();
  });
});

describe("a plain delete that arrives over words its writer never saw", () => {
  type Act = (store: AutomergeDocStore, handle: DocHandle<LarDoc>) => Promise<unknown>;
  const del: Act = (store) => store.remove(TITLE, origin);
  const save = (text: string, modifier = "Alice", modified = "20261005000000001"): Act => (store) => store.put(rec(text, modifier, modified), origin);
  /** A holds the page, then `mine`; B, a clone of the page as it stood (`after` it, where it heard mine), then acts. A hears B. */
  async function meet(mine: readonly Act[], theirs: readonly Act[], heard = false) {
    const { a, b, ha, hb } = await twoPeers();
    await a.put(rec("base", "Root"), origin);
    hb.merge(ha);
    const raised: LarTiddlerRecord[] = [];
    a.onParallelDrafts((change) => { raised.push(...change.drafts); });
    for (const act of mine) await act(a, ha);
    if (heard) hb.merge(ha);
    for (const act of theirs) await act(b, hb);
    ha.merge(hb);
    return { a, b, ha, hb, raised, live: (await a.get(TITLE))?.tiddler.text ?? null };
  }

  test("leaves the page gone, and the words come back as one whole draft beside it", async () => {
    const { live, raised } = await meet([save("one"), save("from Alice")], [del]);
    expect(live).toBeNull();
    expect(draftsOffLive(raised)).toHaveLength(1);
    expect(raised[0]!.tiddler).toMatchObject({ text: "from Alice", modifier: "Alice", "draft.of": TITLE, "draft.title": TITLE, "lar-conflict-fields": "*" });
  });

  test("RED: a mark over words its hand never saw makes no draft and names them; a mark that saw them, and one lifted since, name nothing", async () => {
    const mark: Act = (store) => store.tombstone(TITLE, origin);
    const lostOn = (store: AutomergeDocStore): unknown[] => { const said: unknown[] = [], offs = [store.onParallelDrafts((c) => { said.push(...c.drafts); }), store.onRestsBeneath((c) => { said.push(c); })]; store.surfaceLost(); for (const off of offs) off(); return said; };
    const heard: RestsBeneath[] = [];
    const apart = await meet([(store) => { store.onRestsBeneath((c) => { heard.push(c); }); return Promise.resolve(); }, save("from Alice")], [mark]);
    expect([apart.raised, heard.map((c) => c.title), (await apart.a.get(TITLE))?.meta?.deleted, (await apart.a.get(TITLE))?.tiddler.text]).toEqual([[], [TITLE], true, "from Alice"]);
    const arrived = [...heard];
    apart.hb.merge(apart.ha);
    expect([lostOn(apart.a), lostOn(apart.b)], "both devices read one answer, the same as arrived").toEqual([arrived, arrived]);
    const saw = await meet([save("from Alice")], [mark], true);
    expect([saw.raised, lostOn(saw.a)]).toEqual([[], []]);
    await apart.ha.change((doc) => { delete (doc.tiddlers[TITLE] as { meta?: unknown }).meta; });
    expect(lostOn(apart.a)).toEqual([]);
  });

  test("RED: a page marked beside an edit comes back when somebody who read the mark writes it again; a mark raised at that moment by a hand that never met the first still holds", async () => {
    const mark: Act = (store) => store.tombstone(TITLE, origin);
    const reads = async (store: AutomergeDocStore): Promise<unknown> => { const held = await store.get(TITLE); return [held?.tiddler.text, held?.meta?.deleted]; };
    // Over bytes, as a device hears: a clone in memory shares its source's list of conflicts.
    const clone = async (of: DocHandle<LarDoc>) => { const handle = await openRepo({ backend: new MemoryBackend() }).import<LarDoc>(automergeSave(of.doc()!)); return { handle, store: new AutomergeDocStore(handle, "bag-a") }; };
    const forked = async () => {
      const { a, b, ha, hb } = await twoPeers();
      await a.put(rec("base", "Root"), origin); hb.merge(ha);
      await save("from Alice")(a, ha); const third = await clone(ha);
      await mark(b, hb); ha.merge(hb);
      return { a, b, ha, hb, third };
    };
    const madeApart = async () => {
      const { a, b, ha, hb } = await twoPeers();
      await save("mine")(a, ha); const third = await clone(ha);
      await save("theirs", "Bob")(b, hb); await mark(b, hb); ha.merge(hb);
      return { a, b, ha, hb, third };
    };
    // Which copy shows falls by the devices' random names, so each case stands a few times.
    for (const [name, stand] of [["an edit beside a mark", forked], ["two makings", madeApart]] as const) for (const road of ["plain", "at its heads"] as const) for (let pass = 0; pass < 4; pass++) {
      const at = await stand(), says = `${name}, ${road}`;
      expect((await reads(at.a) as unknown[])[1], `${says}: marked`).toBe(true);
      await mark(at.third.store, at.third.handle);
      await at.a.writeFamily([rec("written again", "Alice", "20261005000000009")], [], origin, road === "plain" ? {} : { base: at.a.headsNow()! });
      at.hb.merge(at.ha);
      expect([says, await reads(at.a), await reads(at.b)]).toEqual([says, ["written again", undefined], ["written again", undefined]]);
      at.third.handle.merge(at.ha); at.ha.merge(at.third.handle);
      expect([says, await reads(at.a), await reads(at.third.store)]).toEqual([says, ["written again", true], ["written again", true]]);
    }
  });

  test("raises them too where the deleter wrote the page anew, or two hands deleted it", async () => {
    const anew = await meet([save("from Alice")], [del, save("a new page", "Bob")]);
    expect([anew.live, anew.raised.map((d) => d.tiddler.text)]).toEqual(["a new page", ["from Alice"]]);
    const twice = await meet([save("from Alice")], [async (store, handle) => {
      const third = await openRepo({ backend: new MemoryBackend() }).clone(handle);
      await del(new AutomergeDocStore(third, "bag-a"), third); await del(store, handle);
      handle.merge(third);
    }]);
    expect(twice.raised).toHaveLength(1);
  });

  test.each([
    ["the deleter had heard them", [save("from Alice")], [del], true],
    ["nobody had edited since", [], [del], false],
    ["only the stamps moved", [save("base", "Alice")], [del], false],
    ["the deleter went on from them first", [save("from Alice")], [save("from Alice, and on", "Bob"), del], true],
    ["the page stood set aside here", [save("from Alice"), (store: AutomergeDocStore) => store.tombstone(TITLE, origin)], [del], false],
    ["this store's own hand deletes", [save("from Alice"), del], [], false],
  ] as const)("raises nothing where %s", async (_name, mine, theirs, heard) => {
    const { raised } = await meet(mine as readonly Act[], theirs as readonly Act[], heard);
    expect(raised).toEqual([]);
  });

  test("raises nothing where one of two deleters had heard them, whichever reads first", async () => {
    for (let round = 0; round < 12; round++) {
      const raised: LarTiddlerRecord[] = [];
      const { a, b, ha, hb } = await twoPeers();
      await a.put(rec("base", "Root"), origin); hb.merge(ha);
      await a.put(rec("from Alice", "Alice"), origin);
      const heard = await openRepo({ backend: new MemoryBackend() }).clone(ha);
      await del(new AutomergeDocStore(heard, "bag-a"), heard); await del(b, hb);
      heard.merge(hb);
      a.onParallelDrafts((change) => { raised.push(...change.drafts); });
      ha.merge(heard);
      expect(raised, `round ${round}`).toEqual([]);
    }
  });

  /** What a store that opens over `handle` hears of the history. */
  const opened = (handle: DocHandle<LarDoc>): LarTiddlerRecord[] => {
    const raised: LarTiddlerRecord[] = [], store = new AutomergeDocStore(handle, "bag-a");
    store.onParallelDrafts((change) => { raised.push(...draftsOffLive(change.drafts)); });
    store.surfaceLost(); store.dispose();
    return raised;
  };
  const texts = (raised: readonly LarTiddlerRecord[]): unknown[] => raised.map((d) => d.tiddler.text);

  test("met while no store stood reads the same at each opening, on either device; a history that lost nothing raises nothing", async () => {
    const { a, b, ha, hb } = await twoPeers();
    await a.put(rec("base", "Root"), origin); hb.merge(ha);
    await a.put(rec("from Alice", "Alice"), origin);
    await b.put({ tiddler: { title: "other", text: "a wave that drops nothing" } }, origin); ha.merge(hb);
    expect(opened(ha)).toEqual([]);
    a.dispose();
    await del(b, hb); ha.merge(hb); hb.merge(ha);
    expect(texts(opened(ha))).toEqual(["from Alice"]);
    expect(opened(ha)).toEqual(opened(hb));
  });

  test("a page deleted, made anew and deleted again answers for each making apart", async () => {
    const { a, b, ha, hb } = await twoPeers();
    a.dispose();
    await a.put(rec("base", "Root"), origin); await a.remove(TITLE, origin); await a.put(rec("made anew", "Root"), origin); hb.merge(ha);
    await a.put(rec("from Alice", "Alice"), origin);
    await del(b, hb); ha.merge(hb);
    expect(texts(opened(ha))).toEqual(["from Alice"]);
  });

  test("RED: an edit that reaches a device after its own delete stands there as a draft too, the one the editor's device makes", async () => {
    const { a, b, ha, hb } = await twoPeers();
    await a.put(rec("base", "Root"), origin); hb.merge(ha);
    const heard = { a: [] as LarTiddlerRecord[], b: [] as LarTiddlerRecord[] };
    a.onParallelDrafts((change) => { heard.a.push(...draftsOffLive(change.drafts)); });
    b.onParallelDrafts((change) => { heard.b.push(...draftsOffLive(change.drafts)); });
    await a.put(rec("from Alice", "Alice"), origin);
    await del(b, hb);
    hb.merge(ha); ha.merge(hb);
    expect(texts(heard.a), "the editor's device").toEqual(["from Alice"]);
    expect(heard.b, "the deleter's device").toEqual(heard.a);
  });

  test("a device that comes back to a day of drafts, each made and closed meanwhile, walks no history for them; one hand's late words among them still stand", async () => {
    const { a, b, ha, hb } = await twoPeers();
    await a.put(rec("base", "Root"), origin); hb.merge(ha);
    const heard: LarTiddlerRecord[] = [];
    b.onParallelDrafts((change) => { heard.push(...draftsOffLive(change.drafts)); });
    for (let i = 0; i < 100; i++) {
      const draft = (text: string): LarTiddlerRecord => ({ tiddler: { title: `Draft ${i}`, text } }) as LarTiddlerRecord;
      await a.put(draft("begun"), origin); await a.put(draft("begun and done"), origin); await a.remove(`Draft ${i}`, origin);
    }
    const spent = process.cpuUsage(); hb.merge(ha);
    const { user, system } = process.cpuUsage(spent);
    expect(heard).toEqual([]);
    expect((user + system) / 1e6, "seconds of work").toBeLessThan(3);
  });

  test("a page made, deleted by one hand and edited beside that by another, all met in one arrival: the late words stand as a draft", async () => {
    const repo = openRepo({ backend: new MemoryBackend() }), ha = await repo.create<LarDoc>(emptyLarDoc()), hb = await repo.clone(ha), hc = await repo.clone(ha);
    const [a, b, c] = [ha, hb, hc].map((handle) => new AutomergeDocStore(handle, "bag-a")) as [AutomergeDocStore, AutomergeDocStore, AutomergeDocStore], heard: LarTiddlerRecord[] = [];
    c.onParallelDrafts((change) => { heard.push(...draftsOffLive(change.drafts)); });
    await a.put(rec("base", "Root"), origin); hb.merge(ha);
    await b.put(rec("from Bea", "Bea"), origin);
    await del(a, ha); ha.merge(hb); hc.merge(ha);
    expect(texts(heard)).toEqual(["from Bea"]);
  });

  test("a later piece of that edit names each shorter reading it stands over, and a hand's own words in the draft count as touched", async () => {
    const { a, b, ha, hb } = await twoPeers();
    await a.put(rec("base", "Root"), origin); hb.merge(ha);
    const heard: Array<{ draft: LarTiddlerRecord; earlier: readonly string[] }> = [];
    b.onParallelDrafts((change) => { heard.push({ draft: change.drafts[0]!, earlier: change.earlier!() }); });
    await del(b, hb);
    for (const text of ["from", "from Alice", "from Alice, whole"]) { await a.put(rec(text, "Alice"), origin); hb.merge(ha); }
    expect(texts(heard.map(({ draft }) => draft))).toEqual(["from", "from Alice", "from Alice, whole"]);
    const words = heard.map(({ draft }) => draft.tiddler["lar-conflict-words"]);
    expect(heard.map(({ earlier }) => [...earlier].sort())).toEqual([[], [words[0]], [words[0], words[1]].sort()]);
    const { tiddler } = heard[0]!.draft;
    expect([tiddler, { ...tiddler, text: "written on" }, { ...tiddler, "draft.title": "another name" }].map(untouchedRescue)).toEqual([true, false, false]);
  });

  test("three hands on one line, or one field, met one after another in any order: each version that reads nowhere gets raised as it arrives", async () => {
    for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) for (const field of ["text", "caption"]) {
      const repo = openRepo({ backend: new MemoryBackend() }), first = await repo.create<LarDoc>(emptyLarDoc());
      const page = (word: string): LarTiddlerRecord => ({ tiddler: { title: TITLE, text: "same\n", [field]: field === "text" ? `one\n${word}\nthree\n` : word } }) as LarTiddlerRecord;
      await new AutomergeDocStore(first, "bag-a").put(page("base"), origin);
      const hands = await Promise.all(["A", "B", "C"].map(async (word) => { const handle = await repo.clone(first); await new AutomergeDocStore(handle, "bag-a").put(page(word), origin); return handle; }));
      const listener = await repo.clone(first), store = new AutomergeDocStore(listener, "bag-a"), word = ({ tiddler }: LarTiddlerRecord): string => String(tiddler[field]).replace(/^one\n|\nthree\n$/g, "");
      const heard = new Set<string>();
      store.onParallelDrafts((change) => { for (const draft of draftsOffLive(change.drafts)) heard.add(word(draft)); });
      for (const at of order) listener.merge(hands[at]!);
      expect([...new Set([...heard, word((await store.get(TITLE))!)])].sort(), `${field}, in the order ${order}`).toEqual(["A", "B", "C"]);
    }
  });

  test("an edit inside a copy the page does not show gets raised as it arrives", async () => {
    for (let go = 0; go < 6; go++) {
      const { a, b, ha, hb } = await twoPeers(), heard: LarTiddlerRecord[] = [];
      await a.put(rec("from Alice", "Alice"), origin); await b.put(rec("from Bea", "Bea"), origin); ha.merge(hb);
      a.onParallelDrafts((change) => { heard.push(...draftsOffLive(change.drafts)); });
      await b.put(rec("from Bea, whole", "Bea"), origin); ha.merge(hb);
      expect([...texts(heard), (await a.get(TITLE))!.tiddler.text]).toContain("from Bea, whole");
    }
  });

  test("a second delete that arrives later finds the same draft", async () => {
    for (let round = 0; round < 8; round++) {
      const { a, b, ha, hb } = await twoPeers();
      a.dispose();
      await a.put(rec("base", "Root"), origin); hb.merge(ha);
      const hc = await openRepo({ backend: new MemoryBackend() }).clone(ha);
      await a.put(rec("from Alice", "Alice"), origin);
      await del(b, hb); await del(new AutomergeDocStore(hc, "bag-a"), hc);
      ha.merge(hb); const first = opened(ha);
      ha.merge(hc); const second = opened(ha);
      expect(first).toHaveLength(1);
      expect(second.map((d) => d.tiddler.title), `round ${round}`).toEqual(first.map((d) => d.tiddler.title));
    }
  });

  test("two edits no delete saw come back as one page holding both", async () => {
    const { a, b, ha, hb } = await twoPeers();
    a.dispose();
    await a.put(rec("one\ntwo\nthree", "Root"), origin); hb.merge(ha);
    const hc = await openRepo({ backend: new MemoryBackend() }).clone(ha);
    await a.put(rec("ONE\ntwo\nthree", "Alice"), origin);
    await new AutomergeDocStore(hc, "bag-a").put(rec("one\ntwo\nTHREE", "Cleo"), origin);
    await del(b, hb); ha.merge(hb); ha.merge(hc);
    expect(texts(opened(ha))).toEqual(["ONE\ntwo\nTHREE"]);
  });

  test("saves that crossed while no store stood raise their draft at an opening, under words a later edit to another field leaves alone", async () => {
    for (let round = 0; round < 8; round++) {
      const { a, b, ha, hb } = await twoPeers();
      await a.put(rec("base", "Root"), origin); hb.merge(ha);
      await a.put(rec("from Alice", "Alice"), origin);
      a.dispose();
      await b.put(rec("from Bob", "Bob"), origin); ha.merge(hb);
      const raised = opened(ha), woken = new AutomergeDocStore(ha, "bag-a"), live = (await woken.get(TITLE))!.tiddler;
      expect([live.text, ...texts(raised)].sort(), `round ${round}`).toEqual(["from Alice", "from Bob"]);
      await woken.put({ tiddler: { ...live, caption: "later" } }, origin);
      expect(opened(ha).map((d) => d.tiddler["lar-conflict-words"])).toEqual(raised.map((d) => d.tiddler["lar-conflict-words"]));
    }
  });

  test("two devices that rescue the same words make one record, and a hand that closes it on one closes it on both", async () => {
    const { a, b, ha, hb } = await twoPeers();
    const draft = { tiddler: { title: "Draft of 'x' #1", text: "rescued", "draft.of": "x", "lar-conflict-words": "w1", modified: new Date(0) } } as unknown as LarTiddlerRecord;
    const before = getChangesMetaSince(ha.doc()!, []).length;
    await a.writeFamily([draft], [], origin, { born: true });
    expect(getChangesMetaSince(ha.doc()!, []).length - before, "one write, one change").toBe(1);
    expect(a.everHeldWords("w1")).toBe(true);
    await a.remove(draft.tiddler.title, origin);
    expect(a.everHeldWords("w1")).toBe(true);
    await b.writeFamily([draft], [], origin, { born: true });
    expect((await b.get(draft.tiddler.title))?.tiddler.text).toBe("rescued");
    ha.merge(hb); hb.merge(ha);
    expect([await a.get(draft.tiddler.title), await b.get(draft.tiddler.title)]).toEqual([null, null]);
    // A title that stood before takes a plain write, so words brought back on purpose stand.
    await a.writeFamily([draft], [], origin, { born: true });
    expect((await a.get(draft.tiddler.title))?.tiddler.text).toBe("rescued");
  });

  test("ten devices that hold the same words write one title with the same record", async () => {
    const { ha } = await (async () => { const r = await twoPeers(); await r.a.put(rec("base", "Root"), origin); return r; })();
    const repo = openRepo({ backend: new MemoryBackend() });
    const phone = await repo.clone(ha);
    await save("from Alice")(new AutomergeDocStore(ha, "bag-a"), ha);
    const crowd = await Promise.all(Array.from({ length: 10 }, async () => await repo.clone(ha)));
    await del(new AutomergeDocStore(phone, "bag-a"), phone);
    const raised = crowd.flatMap((handle) => { const got: LarTiddlerRecord[] = []; new AutomergeDocStore(handle, "bag-a").onParallelDrafts((c) => { got.push(...c.drafts); }); handle.merge(phone); return got; });
    expect(raised).toHaveLength(10);
    expect(new Set(raised.map((d) => JSON.stringify(d.tiddler))).size).toBe(1);
  });

  test("two devices whose copies differ in stamps alone name one title, and the writer stands as a field", async () => {
    const { a, ha } = await twoPeers();
    await a.put(rec("base", "Root"), origin);
    const [phone, studio] = [await openRepo({ backend: new MemoryBackend() }).clone(ha), await openRepo({ backend: new MemoryBackend() }).clone(ha)];
    await a.put(rec("done", "Alice", "20261005000000001"), origin);
    await new AutomergeDocStore(studio, "bag-a").put(rec("done", "Bob", "20261005000000002"), origin);
    await del(new AutomergeDocStore(phone, "bag-a"), phone);
    const raised = [ha, studio].flatMap((handle) => { const got: LarTiddlerRecord[] = []; new AutomergeDocStore(handle, "bag-a").onParallelDrafts((c) => { got.push(...c.drafts); }); handle.merge(phone); return got; });
    expect(raised.map((d) => d.tiddler.modifier)).toEqual(["Alice", "Bob"]);
    expect(new Set(raised.map((d) => d.tiddler.title)).size).toBe(1);
  });

  test("different words take different titles", async () => {
    const [one, two] = [await meet([save("one")], [del]), await meet([save("two")], [del])];
    expect(one.raised[0]!.tiddler.title).not.toBe(two.raised[0]!.tiddler.title);
  });
});
