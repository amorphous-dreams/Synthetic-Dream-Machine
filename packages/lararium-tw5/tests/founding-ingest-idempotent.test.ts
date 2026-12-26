/**
 * THE FOUNDING INGESTS, IDEMPOTENTLY (operator, 2026-12-09, reorg §0: "If there are files in the NEW pono evergreen homes of
 * realms/ and faces/ then the founding idempotently ingests. New era governs.").
 *
 * A founding pours each wiki leaf under `faces/<pet>/` and `realms/<pet>/` as INGEST waves with no synced base (a founding
 * clears the hearth, so no Synced tree stands). What "same" means at that pour (reorg "What 'same' means at ingest"):
 *
 *   1. the compare reads every field but the hot stamps (`STAMP_FIELDS`: created, creator, modified, modifier), which merge
 *      last-writer-wins: a file whose other fields equal the record the bag holds writes NOTHING, a stamp-only difference
 *      included, so a second founding over the same tree adds no heads to the bag's document;
 *   2. the ingest never mints a stamp: a field the file lacks stays absent, on the first pour too;
 *   3. a file equal to the record the FLOOR answers beneath an empty bag writes no live entry (the founding IS the re-pour;
 *      the floor answers beneath).
 *
 * Reds: the second pour over an unchanged tree lands nothing and the document's heads stay put; a file carrying only a
 * stamp change lands nothing; a floor-equal file writes no entry. Controls: a real field change lands, with the file's own
 * stamps; a file the floor never held lands.
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { carrierHash } from "@lararium/mesh/crypto";
import { type CapabilityAccess, type CapabilityVerifyResult } from "@lararium/mesh/capability";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { type VerbContext, VerbTable } from "../src/verb-dispatcher.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { registerActionReactors, makeTw5Deserializer } from "../src/action-handler.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const BAG = "lar:///ha.ka.ba/wikis/daemon/working";
const FLOOR = "lar:///ha.ka.ba/bags/floor";
const T = (n: string): string => `lar:///ha.ka.ba/t/founding/${n}`;

/** The face's wiki leaf on disk, as the founding reads it: one `.tid` per record. Most carry no stamps (as 2,479 of the
 *  engineer face's 2,702 records do); one carries both. */
const TREE: ReadonlyArray<{ readonly uri: string; readonly text: string }> = [
  { uri: T("plain"), text: `title: ${T("plain")}\ntags: alpha beta\n\nno stamps on disk\n` },
  { uri: T("stamped"), text: `created: 20261201000000000\nmodified: 20261202000000000\ntitle: ${T("stamped")}\n\nstamped on disk\n` },
  { uri: T("typed"), text: `title: ${T("typed")}\ntype: text/vnd.tiddlywiki\ncaption: Typed\n\ncustom fields ride\n` },
];

/** A MEMETIC carrier (`.mem`): a root and one ahu slot, its stamps (where it carries any) in its toml meta. */
const M = (n: string): string => `lar:///t.founding.memes/${n}`;
const meme = (n: string, prose: string, meta = ""): { uri: string; text: string; ext: string } => ({
  uri: M(n), ext: ".mem",
  text: `<<^ code=\`&#x0001;\` from=\`?\` to=\`${M(n)}\`>>\n<<^ code=\`&#x0002;\`>>\n\n` +
    "```toml meta\n" + `uri-path = "t.founding.memes/${n}"\n${meta}` + "```\n\n" +
    `! ${n}\n\n${prose}\n\n<<~ ahu slot=\`#/part\`>>\n\n!! Part\n\nthe part's words\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`,
});
const MEMES = [meme("bare", "no stamps in this meme"), meme("stamped", "a stamped meme", "modified = \"20261202000000000\"\n")];

