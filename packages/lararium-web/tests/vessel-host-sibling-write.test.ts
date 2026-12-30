/**
 * vessel-host-sibling-write — A TAB SPEAKS AS ITS FACE ALONE, ON NAMED WIKIS TOO (lar:///ha.ka.ba/lares/api/pono/session-contract#/rulings).
 *
 *   SW1 RED a lit sibling's message to a named wiki reaches that face's own surface, and no other face's. CONTROL: the worn face's own
 *       message there reaches the worn face's surface.
 *
 * The vessel the host lights stands in for the real one: its ports keep what each surface's wiki took.
 */
import { describe, expect, test } from "vitest";
import { boundFace, fakeVessel, hostOver, until } from "./vessel-host.rig.js";

describe("each tab reaches a named wiki as its own face", () => {
  test("SW1 RED a sibling's message reaches its own face's surface — CONTROL: the worn tab's message reaches the worn face's", async () => {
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
      ports: { place: (surface: string, binding: string, msg: { type: string }, face: string) => { reached.push(`${face === sibling ? "sibling" : face === worn ? "worn" : "nobody"} ${surface} ${binding} ${msg.type}`); return { ok: true }; }, close: () => undefined, wake: async () => null },
    });
    const sit = hostOver(idbName, openVessel);
    const a = sit({ face: worn });
    await until("the worn face lit", () => log.includes(`lit ${worn}`) && a.admitted());
    const b = sit({ face: sibling });
    await until("the sibling lit", () => log.includes(`lit ${sibling}`) && b.admitted());
    const place = (t: typeof a, binding: string, msg: Record<string, unknown>): void => t.send({ t: "port:place", surface: "notes", binding, msg: { portId: binding, ...msg } });

    place(b, "sib", { type: "port:open" });
    place(b, "sib", { type: "port:ask", askId: "l1", kind: "load", subject: "Page" });
    place(b, "sib", { type: "port:presence", actorKey: "sib", beat: 1 });
    await until("the sibling's last word hears an end", () => b.all("port-msg").length > 0 || reached.some((r) => r.endsWith("port:presence")));
    expect(reached).toEqual(["sibling notes sib port:open", "sibling notes sib port:ask", "sibling notes sib port:presence"]);
    expect([b.all("port-msg"), b.all("port:refused")]).toEqual([[], []]);

    place(a, "own", { type: "port:ask", askId: "l2", kind: "load", subject: "Mine" });
    await until("CONTROL: the worn tab's ask lands", () => reached.includes("worn notes own port:ask"));
  });
});
