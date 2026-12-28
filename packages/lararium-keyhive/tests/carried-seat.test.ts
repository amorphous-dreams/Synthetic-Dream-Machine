/** The carried seat's two files: their shapes, the device and face they bind, and the seat's second source. */
import { describe, expect, test } from "vitest";
import { buildOutcome } from "@lararium/mesh/intent-issue";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { intentEntryRecordsOfGroup, intentId, readIntentEntry, writeIntentEntry } from "@lararium/mesh/intent-entry";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { type DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { type DocHandle } from "@lararium/mesh/automerge";
import {
  carriedSeatGrants, composeSeatRequest, keepCarriedSeatGrant, placeSeatRequest, readSeatGrant, readSeatRequest, seatGrantAnswering, seatGrantOnPlane, seatRequestDevice,
} from "../src/carried-seat.js";
import { faceGrantRecordCid, faceGrantTitle } from "../src/face-grant-record.js";
import type { FaceGrantRecord } from "../src/face-grant-image.js";

const GROUP = "0xb7f1c2a9d4e60381";
const seed = (n: number) => new Uint8Array(32).fill(n);
/** A document handle over plain memory: `change` runs the draft, `doc` reads it. */
const memoryDoc = (): DocHandle<LarDoc> => { const doc = { tiddlers: {} } as unknown as LarDoc; return { change: (fn: (d: LarDoc) => void) => fn(doc), doc: () => doc } as unknown as DocHandle<LarDoc>; };
const grantFor = (device: string, group = GROUP) => ({ kind: "fleet-seat-grant", personaGroup: group, title: faceGrantTitle(group, device),
  record: { kind: "face-join-grant", groupId: group, joineeAgentIdHex: device, founderCard: "{}", capEvents: ["AAAA"], reKeyed: true, serial: 1, founderEdge: {} as DeviceDelegationTiddler, sig: "ab".repeat(64) } satisfies FaceGrantRecord });

describe("the carried seat's files", () => {
  test("RED: a seat request carries the joined leaf's own signed face-join intent, pinned to the hearth, and lands on a plane as a synced one would", async () => {
    const key = await ed25519VerifyingKeyFromSeed(seed(3)), hearth = await ed25519VerifyingKeyFromSeed(seed(4));
    const edge = { deviceVerifyingKey: key } as DeviceDelegationTiddler;
    const request = await composeSeatRequest({ group: GROUP, atom: { key, sign: ed25519SignerFromSeed(seed(3)) }, hearthAtom: `0x${hearth.toUpperCase()}`, contactCard: "{\"card\":1}", deviceEdge: edge });
    const read = readSeatRequest(JSON.parse(JSON.stringify(request)), GROUP);
    expect(seatRequestDevice(read)).toBe(key);
    const plane = memoryDoc();
    placeSeatRequest(plane, read);
    const [raw] = intentEntryRecordsOfGroup(plane.doc(), GROUP);
    const entry = readIntentEntry(raw, { group: GROUP, authorize: (signer) => signer.toLowerCase() === key });
    expect("refusal" in (entry as object)).toBe(false);
    const body = (request.entry.body as unknown as { audience: unknown; verb: string; args: { summons: { contactCard: string } } });
    expect(body.audience).toEqual({ mode: "pinned", atom: hearth });
    expect(body.args.summons.contactCard).toBe("{\"card\":1}");
    expect(faceIntentVerbs()).toBeDefined();
    // Another face, another verb, a file of another kind: each refuses by name.
    expect(() => readSeatRequest(request, "0x0123456789abcdef")).toThrow(/seat-request-other-face/);
    expect(() => readSeatRequest({ ...request, entry: { ...request.entry, body: { ...request.entry.body, verb: "promote" } } }, GROUP)).toThrow(/seat-request-other-verb/);
    expect(() => readSeatRequest({ kind: "fleet-join-request" }, GROUP)).toThrow(/seat-request-malformed/);
  });

  test("RED: a seat grant for another device or another face refuses by name; this device's own reads", () => {
    const mine = "aa".repeat(32), theirs = "bb".repeat(32);
    expect(readSeatGrant(JSON.parse(JSON.stringify(grantFor(mine))), { group: GROUP, deviceKey: mine }).record.capEvents).toEqual(["AAAA"]);
    expect(() => readSeatGrant(grantFor(theirs), { group: GROUP, deviceKey: mine })).toThrow(/seat-grant-other-device/);
    // A grant whose title names this device over a record that seats another.
    expect(() => readSeatGrant({ ...grantFor(theirs), title: faceGrantTitle(GROUP, mine) }, { group: GROUP, deviceKey: mine })).toThrow(/seat-grant-other-device/);
    expect(() => readSeatGrant(grantFor(mine, "0x0123456789abcdef"), { group: GROUP, deviceKey: mine })).toThrow(/seat-grant-other-face/);
    expect(() => readSeatGrant({ ...grantFor(mine), record: { kind: "face-join-grant" } }, { group: GROUP, deviceKey: mine })).toThrow(/seat-grant-malformed/);
  });

  test("RED: a kept grant answers the seat's second source for its own device alone, and a replayed keep leaves one record", async () => {
    const mine = "aa".repeat(32), theirs = "bb".repeat(32);
    const home = memoryDoc();
    const store = {
      listVisible: async () => Object.keys(home.doc()!.tiddlers),
      get: async (title: string) => { const text = tiddlerText((home.doc()!.tiddlers as Record<string, never>)[title]); return typeof text === "string" ? { tiddler: { text } } : undefined; },
    };
    expect(await carriedSeatGrants(store, GROUP, mine)).toEqual([]);
    const grant = readSeatGrant(grantFor(mine), { group: GROUP, deviceKey: mine });
    keepCarriedSeatGrant(home, grant);
    keepCarriedSeatGrant(home, grant);
    expect(Object.keys(home.doc()!.tiddlers)).toEqual([faceGrantTitle(GROUP, mine)]);
    expect(seatGrantOnPlane(home.doc(), GROUP, mine)?.record.sig).toBe(grant.record.sig);
    expect(seatGrantOnPlane(home.doc(), GROUP, theirs)).toBeNull();
    expect((await carriedSeatGrants(store, GROUP, mine)).map((g) => [g.title, g.record.sig])).toEqual([[faceGrantTitle(GROUP, mine), grant.record.sig]]);
    expect(await carriedSeatGrants(undefined, GROUP, mine)).toEqual([]);
    expect(await carriedSeatGrants(store, GROUP, theirs)).toEqual([]);
  });

  test("RED: the root holder hands back the grant that answers THIS request, never one an earlier intent left standing", async () => {
    const key = await ed25519VerifyingKeyFromSeed(seed(3)), hearthKey = await ed25519VerifyingKeyFromSeed(seed(4)), strangerKey = await ed25519VerifyingKeyFromSeed(seed(5));
    const atom = { key, sign: ed25519SignerFromSeed(seed(3)) }, hearth = { key: hearthKey, sign: ed25519SignerFromSeed(seed(4)) }, stranger = { key: strangerKey, sign: ed25519SignerFromSeed(seed(5)) };
    const edge = { deviceVerifyingKey: key } as DeviceDelegationTiddler;
    const first = await composeSeatRequest({ group: GROUP, atom, hearthAtom: hearthKey, contactCard: "{\"card\":1}", deviceEdge: edge });
    // The leaf minted its card again (a wiped store, a fresh landing): the same device asks by another intent.
    const again = await composeSeatRequest({ group: GROUP, atom, hearthAtom: hearthKey, contactCard: "{\"card\":2}", deviceEdge: edge });
    const causeOf = (r: typeof first) => { const b = r.entry.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string }; return intentId(b); };
    const intents = memoryDoc(), persona = memoryDoc();
    const standing = grantFor(key);
    persona.change((d) => { d.tiddlers[standing.title] = storedLarRecord(standing.title, { text: JSON.stringify(standing.record) }, "t"); });
    // A grant stands for the device, and no outcome answers this intent yet: it waits.
    expect(seatGrantAnswering(intents.doc(), persona.doc(), first)).toEqual({ state: "pending" });
    // An outcome a stranger signed answers nothing.
    const forged = await buildOutcome({ group: GROUP, signer: stranger, cause: causeOf(first), result: { status: "done", recordCid: faceGrantRecordCid(standing.record) } });
    intents.change((d) => writeIntentEntry(d, forged));
    expect(seatGrantAnswering(intents.doc(), persona.doc(), first).state).toBe("pending");
    // The pinned hearth's outcome for the first intent names the grant standing: that grant answers it.
    const answered = await buildOutcome({ group: GROUP, signer: hearth, cause: causeOf(first), result: { status: "done", recordCid: faceGrantRecordCid(standing.record) } });
    intents.change((d) => writeIntentEntry(d, answered));
    const granted = seatGrantAnswering(intents.doc(), persona.doc(), first);
    expect(granted.state === "granted" ? granted.grant.record.sig : null).toBe(standing.record.sig);
    // The re-minted request meets the grant the first intent left standing, and waits for its own.
    expect(seatGrantAnswering(intents.doc(), persona.doc(), again), "a stale grant never answers a re-minted card").toEqual({ state: "pending" });
    // An outcome that names no grant refuses by its reason.
    const refused = await buildOutcome({ group: GROUP, signer: hearth, cause: causeOf(again), result: { status: "done", reason: "the edge did not pass" } });
    intents.change((d) => writeIntentEntry(d, refused));
    expect(seatGrantAnswering(intents.doc(), persona.doc(), again)).toEqual({ state: "refused", reason: "the edge did not pass" });
  });
});
