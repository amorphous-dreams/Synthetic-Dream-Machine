import { expect, test, vi } from "vitest";
import { SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { toLarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { DaemonEventStore } from "../src/daemon-event-store.js";
import { registerBagsDurably } from "../src/bag-doc-ledger.js";
import { InMemoryEventStore } from "../src/event-store.js";
import { KeyhiveProvider } from "../src/keyhive-provider.js";

test("cap events belong only to their face", async () => {
  const entries = new Map<string, any>();
  const opened: string[] = [];
  const daemon = {
    get: async (title: string) => { opened.push(title); return entries.get(title); },
    listVisible: async () => [...entries.keys()],
    writeFamily: async (records: any[]) => { for (const record of records) entries.set(record.tiddler.title, record); },
  } as never;
  const secretRest = { assertSealed: async () => true };
  const a = new DaemonEventStore({ secretStore: daemon, secretRest, face: "group-a" });
  const b = new DaemonEventStore({ secretStore: daemon, secretRest, face: "group-b" });
  await a.put({ hash: "same", variant: "DELEGATED", bytes: new Uint8Array([1]) });
  await b.put({ hash: "same", variant: "DELEGATED", bytes: new Uint8Array([2]) });
  const title = `${SECRET_HOME_ID}/cap/unscoped`;
  entries.set(title, toLarTiddlerRecord({ title, hash: "unscoped", variant: "DELEGATED", text: "Aw==" }, { authority: "test" }));
  opened.length = 0;
  expect((await a.list()).map(r => [...r.bytes])).toEqual([[1]]);
  // ANOTHER FACE'S EVENTS STAY UNOPENED: the listing opens its own event and the one title that names no face.
  expect(opened).toHaveLength(2);
  expect((await b.list()).map(r => [...r.bytes])).toEqual([[2]]);
});

test("a face opened again keeps its documents, adds no key document, and asks the rest once per crossing", async () => {
  const entries = new Map<string, any>(); let asks = 0;
  const home = { get: async (t: string) => entries.get(t), listVisible: async () => [...entries.keys()], writeFamily: async (rs: any[]) => { for (const r of rs) entries.set(r.tiddler.title, r); } } as never;
  const storeOf = (face: string) => new DaemonEventStore({ secretStore: home, secretRest: { assertSealed: async () => { asks += 1; return true; } }, face });
  const plane = new Map<string, string>(), ledger = { get: async (bag: string) => plane.get(bag) ?? null, put: async (bag: string, doc: string) => { plane.set(bag, doc); } };
  const bags = ["lar:///ha.ka.ba/bags/one", "lar:///ha.ka.ba/bags/two"];
  let archiveBytes: Uint8Array | undefined, sealed: Uint8Array | undefined;
  const light = async (): Promise<readonly (string | null)[]> => {
    const hive = new KeyhiveProvider(), eventStore = storeOf("group-a");
    await hive.init({ seed: new Uint8Array(32).fill(9), eventStore, ...(archiveBytes ? { archiveBytes } : {}) });
    await hive.hydrateFromEventStore();
    await registerBagsDurably({ provider: hive, bags, ledger: ledger });
    // Words sealed before the restart read after it: the remembered document keeps its keys.
    if (sealed) expect(new TextDecoder().decode(await hive.decryptContent(bags[0]!, sealed))).toBe("before");
    else sealed = await hive.encryptContent(bags[0]!, new TextEncoder().encode("before"));
    archiveBytes = await hive.exportArchiveAfterTheCard();
    await hive.settleEvents();
    const docs = bags.map((bag) => hive.docIdOfBag(bag));
    await hive.dispose();
    return docs;
  };
  const first = await light(), stood = entries.size;
  expect(await light()).toEqual(first);
  expect(entries.size).toBe(stood);
  // THE LEDGER FOLLOWS THE BAG'S CURRENT DOCUMENT: one replaced since the last light opens at the next, never the old entry.
  const hive = new KeyhiveProvider(), eventStore = storeOf("group-a");
  await hive.init({ seed: new Uint8Array(32).fill(9), eventStore, archiveBytes: archiveBytes! });
  await registerBagsDurably({ provider: hive, bags, ledger: ledger });
  const { docId } = await hive.remintBag(bags[0]!);
  await ledger.put(bags[0]!, docId);
  sealed = await hive.encryptContent(bags[0]!, new TextEncoder().encode("before"));
  archiveBytes = await hive.exportArchive();
  await hive.settleEvents(); await hive.dispose();
  expect(docId).not.toBe(first[0]);
  expect(await light()).toEqual([docId, first[1]]);
  // AN ENTRY THAT NAMES NOTHING THIS FACE HOLDS mints again, says so, and leaves the ledger true.
  const said = vi.spyOn(console, "warn").mockImplementation(() => {});
  await ledger.put(bags[1]!, "no document");
  const healed = await light();
  expect(said.mock.calls.flat().filter((line) => String(line).includes(bags[1]!))).toHaveLength(1);
  said.mockRestore();
  expect(healed[1]).toMatch(/^0x[0-9a-f]{64}$/);
  expect(await light()).toEqual(healed);
  const handed = await storeOf("group-a").list(); asks = 0;
  await storeOf("group-b").put(...handed);
  expect([handed.length > 4, asks]).toEqual([true, 1]);
});

test("one PersonaGroup, two vessels: each reads one document for a bag, and a vessel not yet seated leaves the fleet's list alone", async () => {
  const text = (s: string) => new TextEncoder().encode(s), read = (b: Uint8Array) => new TextDecoder().decode(b);
  const plane = new Map<string, string>(), puts: string[] = [];
  const ledger = { get: async (bag: string) => plane.get(bag) ?? null, put: async (bag: string, doc: string) => { puts.push(bag); plane.set(bag, doc); } };
  const stand = async (fill: number) => { const hive = new KeyhiveProvider(); await hive.init({ seed: new Uint8Array(32).fill(fill), eventStore: new InMemoryEventStore() }); return hive; };
  const hearth = await stand(41), phone = await stand(42), bags = ["lar:///ha.ka.ba/bags/fleet-one", "lar:///ha.ka.ba/bags/fleet-two"];
  const { groupId: group } = await hearth.createGroup();
  const { id: phoneId } = await hearth.receiveContactCard(await phone.contactCard());
  await phone.receiveContactCard(await hearth.contactCard());
  const sync = async () => { await phone.ingestPeerEvents(await hearth.eventsForPeer(phoneId)); };
  // The first bag stands ungranted, as an older vessel recorded it.
  await registerBagsDurably({ provider: hearth, bags: [bags[0]!], ledger });
  await hearth.addGroupMember(phoneId, group); await sync();
  const first = plane.get(bags[0]!);
  const early = await registerBagsDurably({ provider: phone, bags: [bags[0]!], ledger, group });
  expect(early).toMatchObject({ reminted: [], waiting: [bags[0]] });
  expect([puts.length, plane.get(bags[0]!)]).toEqual([1, first]);
  // The hearth stands again: the group takes the bag, and the phone reads and writes the same document.
  await registerBagsDurably({ provider: hearth, bags, ledger, group });
  const seal = await hearth.encryptContent(bags[0]!, text("from the hearth")); await sync();
  expect((await registerBagsDurably({ provider: phone, bags, ledger, group })).waiting).toEqual([]);
  expect([puts.length, plane.get(bags[0]!), phone.docIdOfBag(bags[0]!)]).toEqual([2, first, first]);
  expect(read(await phone.decryptContent(bags[0]!, seal))).toBe("from the hearth");
  await Promise.all([hearth.dispose(), phone.dispose()]);
}, 60_000);
