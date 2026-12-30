import { describe, expect, test } from "vitest";
import { isIslandToVesselMsg, isVesselToIslandMsg } from "../src/island-protocol.js";
import { PORT_CLOSE, PORT_OPEN, PORT_PRESENCE, mkPortChanges, mkPortReset, mkPortSnapshot, readPortIslandMsg, readPortVesselMsg } from "../src/record-port.js";

const open = { type: PORT_OPEN, portId: "p1", wikiUri: "lar:///w", width: "skinny", actor: "alice", maxBatchBytes: 4096 };

describe("the record port reads whole at the island door", () => {
  test("a port:open with an unknown width, or with no batch bound, vanishes at the door; CONTROL: a well-formed one passes", () => {
    expect(isVesselToIslandMsg(open)).toBe(true);
    expect(readPortVesselMsg(open)).not.toBeNull();
    expect(isVesselToIslandMsg({ ...open, width: "wide" })).toBe(false);
    const { maxBatchBytes: _m, ...rest } = open;
    expect(isVesselToIslandMsg(rest)).toBe(false);
  });
  test("the port carries no save: a write and an answer to one read as nothing at either door", () => {
    for (const type of ["port:write", "port:written"]) {
      const msg = { type, portId: "p1", records: [{ title: "T", fields: { text: "x" } }] };
      expect([readPortVesselMsg(msg), readPortIslandMsg(msg), isVesselToIslandMsg(msg), isIslandToVesselMsg(msg)], type).toEqual([null, null, false, false]);
    }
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
  test("wire bounds refuse too many renders and an oversized presence; CONTROL: limits pass", () => {
    expect(readPortVesselMsg({ ...open, renders: ["html", "text", "blocks", "label-html", "html"] })).toBeNull();
    expect(readPortVesselMsg({ ...open, renders: ["html"] })).not.toBeNull();
    const presence = { type: PORT_PRESENCE, portId: "p1", actorKey: "alice", beat: 1, state: { cursor: "x" } };
    expect(readPortVesselMsg(presence)).not.toBeNull();
    expect(readPortVesselMsg({ ...presence, state: "x".repeat(4097) })).toBeNull();
  });
});

describe("the record port reads whole at the vessel door", () => {
  test("port-record-has-no-size: a snapshot, changes and a loaded record each carry one record past every sync message", () => {
    const record = { title: "Tome", fields: { text: "x".repeat(18 * 1024 * 1024) } };
    expect(readPortIslandMsg(mkPortSnapshot({ portId: "p1", i: 1, n: 1, records: [record] }))).not.toBeNull();
    expect(readPortIslandMsg(mkPortChanges({ portId: "p1", entries: [record] }))).not.toBeNull();
    expect(readPortIslandMsg({ type: "port:answer", portId: "p1", askId: "a", status: "answered", result: [record] })).not.toBeNull();
  });
  test("a title runs as long as a person types it, and takes no neighbour out of the snapshot, the changes or an ask with it", () => {
    const records = [{ title: "long ".repeat(400), fields: { text: "t" } }, { title: "Neighbour", fields: {} }];
    expect(readPortIslandMsg(mkPortSnapshot({ portId: "p1", i: 1, n: 1, records }))).toMatchObject({ records });
    expect(readPortIslandMsg(mkPortChanges({ portId: "p1", entries: records }))).toMatchObject({ entries: records });
    const titles = records.map((record) => record.title), ask = { type: "port:ask", portId: "p1", askId: "a", kind: "render" };
    expect(readPortVesselMsg({ ...ask, titles })).toMatchObject({ titles });
    expect(readPortVesselMsg({ ...ask, titles: [""] }), "a title still says something").toBeNull();
  });
  test("a snapshot chunk, changes, a reset and an answer by title pass; malformed ones vanish", () => {
    expect(isIslandToVesselMsg(mkPortSnapshot({ portId: "p1", i: 1, n: 1, records: [{ title: "T", fields: { text: "t" } }] }))).toBe(true);
    expect(isIslandToVesselMsg(mkPortSnapshot({ portId: "p1", i: 2, n: 1, records: [] }))).toBe(false);
    expect(isIslandToVesselMsg(mkPortChanges({ portId: "p1", entries: [{ title: "T", fields: {} }, { title: "Gone", fields: {}, deleted: true }] }))).toBe(true);
    expect(isIslandToVesselMsg({ type: "port:changes", portId: "p1", entries: [{ title: "T" }] })).toBe(false);
    expect(isIslandToVesselMsg(mkPortReset({ portId: "p1", reason: "island-restarted" }))).toBe(true);
    expect(isIslandToVesselMsg({ type: "port:reset", portId: "p1", reason: "bored" })).toBe(false);
    expect(readPortIslandMsg({ type: "port:answer", portId: "p1", askId: "a", status: "refused" })).toBeNull();
  });
  test("wire bounds refuse arrays of more than 4096 records and a record of more than 256 fields; CONTROL: one record passes, and so do 256 fields", () => {
    const record = { title: "T", fields: {} };
    expect(readPortIslandMsg({ type: "port:snapshot", portId: "p1", i: 1, n: 1, records: [record] })).not.toBeNull();
    expect(readPortIslandMsg({ type: "port:snapshot", portId: "p1", i: 1, n: 1, records: Array.from({ length: 4097 }, () => record) })).toBeNull();
    expect(readPortIslandMsg({ type: "port:changes", portId: "p1", entries: [record] })).not.toBeNull();
    expect(readPortIslandMsg({ type: "port:changes", portId: "p1", entries: Array.from({ length: 4097 }, () => record) })).toBeNull();
    const wide = (n: number) => ({ title: "T", fields: Object.fromEntries(Array.from({ length: n }, (_, i) => [`f${i}`, "x"])) });
    expect([256, 257].map((n) => readPortIslandMsg({ type: "port:changes", portId: "p1", entries: [wide(n)] }) !== null)).toEqual([true, false]);
  });
});
