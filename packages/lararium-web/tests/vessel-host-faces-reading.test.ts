/**
 * vessel-host-faces-reading — THE FACES PANE'S TWO VERBS over the page's own port (lar:///ha.ka.ba/course/every-tab-wears-its-own-face).
 *
 *   FR1 RED   `vessel faces` gives every face this browser holds by its ordinal as `{h, lit, worn, mine}`, to a tab wearing the
 *             worn face and to a sibling's tab alike, with no face id in the answer. An unlocked tab hears each face's pet name
 *             from this browser's own store.
 *   FR2 RED   a session that has not unlocked reads `h` and `mine` alone: no pet name, nothing the vessel holds open (console H5).
 *   FR3 RED   `vessel choose h<N>` from a lone tab answers it with `wearNext` for that face, dark ones too, and turns nothing
 *             else: the vessel composes no other light. CONTROL: an ordinal the index holds no face at refuses by name.
 *   FR4 RED   while another tab stands connected, `vessel choose` refuses `face-switch-needs-lone-tab` and sends no `wearNext`.
 *   FR5 RED   a refused choice stays nowhere: the asking tab's own store keeps the face it wore, and once every tab closes,
 *             neither that tab's reload nor a new tab opens on the refused face.
 *
 * The vessel the host lights stands in, as in vessel-host-faces.
 */
import { describe, expect, test } from "vitest";
import { idbPut, makeBrowserPersonaPetnameStore, openVesselIdb } from "@lararium/browser";
import { boundFace, fakeVessel, hostOver, until } from "./vessel-host.rig.js";
import { turnTabFace } from "../src/vessel-port.js";

/** Three faces bound here (h2 stays dark), a tab wearing h0 (the vessel wears it) and a tab wearing h1 (lit beside). */
async function standThree() {
  const idbName = `host-reading-${crypto.randomUUID()}`;
  const faces = [await boundFace(idbName), await boundFace(idbName), await boundFace(idbName)] as const;
  // The store's founded-faces record, as a founding writes it.
  const db = await openVesselIdb(idbName);
  try { await idbPut(db, "bootstrap", "social-bootstrap", { faces: Object.fromEntries(faces.map((f) => [f, { personaGroupId: f }])) }); }
  finally { db.close(); }
  const names = await makeBrowserPersonaPetnameStore(idbName);
  await names.set(0, "gecko");
  await names.set(1, "moth");
  await names.set(2, "heron");
  const log: string[] = [], lit = new Set<string>(), base = fakeVessel(log);
  const openVessel = async (o: { idbName: string; face?: string | null }) => {
    log.push(`open ${o.face ?? "none"}`);
    return {
      ...(await base(o)),
      litFaces: () => [...(o.face ? [o.face] : []), ...[...lit].filter((f) => f !== o.face)],
      faceProviders: { lit: async (f: string) => { lit.add(f); log.push(`lit ${f}`); }, drop: async (f: string) => { lit.delete(f); } },
    };
  };
  const sit = hostOver(idbName, openVessel);
  const a = sit({ face: faces[0] });
  await until("the worn face lit", () => log.includes(`lit ${faces[0]}`));
  const b = sit({ face: faces[1] });
  await until("the sibling lit", () => log.includes(`lit ${faces[1]}`));
  return { idbName, faces, log, sit, a, b };
}
type Tab = Awaited<ReturnType<typeof standThree>>["a"];
const verb = (t: Tab, ...argv: string[]) => t.call({ t: "verb", argv, readFace: "http://127.0.0.1:1" });
const read = async (t: Tab): Promise<unknown> => {
  const reply = await verb(t, "vessel", "faces");
  expect(reply.ok, JSON.stringify(reply)).toBe(true);
  return (reply as { value: unknown }).value;
};
const turns = (t: Tab): unknown[] => t.all("status").flatMap((m) => (m.status.wearNext === undefined ? [] : [m.status.wearNext]));