/** A PACK (`.json`): one file holding foreign-titled members, its membership riding aside. */
const P = (n: string): string => `lar:///t.founding.pack/${n}`;
const pack = (members: ReadonlyArray<Record<string, unknown>>): { uri: string; text: string; ext: string } =>
  ({ uri: P("bundle"), ext: ".json", text: `${JSON.stringify(members, null, 2)}\n` });
const MEMBERS = [
  { title: P("one"), text: "the first member" },
  { title: P("two"), text: "the second member", modified: "20261202000000000", tags: "alpha" },
];

const allowCap = async (_a: CapabilityAccess, _b: string): Promise<CapabilityVerifyResult> => ({ ok: true });

describe.skipIf(wikiSkip)(`a founding ingests the new-era tree idempotently${skipNote}`, () => {
  let engine: TW5Engine;
  let repo: ReturnType<typeof openRepo>;
  beforeAll(async () => { engine = await bootTestWiki(); repo = openRepo({ backend: new MemoryBackend() }); });
  afterAll(async () => { await repo?.shutdown(); });

  async function rig(floor: ReadonlyArray<Record<string, unknown>> = []): Promise<{ composite: CompositeStore; store: AutomergeDocStore; table: VerbTable }> {
    const composite = new CompositeStore();
    const store = new AutomergeDocStore(await repo.create(emptyLarDoc()), BAG);
    const lower = new MemoryTiddlerStore(FLOOR);
    for (const tiddler of floor) void lower.put({ tiddler: tiddler as never, meta: {} }, { kind: "canon-hydrate", receipt: "floor" });
    composite.addLayer({ bagId: FLOOR, store: lower, writable: false });
    composite.addLayer({ bagId: BAG, store, writable: true, defaultWritable: true });
    const table = new VerbTable();
    registerActionReactors(table, { composite, tw5: makeTw5Deserializer(engine) });
    return { composite, store, table };
  }

  /** One founding's pour: every leaf as an unattended INGEST wave with no synced base. */
  async function pour(r: Awaited<ReturnType<typeof rig>>, tree: ReadonlyArray<{ readonly uri: string; readonly text: string; readonly ext?: string }>, changeId: string): Promise<Array<Record<string, unknown>>> {
    const args = {
      "source-uri": "file:///lar/faces/heron/wikis/daemon", "to-bag": BAG, "change-id": changeId, unattended: true,
      carriers: tree.map((c) => ({ uri: c.uri, text: c.text, ext: c.ext ?? ".tid", diskHash: carrierHash(c.text), syncedHash: null })),
    };
    const invocation: Verb = { requestId: changeId, title: `lar:///lararium.local.vm/verbs/${changeId}`, action: "INGEST", args, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "founding-test", requestedAt: "2026-12-09T00:00:00Z" };
    const ctx: VerbContext = { daemon: r.composite, invocation, cap: allowCap };
    const result = await r.table.get("INGEST")!(args, ctx) as Record<string, unknown>;
    return result["carriers"] as Array<Record<string, unknown>>;
  }

  const recordsOf = async (store: AutomergeDocStore): Promise<Record<string, Record<string, unknown>>> => {
    const out: Record<string, Record<string, unknown>> = {};
    for (const t of await store.listVisible()) if (t.startsWith(T("")) || t.startsWith(M("")) || t.startsWith(P(""))) out[t] = { ...(await store.get(t))!.tiddler };
    return out;
  };

  test("RED: the second founding over the same tree lands nothing, reads identical records, and adds no heads", async () => {
    const r = await rig();
    const first = await pour(r, TREE, "found-1");
    expect(first.map((entry) => entry["decision"])).toEqual(["ingest", "ingest", "ingest"]);
    const records = await recordsOf(r.store);
    const heads = [...r.store.headsNow()!];
    const second = await pour(r, TREE, "found-2");
    expect(second.map((entry) => entry["decision"]), JSON.stringify(second)).toEqual(["noop", "noop", "noop"]);
    expect(await recordsOf(r.store)).toEqual(records);
    expect([...r.store.headsNow()!], "the second founding wrote no change").toEqual(heads);
  });

  test("RED: the ingest never mints a stamp: a file with none lands none, a file with its own keeps them", async () => {
    const r = await rig();
    await pour(r, TREE, "found-stamps");
    const records = await recordsOf(r.store);
    for (const field of ["created", "modified", "creator", "modifier"]) expect(records[T("plain")]).not.toHaveProperty(field);
    expect(new Date(records[T("stamped")]!["modified"] as string | Date).toISOString(), "the file's own stamp, never a minted now").toBe("2026-12-02T00:00:00.000Z");
  });

  test("RED: a stamp-only difference writes nothing", async () => {
    const r = await rig();
    await pour(r, TREE, "found-a");
    const heads = [...r.store.headsNow()!];
    const restamped = TREE.map((c) => c.uri === T("stamped") ? { ...c, text: c.text.replace("modified: 20261202000000000", "modified: 20261209000000000") } : c);
    const entries = await pour(r, restamped, "found-b");
    expect(entries.find((entry) => entry["uri"] === T("stamped"))).toMatchObject({ decision: "noop", reason: "same-but-stamps" });
    expect([...r.store.headsNow()!]).toEqual(heads);
  });

  test("RED: a file equal to the floor's record writes no live entry; the floor answers beneath", async () => {
    const r = await rig([{ title: T("plain"), tags: ["alpha", "beta"], text: "no stamps on disk\n", modified: "20250101000000000" }]);
    const entries = await pour(r, TREE, "found-floor");
    expect(entries.find((entry) => entry["uri"] === T("plain"))).toMatchObject({ decision: "noop", reason: "floor-equal" });
    expect(await r.store.get(T("plain")), "no live entry in the bag").toBeNull();
    expect((await r.composite.getLive(T("plain")))?.tiddler["text"]).toBe("no stamps on disk\n");
  });

  test("RED (.mem): the second founding over the same memes lands nothing and adds no heads; the first minted no stamp", async () => {
    const r = await rig();
    const first = await pour(r, MEMES, "mem-1");
    expect(first.map((entry) => entry["decision"]), JSON.stringify(first)).toEqual(["ingest", "ingest"]);
    const records = await recordsOf(r.store);
    for (const field of ["created", "modified", "creator", "modifier"]) expect(records[M("bare")]).not.toHaveProperty(field);
    const heads = [...r.store.headsNow()!];
    const second = await pour(r, MEMES, "mem-2");
    expect(second.map((entry) => entry["decision"]), JSON.stringify(second)).toEqual(["noop", "noop"]);
    expect([...r.store.headsNow()!], "the second founding wrote no change").toEqual(heads);
  });

  test("(.mem): a stamp-only difference writes nothing", async () => {
    const r = await rig();
    await pour(r, MEMES, "mem-a");
    const heads = [...r.store.headsNow()!];
    const restamped = MEMES.map((c) => c.uri === M("stamped") ? { ...c, text: c.text.replace("20261202000000000", "20261209000000000") } : c);
    const entries = await pour(r, restamped, "mem-b");
    expect(entries.find((entry) => entry["uri"] === M("stamped")), JSON.stringify(entries)).toMatchObject({ decision: "noop", reason: "same-but-stamps" });
    expect([...r.store.headsNow()!]).toEqual(heads);
  });

  test("RED (.mem): a meme whose family equals the floor's writes no live entry", async () => {
    const scratch = await rig();
    await pour(scratch, [MEMES[0]!], "mem-floor-seed");
    const floor = Object.values(await recordsOf(scratch.store));
    expect(floor.length, "the meme lands a root and its slot").toBe(2);
    const r = await rig(floor);
    const entries = await pour(r, [MEMES[0]!], "mem-floor");
    expect(entries[0], JSON.stringify(entries)).toMatchObject({ decision: "noop", reason: "floor-equal" });
    expect(await r.store.listVisible(), "no live entry in the bag").toEqual([]);
  });

  test("CONTROL (.mem): a real change lands", async () => {
    const r = await rig();
    await pour(r, MEMES, "mem-c1");
    const entries = await pour(r, MEMES.map((c) => c.uri === M("bare") ? { ...c, text: c.text.replace("no stamps in this meme", "edited by hand") } : c), "mem-c2");
    expect(entries.find((entry) => entry["uri"] === M("bare"))!["decision"]).not.toBe("noop");
  });

  test("RED (pack): the second founding over the same pack lands nothing, rewrites no aside map, and adds no heads", async () => {
    const r = await rig();
    const first = await pour(r, [pack(MEMBERS)], "pack-1");
    expect(first[0]!["decision"], JSON.stringify(first)).toBe("ingest");
    expect((await recordsOf(r.store))[P("one")], "no stamp minted").not.toHaveProperty("modified");
    const heads = [...r.store.headsNow()!];
    const second = await pour(r, [pack(MEMBERS)], "pack-2");
    expect(second[0], JSON.stringify(second)).toMatchObject({ decision: "noop", landed: 0 });
    expect([...r.store.headsNow()!], "the second founding wrote no change").toEqual(heads);
  });

  test("RED (pack): a member's stamp-only difference writes nothing", async () => {
    const r = await rig();
    await pour(r, [pack(MEMBERS)], "pack-a");
    const heads = [...r.store.headsNow()!];
    const entries = await pour(r, [pack(MEMBERS.map((m) => m.title === P("two") ? { ...m, modified: "20261209000000000" } : m))], "pack-b");
    const members = entries[0]!["members"] as Array<Record<string, unknown>>;
    expect(members.find((m) => m["title"] === P("two")), JSON.stringify(entries)).toMatchObject({ decision: "noop", reason: "same-but-stamps" });
    expect([...r.store.headsNow()!]).toEqual(heads);
  });

  test("RED (pack): members equal to the floor's records write no live entry", async () => {
    const r = await rig(MEMBERS.map((m) => ({ ...m, tags: m.tags !== undefined ? [m.tags] : undefined, modified: "20250101000000000" })).map((m) => Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined))));
    const entries = await pour(r, [pack(MEMBERS)], "pack-floor");
    const members = entries[0]!["members"] as Array<Record<string, unknown>>;
    expect(members.map((m) => m["reason"]), JSON.stringify(entries)).toEqual(["floor-equal", "floor-equal"]);
    expect(await r.store.listVisible(), "no live entry in the bag").toEqual([]);
  });

  test("CONTROL (pack): a member's real change lands", async () => {
    const r = await rig();
    await pour(r, [pack(MEMBERS)], "pack-c1");
    const entries = await pour(r, [pack(MEMBERS.map((m) => m.title === P("one") ? { ...m, text: "edited by hand" } : m))], "pack-c2");
    expect(entries[0]!["landed"]).toBe(1);
    expect((await r.store.get(P("one")))?.tiddler["text"]).toBe("edited by hand");
  });

  test("CONTROL: a real field change lands, carrying the file's own stamps; a file the floor never held lands", async () => {
    const r = await rig([{ title: T("plain"), tags: ["alpha", "beta"], text: "no stamps on disk" }]);
    await pour(r, TREE, "found-c1");
    const changed = TREE.map((c) => c.uri === T("stamped") ? { ...c, text: c.text.replace("stamped on disk", "edited by hand") } : c);
    const entries = await pour(r, changed, "found-c2");
    expect(entries.find((entry) => entry["uri"] === T("stamped"))!["decision"]).not.toBe("noop");
    expect(entries.find((entry) => entry["uri"] === T("typed"))).toMatchObject({ decision: "noop" });
    expect(await r.store.get(T("typed")), "a file the floor never held stands in the bag").not.toBeNull();
  });
});
