/**
 * vessel-host-sibling-write — A TAB WRITES ONLY ITS FACE, ON NAMED WIKIS TOO (lar:///ha.ka.ba/lares/api/pono/session-contract#/rulings).
 *
 *   SW1 RED a lit sibling's write on a named wiki answers `port:written`, each title refused `face-not-worn`, and reaches no port.
 *       The answer names no title gone, so the page keeps a refused delete owed too, and no `port:refused` sends it to open again.
 *       CONTROL: the sibling's open and read reach the wiki, and the worn face's own write there lands.
 *
 * The vessel the host lights stands in for the real one: its ports keep what each surface's wiki took.
 */
import { describe, expect, test } from "vitest";
import { readPortIslandMsg } from "@lararium/mesh/record-port";
import { boundFace, fakeVessel, hostOver, until } from "./vessel-host.rig.js";

describe("a named wiki takes writes from the worn face's sessions alone", () => {
  test("SW1 RED a sibling's write refuses by code and stays owed — CONTROL: its reads reach, and the worn tab's write lands", async () => {
    const idbName = `host-sibling-write-${crypto.randomUUID()}`;
    const worn = await boundFace(idbName), sibling = await boundFace(idbName);
    const log: string[] = [];
    const reached: string[] = [];
    const lit = new Set<string>();
    const base = fakeVessel(log);
    const openVessel = async (o: { idbName: string; face?: string | null }) => ({
      ...(await base(o)),
      litFaces: () => [...(o.face ? [o.face] : []), ...[...lit].filter((f) => f !== o.face)],
      faceProviders: { lit: async (f: string) => { log.push(`lit ${f}`); lit.add(f); }, drop: async (f: string) => { lit.delete(f); } },
      ports: { place: (surface: string, binding: string, msg: { type: string }) => { reached.push(`${surface} ${binding} ${msg.type}`); return { ok: true }; }, close: () => undefined, wake: async () => null },
    });
    const sit = hostOver(idbName, openVessel);
    const a = sit({ face: worn });
    await until("the worn face lit", () => log.includes(`lit ${worn}`) && a.admitted());
    const b = sit({ face: sibling });
    await until("the sibling lit", () => log.includes(`lit ${sibling}`) && b.admitted());
    const place = (t: typeof a, binding: string, msg: Record<string, unknown>): void => t.send({ t: "port:place", surface: "notes", binding, msg: { portId: binding, ...msg } });

    place(b, "sib", { type: "port:open" });
    place(b, "sib", { type: "port:ask", askId: "l1", kind: "load", subject: "Page" });
    place(b, "sib", { type: "port:write", records: [{ title: "Page", fields: { title: "Page", text: "owed" } }, { title: "Gone", fields: { title: "Gone" }, tombstone: true, mode: "kapae" }] });
    const written = () => b.all("port-msg").filter((m) => m.binding === "sib").map((m) => m.msg as { type: string });
    await until("the sibling's write hears an end", () => written().length > 0 || reached.some((r) => r.endsWith("port:write")));
    expect(reached, "CONTROL: the open and the read reach the wiki, the write does not").toEqual(["notes sib port:open", "notes sib port:ask"]);
    const answer = written()[0]!;
    expect(readPortIslandMsg(answer), "a well-formed answer").not.toBeNull();
    expect(answer).toMatchObject({ type: "port:written", portId: "sib", records: [{ title: "Page", refused: "face-not-worn" }, { title: "Gone", refused: "face-not-worn" }] });
    expect((answer as unknown as { records: Array<{ deleted?: boolean }> }).records.filter((r) => r.deleted)).toEqual([]);
    expect(b.all("port:refused")).toEqual([]);

    place(a, "own", { type: "port:write", records: [{ title: "Mine", fields: { title: "Mine" } }] });
    await until("CONTROL: the worn tab's write lands", () => reached.includes("notes own port:write"));
  });
});