describe("the vessel answers the faces pane", () => {
  test("FR1 RED vessel faces reads every held face by ordinal, to the worn face's tab and a sibling's alike, with no id", async () => {
    const t = await standThree();
    const worn = await read(t.a), sibling = await read(t.b);
    expect(worn).toEqual({ faces: [
      { h: 0, mine: true, lit: true, worn: true, name: "gecko" },
      { h: 1, mine: false, lit: true, worn: false, name: "moth" },
      { h: 2, mine: false, lit: false, worn: false, name: "heron" },
    ] });
    expect(sibling).toEqual({ faces: [
      { h: 0, mine: false, lit: true, worn: true, name: "gecko" },
      { h: 1, mine: true, lit: true, worn: false, name: "moth" },
      { h: 2, mine: false, lit: false, worn: false, name: "heron" },
    ] });
    for (const face of t.faces) expect(JSON.stringify([worn, sibling])).not.toContain(face);
  });

  test("FR2 RED a session that has not unlocked reads its ordinals and its own, no pet name and never what stands open", async () => {
    const t = await standThree();
    const waiting = t.sit({ face: t.faces[2], route: null });
    await until("the unlock ask", () => waiting.asks().length > 0);
    expect(await read(waiting)).toEqual({ faces: [{ h: 0, mine: false }, { h: 1, mine: false }, { h: 2, mine: true }] });
  });

  const leave = (tab: Tab): void => tab.send({ t: "page:life", life: "pagehide" });

  test("FR3 RED a lone tab's vessel choose answers it with the face to wear, and turns nothing else", async () => {
    const t = await standThree();
    leave(t.a);
    const opened = () => t.log.filter((l) => l.startsWith("open")).length, before = opened();
    const chosen = await verb(t.b, "vessel", "choose", "h2");
    expect(chosen.ok, JSON.stringify(chosen)).toBe(true);
    expect((chosen as { value: unknown }).value).toEqual({ op: "choose", h: 2 });
    await until("the asking tab told", () => turns(t.b).length > 0);
    expect(turns(t.b)).toEqual([t.faces[2]]);
    expect(turns(t.a), "no other tab hears anything").toEqual([]);
    expect(opened(), "a choice composes nothing").toBe(before);
    expect(await verb(t.b, "vessel", "choose", "h9")).toMatchObject({ ok: false, error: { refusal: "verb-not-held" } });
  });

  test("FR4 RED with another tab connected, vessel choose refuses by its code and turns no tab", async () => {
    const t = await standThree();
    expect(await verb(t.b, "vessel", "choose", "h2")).toMatchObject({ ok: false, error: { refusal: "face-switch-needs-lone-tab" } });
    expect(await verb(t.a, "vessel", "choose", "h2"), "the worn face's tab hears the same").toMatchObject({ ok: false, error: { refusal: "face-switch-needs-lone-tab" } });
    expect([...turns(t.a), ...turns(t.b)]).toEqual([]);
    leave(t.a);
    expect(await verb(t.b, "vessel", "choose", "h2"), "CONTROL: the other tab closed, the same choice lands").toMatchObject({ ok: true });
  });

  test("FR5 RED a refused choice stays nowhere: neither the tab's reload nor a new tab opens on it", async () => {
    const t = await standThree();
    // The asking tab's own `sessionStorage`, written by the page's own rule for what the vessel tells it.
    sessionStorage.setItem("lares:tab-face", t.faces[1]);
    try {
      await verb(t.b, "vessel", "choose", "h2");
      for (const m of t.b.all("status")) turnTabFace(m.status, () => undefined);
      expect(sessionStorage.getItem("lares:tab-face"), "the tab keeps the face it wore").toBe(t.faces[1]);
    } finally { sessionStorage.removeItem("lares:tab-face"); }
    leave(t.a); leave(t.b);
    await until("every tab's session closed", () => t.log.includes("down"));
    const next = t.sit();
    await until("the new tab heard the face it wears", () => next.all("status").some((m) => m.status.face !== undefined));
    expect(next.all("status").find((m) => m.status.face !== undefined)!.status.face).not.toBe(t.faces[2]);
  });
});
