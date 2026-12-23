/** port-lease — the door between a page's port and its island: one holder acts, on the grant that stands now. */
import { describe, expect, test } from "vitest";
import { makePortDoor } from "../src/port-lease.js";
import type { PortGrant, PortMsg_Open } from "../src/record-port.js";

const grant: PortGrant = { faceId: "face", actor: "actor", edits: true, bags: ["b"], admin: false };
const open: PortMsg_Open = { type: "port:open", portId: "p", wikiUri: "wiki", width: "skinny", actor: "page", edits: true, maxRecordBytes: 4096, maxBatchBytes: 8192 };
const write = { type: "port:write", portId: "p", txId: "t", records: [{ title: "T", fields: {} }] };
const refused = (reason: string) => ({ ok: false, reason });

function door(first: PortGrant | null = grant) {
  const now = { grant: first }, posted: string[] = [], held: string[] = [];
  const made = makePortDoor({ policy: () => now.grant, onHeld: (scope, holds) => { held.push(`${holds ? "+" : "-"}${scope}`); }, post: (scope, msg) => { posted.push(`${scope} ${msg.type}`); } });
  return { ...made, now, posted, held };
}

describe("a page's port", () => {
  test.each([
    open, write, { type: "port:ack", portId: "p", cursor: "c" }, { type: "port:ask", portId: "p", askId: "a", kind: "filter", subject: "[all[]]" },
    { type: "port:presence", portId: "p", actorKey: "a", beat: 1 }, { type: "port:widen", portId: "p", width: "full" }, { type: "port:close", portId: "p" },
  ])("$type: its holder alone acts on it", (msg) => {
    const { place, posted } = door();
    if (msg !== open) expect(place("wiki", "A", msg)).toEqual(refused("port-unleased"));
    expect(place("wiki", "A", open)).toEqual({ ok: true });
    expect(posted, "the lease reaches the island first").toEqual(["wiki port:lease", "wiki port:open"]);
    expect(place("wiki", "B", msg)).toEqual(refused("port-owned"));
    expect(posted).toHaveLength(2);
    if (msg !== open) expect(place("wiki", "A", msg)).toEqual({ ok: true });
  });

  test.each([
    ["a forged lease", { type: "port:lease", portId: "p", grant }, "port-kind-refused"],
    ["the island's own word", { type: "port:snapshot", portId: "p" }, "port-kind-refused"],
    ["a write with no records", { type: "port:write", portId: "p" }, "port-malformed"],
  ])("%s never crosses", (_name, msg, reason) => {
    const { place, posted } = door();
    expect(place("wiki", "A", msg)).toEqual(refused(reason));
    expect(posted).toEqual([]);
  });

  test("a grant that moves re-leases before the next act, and one that ends frees the port", () => {
    const { place, posted, now } = door(null);
    expect(place("wiki", "A", open)).toEqual(refused("port-not-granted"));
    now.grant = grant;
    place("wiki", "A", open); place("wiki", "A", write);
    now.grant = { ...grant, edits: false };
    place("wiki", "A", write);
    now.grant = null;
    expect(place("wiki", "A", write)).toEqual(refused("port-not-granted"));
    expect(posted.map((p) => p.slice("wiki port:".length))).toEqual(["lease", "open", "write", "lease", "write", "gone"]);
    now.grant = grant;
    expect(place("wiki", "B", open).ok).toBe(true);
  });

  test("a binding that closes frees its port on every island, and an island that leaves frees its own alone", () => {
    const { place, posted, held, closeBinding, releaseScope } = door();
    for (const scope of ["one", "two"]) place(scope, "A", open);
    releaseScope("one");
    expect([place("one", "B", open).ok, place("two", "B", open).ok]).toEqual([true, false]);
    closeBinding("A");
    expect(posted.filter((p) => p.endsWith("gone"))).toEqual(["two port:gone"]);
    expect(place("two", "B", open).ok).toBe(true);
    place("one", "B", { ...open, portId: "q" });
    place("one", "B", { type: "port:close", portId: "p" });
    expect(held, "each island hears its first port and its last").toEqual(["+one", "+two", "-one", "+one", "-two", "+two"]);
  });
});
