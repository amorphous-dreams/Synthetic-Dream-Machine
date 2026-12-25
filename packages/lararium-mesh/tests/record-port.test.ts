import { describe, expect, test } from "vitest";
import { isIslandToVesselMsg, isVesselToIslandMsg } from "../src/island-protocol.js";
import { PORT_CLOSE, PORT_OPEN, PORT_PRESENCE, PORT_WRITE, mkPortChanges, mkPortReset, mkPortSnapshot, mkPortWritten, readPortIslandMsg, readPortVesselMsg } from "../src/record-port.js";

const open = { type: PORT_OPEN, portId: "p1", wikiUri: "lar:///w", width: "skinny", actor: "alice", maxRecordBytes: 1024, maxBatchBytes: 4096 };

describe("the record port reads whole at the island door", () => {
  test("port-leave-names-its-mode: a leaving record with no mode, or another word, refuses; so does a mode on a record that stays; CONTROL: reveal and kapae pass", () => {
    const leaves = (more: Record<string, unknown>) => readPortVesselMsg({ type: PORT_WRITE, portId: "p1", records: [{ title: "T", fields: {}, ...more }] });
    expect(leaves({ tombstone: true })).toBeNull();
    expect(leaves({ tombstone: true, mode: "plain" })).toBeNull();
    expect(leaves({ mode: "reveal" })).toBeNull();
    for (const mode of ["reveal", "kapae"]) expect(leaves({ tombstone: true, mode })).not.toBeNull();
    expect(readPortVesselMsg({ type: PORT_WRITE, portId: "p1", records: [{ title: "A", fields: {}, tombstone: true, mode: "reveal" }, { title: "B", fields: {}, tombstone: true }] }), "one unnamed leave refuses the whole message").toBeNull();
  });

  test("port-wire-whole-bound: oversized write refuses; CONTROL: one record passes", () => {
    const records = Array.from({ length: 20 }, (_, i) => ({ title: `T${i}`, fields: { text: "x".repeat(900_000) } }));
    const write = { type: PORT_WRITE, portId: "p1", records };
    expect(readPortVesselMsg(write)).toBeNull();
    expect(readPortVesselMsg({ ...write, records: records.slice(0, 1) })).not.toBeNull();
  });
  test("CONTROL: a well-formed port:open passes the door", () => {
    expect(isVesselToIslandMsg(open)).toBe(true);
    expect(readPortVesselMsg(open)).not.toBeNull();
  });
  test("a port:open with an unknown width vanishes at the door", () => {
    expect(isVesselToIslandMsg({ ...open, width: "wide" })).toBe(false);
  });
  test("a port:open with no byte bounds vanishes at the door", () => {
    const { maxRecordBytes: _m, ...rest } = open;
    expect(isVesselToIslandMsg(rest)).toBe(false);
  });
  test("a port:write with no records vanishes; one that carries records passes", () => {
    expect(isVesselToIslandMsg({ type: PORT_WRITE, portId: "p1", records: [] })).toBe(false);
    expect(isVesselToIslandMsg({ type: PORT_WRITE, portId: "p1", records: [{ title: "T", fields: { text: "x" } }] })).toBe(true);
  });
  test("a port:ask of an unknown kind vanishes; invoke passes", () => {
    expect(isVesselToIslandMsg({ type: "port:ask", portId: "p1", askId: "a", kind: "eval" })).toBe(false);
    expect(isVesselToIslandMsg({ type: "port:ask", portId: "p1", askId: "a", kind: "invoke", renderCursor: "b.s.0", affordanceId: "a1" })).toBe(true);
    expect(isVesselToIslandMsg({ type: "port:ask", portId: "p1", askId: "a", kind: "invoke", renderCursor: "b.s.0", affordanceId: "a1", subject: "act" })).toBe(false);
    expect(readPortVesselMsg({ type: "port:ask", portId: "p1", askId: "a", kind: "invoke", renderCursor: "b.s.0", affordanceId: "a1", provenFace: { role: "admin" }, requestedBy: "admin" })).toEqual({ type: "port:ask", portId: "p1", askId: "a", kind: "invoke", renderCursor: "b.s.0", affordanceId: "a1" });
  });
  test("port-ask-args-bounds: too many keys, oversized UTF-8 value, and non-string values vanish; CONTROL: bounded args survive", () => {
    const ask = { type: "port:ask", portId: "p1", askId: "v", kind: "verb", subject: "CLEAR" };
    expect(readPortVesselMsg({ ...ask, args: { bag: "working" } })).toMatchObject({ args: { bag: "working" } });
    expect(readPortVesselMsg({ ...ask, args: Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`k${i}`, "x"])) })).toBeNull();
    expect(readPortVesselMsg({ ...ask, args: { bag: "é".repeat(32769) } })).toBeNull();
    expect(readPortVesselMsg({ ...ask, args: { bag: 1 } })).toBeNull();
  });
  test("port-ask-filter-bounds: a filter ask carries a cursor, an entry cap and a byte cap; a cap that reads as no count vanishes; CONTROL: a bare filter ask passes", () => {
    const ask = { type: "port:ask", portId: "p1", askId: "f", kind: "filter", subject: "[tag[x]]" };
    expect(readPortVesselMsg(ask)).toEqual(ask);
    expect(readPortVesselMsg({ ...ask, after: "32.0123456789abcdef", limit: 8, maxBytes: 4096 })).toEqual({ ...ask, after: "32.0123456789abcdef", limit: 8, maxBytes: 4096 });
    expect(readPortVesselMsg({ ...ask, limit: 0 })).toBeNull();
    expect(readPortVesselMsg({ ...ask, limit: "8" })).toBeNull();
    expect(readPortVesselMsg({ ...ask, maxBytes: -1 })).toBeNull();
    expect(readPortVesselMsg({ ...ask, after: "" })).toBeNull();
  });
  test("presence carries a beat or a gone mark, never neither", () => {
    expect(isVesselToIslandMsg({ type: PORT_PRESENCE, portId: "p1", actorKey: "a" })).toBe(false);
    expect(isVesselToIslandMsg({ type: PORT_PRESENCE, portId: "p1", actorKey: "a", beat: 3 })).toBe(true);
    expect(isVesselToIslandMsg({ type: PORT_PRESENCE, portId: "p1", actorKey: "a", gone: true })).toBe(true);
  });
  test("an unknown port: kind vanishes", () => {
    expect(isVesselToIslandMsg({ type: "port:eval", portId: "p1" })).toBe(false);
    expect(isVesselToIslandMsg({ type: PORT_CLOSE, portId: "p1" })).toBe(true);
  });
  test("wire bounds refuse oversized write fields, renders, and presence; CONTROL: limits pass", () => {
    const write = { type: PORT_WRITE, portId: "p1", records: [{ title: "T", fields: { text: "ok" } }] };
    expect(readPortVesselMsg(write)).not.toBeNull();
    expect(readPortVesselMsg({ ...write, records: [{ title: "T", fields: Object.fromEntries(Array.from({ length: 257 }, (_, i) => [`f${i}`, "x"])) }] })).toBeNull();
    expect(readPortVesselMsg({ ...write, records: [{ title: "T", fields: { text: "x".repeat(1_048_577) } }] })).toBeNull();
    expect(readPortVesselMsg({ ...open, renders: ["html", "text", "blocks", "label-html", "html"] })).toBeNull();
    expect(readPortVesselMsg({ ...open, renders: ["html"] })).not.toBeNull();
    const presence = { type: PORT_PRESENCE, portId: "p1", actorKey: "alice", beat: 1, state: { cursor: "x" } };
    expect(readPortVesselMsg(presence)).not.toBeNull();
    expect(readPortVesselMsg({ ...presence, state: "x".repeat(4097) })).toBeNull();
  });
});

