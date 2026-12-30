/**
 * house-reads — the card's reads of the house over documents alone: an offer reads against the page canon holds now, with no engine
 * behind it, and each face reads the intents of its own plane.
 */
import { expect, test, vi } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { offerCanonRecords } from "@lararium/mesh/canon-offer";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { cutFloor, floorCutMembers, floorPagesOf } from "@lararium/mesh/floor-manifest";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { VerbTable, type VerbContext } from "@lararium/tw5";
import { seatedCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { offerBoardOver, standHouseReads, standJournalRead } from "../src/house-reads.js";
import { journalRead, memoryJournal } from "@lararium/mesh/vessel-journal";

const CANON = "lar:///ha.ka.ba/bags/lararium", T = "lar:///ha.ka.ba/lares/docs/pono/offered";
const asks = (presenter: string, ok = true): VerbContext => ({ presenter, cap: vi.fn(async () => ({ ok })) }) as unknown as VerbContext;

test("an offer reads against canon's own page, off the floor alone", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  try {
    const nexus = (await seatedCharter({ seats: 3, threshold: 1 })).aid, atom = faceAtomKeyFromSeed(new Uint8Array(32).fill(41), "aa".repeat(32));
    const page = { tiddler: { title: T, text: "canon says" } } as LarTiddlerRecord, mine = { tiddler: { title: T, text: "the engineer says" } } as LarTiddlerRecord;
    const cut = cutFloor({ bags: { lararium: { [T]: page } }, engine: "engine", plugins: "f".repeat(64) }), { mount, envelopes } = floorCutMembers(cut);
    const held = new Map([...mount, ...envelopes].map((m) => [m.cid, m.bytes] as const));
    const canon = (bag: string) => floorPagesOf(cut.manifestCid, async (cid) => held.get(cid) ?? null, bag);
    const { offer } = await offerCanonRecords({ nexus, canon, board: await offerBoardOver(repo)(nexus), signer: { key: atom.key, sign: atom.sign },
      source: { get: async () => mine, listVisible: async () => [T] } }, { bag: CANON, titles: [T] });
    const table = new VerbTable();
    standHouseReads(table, { repo, nexus: async () => null, canon, callingFace: () => null, shows: () => null });
    const list = await table.get("offer-list")!({ nexus }, asks("0xaa"));
    expect(list).toMatchObject({ ok: true, count: 1, offers: [{ cid: offer.cid, bag: CANON, carried: false }] });
    expect(await table.get("offer-show")!({ nexus, cid: offer.cid }, asks("0xaa")))
      .toMatchObject({ ok: true, diffs: [{ title: T, fields: [{ field: "text", canon: "canon says", offered: "the engineer says" }] }] });
    expect(await table.get("offer-list")!({}, asks("0xaa"))).toMatchObject({ ok: false, refusal: "offer-no-nexus" });
    // A page whose bytes never came refuses, and the offer never reads as one toward a page canon lacks.
    for (const { cid } of envelopes) held.delete(cid);
    await expect(table.get("offer-list")!({ nexus }, asks("0xaa"))).rejects.toMatchObject({ reason: "floor-absent" });
  } finally { await repo.shutdown(); }
});

test("each face reads its own intents, and a painter hears each whole answer and each refusal", async () => {
  const faces: Record<string, { personaGroupId?: string; handleIndex: number }> = { amber: { personaGroupId: "aa".repeat(32), handleIndex: 0 }, birch: { personaGroupId: "bb".repeat(32), handleIndex: 1 } };
  const painted: unknown[] = [], table = new VerbTable();
  standHouseReads(table, { repo: null as never, nexus: async () => null, canon: async () => null,
    callingFace: ((at: { presenter?: string }) => faces[at.presenter!] ?? null) as never,
    shows: (group) => (group === "aa".repeat(32) ? null : async (target) => ({ group, target })), paints: (answer) => { painted.push(answer); } });
  const view = table.get("intent-view")!, birch = asks("birch");
  expect(await view({}, birch)).toMatchObject({ group: "bb".repeat(32) });
  expect(birch.cap).toHaveBeenCalledWith("read", personaSiblingBagIds(personaBagIdFor("bb".repeat(32)))!.intents);
  expect(await view({ target: "one" }, asks("birch"))).toMatchObject({ target: "one" });
  await expect(view({}, asks("birch", false))).rejects.toMatchObject({ reason: "intent-view-no-capability" });
  expect(painted).toEqual([expect.objectContaining({ group: "bb".repeat(32) }), null]);
  await expect(view({ face: "0" }, asks("birch"))).rejects.toMatchObject({ reason: "face-not-worn" });
  await expect(view({}, asks("amber"))).rejects.toMatchObject({ reason: "intent-door-shut" });
  await expect(view({}, asks("nobody"))).rejects.toMatchObject({ reason: "waking-floor" });
});

test("a vessel's journal reads empty before its first entry, hears one land, and refuses a word it cannot read", async () => {
  const table = new VerbTable(), journal = memoryJournal("boot-a", "a-vessel"), who = asks("0xaa");
  standJournalRead(table, journalRead(journal));
  const events = table.get("events")!;
  expect(await events({}, who)).toEqual({ entries: [] });
  const next = events({ wait: "true" }, who), entry = journal.append("bag-projected", { bagId: CANON } as never);
  expect(await next).toEqual({ entries: [entry] });
  expect(await events({ since: "boot-a:a-vessel:1" }, who)).toEqual({ entries: [] });
  await expect(events({ kind: "weather" }, who)).rejects.toMatchObject({ reason: "unknown-kind" });
  await expect(events({ since: "yesterday" }, who)).rejects.toMatchObject({ reason: "invalid-since" });
});
