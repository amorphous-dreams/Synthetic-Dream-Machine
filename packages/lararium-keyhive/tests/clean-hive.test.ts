/** clean-hive — the living stand again whole, the dead stay behind, and a shortfall refuses. */
import { expect, test } from "vitest";
import { cleanHive, CleanHiveRefused, servesLiving } from "../src/clean-hive.js";
import { InMemoryEventStore } from "../src/event-store.js";
import { KeyhiveProvider } from "../src/keyhive-provider.js";
import { memoryProviderChunkRest } from "../src/capability-provider.js";
import { encodeLockboxBox } from "../src/keyhive-lockbox.js";
import { idsNamed, restingTexts, trialHive } from "../src/hive-trial.js";
import { capEventTitle } from "../src/daemon-event-store.js";

const seed = (n: number): Uint8Array => new Uint8Array(32).fill(n);
const bag = (name: string): string => `lar:///clean.hive.stands/${name}`;
const stand = async (n: number): Promise<{ hive: KeyhiveProvider; log: InMemoryEventStore }> => {
  const hive = new KeyhiveProvider(), log = new InMemoryEventStore();
  await hive.init({ seed: seed(n), eventStore: log });
  return { hive, log };
};

test("a face with many dead documents stands again from its living ones, and every seal opens there and after a restart", async () => {
  const worn = await stand(2), sib = await stand(1), other = await stand(3);
  const wornId = (await sib.hive.receiveContactCard(await worn.hive.contactCard())).id;
  await worn.hive.receiveContactCard(await sib.hive.contactCard());
  const otherId = (await worn.hive.receiveContactCard(await other.hive.contactCard())).id;
  const { groupId } = await worn.hive.createGroup();
  const documents = new Map<string, string>(), seals: Array<{ name: string; word: number; bytes: Uint8Array }> = [];
  const seal = async (hive: KeyhiveProvider, name: string, word: number): Promise<void> => { seals.push({ name, word, bytes: (await hive.encryptContent(bag(name), new Uint8Array([word]))) as unknown as Uint8Array }); };

  for (const name of ["own-a", "own-b"]) {
    documents.set(name, (await worn.hive.registerBag(bag(name))).docId);
    await worn.hive.delegate({ audience: groupId, bagUrl: bag(name), access: "admin" });
    await seal(worn.hive, name, documents.size);
  }
  // A reader came and went: the seal from before their time, from within it and from after it all stay the face's to open.
  await worn.hive.delegate({ audience: otherId, bagUrl: bag("own-a"), access: "read" });
  await seal(worn.hive, "own-a", 40);
  await worn.hive.revokeAudience(bag("own-a"), otherId);
  await seal(worn.hive, "own-a", 41);
  documents.set("shared", (await sib.hive.registerBag(bag("shared"))).docId);
  await sib.hive.delegate({ audience: wornId, bagUrl: bag("shared"), access: "read" });
  await seal(sib.hive, "shared", 50);
  // The dead: the face's own, each granted to its group as a registration grants it, and a sibling's private ones.
  for (let i = 0; i < 12; i++) {
    await worn.hive.registerBag(bag(`gone-${i}`));
    await worn.hive.delegate({ audience: groupId, bagUrl: bag(`gone-${i}`), access: "admin" });
    await sib.hive.registerBag(bag(`private-${i}`));
  }
  await sib.hive.settleEvents();
  await worn.hive.ingestPeerEvents((await sib.log.list()).map((e) => e.bytes));
  await worn.hive.settleEvents();
  const events = (await worn.log.list()).map((e) => e.bytes);
  expect((await worn.hive.holds()).documents).toBe(27);

  const ask = { old: worn.hive, seed: seed(2), events, documents: [...documents.values()], groups: [groupId] };
  const clean = await cleanHive(ask);
  expect(await clean.hive.holds()).toEqual({ documents: 3, groups: 1, waiting: 0 });
  expect(clean.took + clean.left).toBe(events.length);

  const opens = async (hive: KeyhiveProvider): Promise<number[]> => {
    const words: number[] = [];
    for (const { name, bytes } of seals) { hive.adoptBag(bag(name), documents.get(name)!); words.push((await hive.decryptContent(bag(name), bytes))[0]!); }
    return words;
  };
  expect(await opens(clean.hive)).toEqual(seals.map((s) => s.word));
  const again = new KeyhiveProvider();
  await again.init({ seed: seed(2), eventStore: new InMemoryEventStore(), archiveBytes: await clean.hive.exportArchive() });
  expect(await opens(again)).toEqual(seals.map((s) => s.word));
  // The hive it read stands as it stood.
  expect((await worn.hive.holds()).documents).toBe(27);

  // A log that lost a living document's events refuses by name.
  const shared = new Set([documents.get("shared")!.replace(/^0x/, "").toLowerCase()]);
  const torn = events.filter((bytes) => bytes[0]! < 2 || !servesLiving(bytes, shared));
  await expect(cleanHive({ ...ask, events: torn })).rejects.toBeInstanceOf(CleanHiveRefused);
});

test("a trial counts as living what a resting record or a lockbox names, opens each seal in both hives, and says a chunk whose document nobody names", async () => {
  const hive = new KeyhiveProvider(), log = new InMemoryEventStore();
  await hive.init({ seed: seed(5), eventStore: log, chunkRest: memoryProviderChunkRest() });
  const { groupId } = await hive.createGroup();
  const kept = (await hive.registerBag(bag("kept"))).docId;
  await hive.encryptContent(bag("kept"), new Uint8Array([1]));
  for (let i = 0; i < 5; i++) await hive.registerBag(bag(`gone-${i}`));
  const wrapped = await hive.wrapToReaders({ readers: [], contentRef: new Uint8Array(32).fill(9), payload: new Uint8Array([7]) });
  await hive.settleEvents();
  const boxes = [{ name: "v1", box: encodeLockboxBox(wrapped.docIdHex, wrapped.ciphertext) }];
  const events = (await log.list()).map((e) => e.bytes), ask = { old: hive, seed: seed(5), events, groups: [groupId], boxes };

  const doc = (tiddlers: Record<string, unknown>): never => ({ isReady: () => true, doc: () => ({ tiddlers }) }) as never;
  const event = { [capEventTitle("face", "a".repeat(64))]: { tiddler: { island: kept } } };
  expect([...idsNamed(restingTexts({ handles: { events: doc(event) } } as never))], "an event's own record names nothing living").toEqual([]);
  const named = idsNamed(restingTexts({ handles: { events: doc(event), ledger: doc({ "lar:///ha.ka.ba/ledger": { tiddler: { text: kept } } }) } } as never));

  const trial = await trialHive({ ...ask, named });
  expect(trial.documents).toEqual({ held: 7, living: 2 });
  expect(trial.seals).toEqual({ met: 2, opened: 2, lost: [] });
  expect(trial.archiveBytes.clean).toBeLessThan(trial.archiveBytes.held);
  expect((await hive.holds()).documents, "the trial lands nothing").toBe(7);

  const blind = await trialHive({ ...ask, named: [] });
  expect(blind.seals.lost).toEqual([expect.stringMatching(/^chunk .* of lar:\/\/\/clean\.hive\.stands\/kept$/)]);
});