describe("the record port reads whole at the vessel door", () => {
  test("port-wire-whole-bound: oversized snapshot and changes refuse; CONTROL: small messages pass", () => {
    const text = "x".repeat(900_000);
    const records = Array.from({ length: 20 }, (_, i) => ({ title: `T${i}`, fields: { text } }));
    const snapshot = mkPortSnapshot({ portId: "p1", i: 1, n: 1, records });
    const changes = mkPortChanges({ portId: "p1", entries: records });
    expect(readPortIslandMsg(snapshot)).toBeNull();
    expect(readPortIslandMsg(changes)).toBeNull();
    expect(readPortIslandMsg({ ...snapshot, records: records.slice(0, 1) })).not.toBeNull();
    expect(readPortIslandMsg({ ...changes, entries: changes.entries.slice(0, 1) })).not.toBeNull();
  });
  test("a snapshot chunk, changes, a reset and an answer by title pass; malformed ones vanish", () => {
    expect(isIslandToVesselMsg(mkPortSnapshot({ portId: "p1", i: 1, n: 1, records: [{ title: "T", fields: {}, omitted: ["text"] }] }))).toBe(true);
    expect(isIslandToVesselMsg(mkPortSnapshot({ portId: "p1", i: 2, n: 1, records: [] }))).toBe(false);
    expect(isIslandToVesselMsg(mkPortChanges({ portId: "p1", entries: [{ title: "T", fields: {} }, { title: "Gone", fields: {}, deleted: true }] }))).toBe(true);
    expect(isIslandToVesselMsg({ type: "port:changes", portId: "p1", entries: [{ title: "T" }] })).toBe(false);
    expect(isIslandToVesselMsg(mkPortReset({ portId: "p1", reason: "island-restarted" }))).toBe(true);
    expect(isIslandToVesselMsg({ type: "port:reset", portId: "p1", reason: "bored" })).toBe(false);
    expect(isIslandToVesselMsg(mkPortWritten({ portId: "p1", records: [{ title: "T", fields: { text: "x" }, bag: "b" }, { title: "U", fields: {}, refused: "edits-not-granted" }] }))).toBe(true);
    expect(isIslandToVesselMsg({ type: "port:written", portId: "p1", records: [{ title: "T", fields: {}, refused: "" }] })).toBe(false);
    expect(readPortIslandMsg({ type: "port:answer", portId: "p1", askId: "a", status: "refused" })).toBeNull();
  });
  test("wire bounds refuse oversized answers and arrays; CONTROL: small payloads pass", () => {
    const answer = { type: "port:answer", portId: "p1", askId: "a", status: "answered", result: { ok: true } };
    expect(readPortIslandMsg(answer)).not.toBeNull();
    expect(readPortIslandMsg({ ...answer, result: "x".repeat(4 * 1_048_576 + 1) })).toBeNull();
    const record = { title: "T", fields: {} };
    expect(readPortIslandMsg({ type: "port:snapshot", portId: "p1", i: 1, n: 1, records: [record] })).not.toBeNull();
    expect(readPortIslandMsg({ type: "port:snapshot", portId: "p1", i: 1, n: 1, records: Array.from({ length: 4097 }, () => record) })).toBeNull();
    for (const [type, key] of [["port:changes", "entries"], ["port:written", "records"]] as const) {
      expect(readPortIslandMsg({ type, portId: "p1", [key]: [record] }), type).not.toBeNull();
      expect(readPortIslandMsg({ type, portId: "p1", [key]: Array.from({ length: 4097 }, () => record) }), type).toBeNull();
    }
  });
});
