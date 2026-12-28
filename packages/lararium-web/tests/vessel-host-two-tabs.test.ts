/**
 * vessel-host-two-tabs — TWO TABS OVER ONE VESSEL KEEP THEIR FACES (lar:///ha.ka.ba/kina/a-new-face-writes-in-the-old-ones-wiki).
 *
 *   TT1 RED a tab that names no face, arriving at a lit vessel, wears the face that vessel stands lit for, and hears that face
 *       as its own selection; so does one arriving while the light runs. CONTROL: a tab that names a face keeps it.
 *
 * The vessel the host lights stands in for the real one. on a founding ask it writes the new face into the scratch store's
 * boot record, as a founding does.
 */
import { describe, expect, test } from "vitest";
import { idbPut, openVesselIdb } from "@lararium/browser";
import { boundFace, fakeVessel, hostOver, stoodIn, until } from "./vessel-host.rig.js";

const nameFaces = async (idbName: string, faces: readonly string[]): Promise<void> => {
  const db = await openVesselIdb(idbName);
  try { await idbPut(db, "bootstrap", "social-bootstrap", { faces: Object.fromEntries(faces.map((f) => [f, { personaGroupId: f }])) }); }
  finally { db.close(); }
};

type Tab = ReturnType<ReturnType<typeof hostOver>>;
const worn = (t: Tab): string[] => t.all("status").flatMap((m) => (m.status.face !== undefined ? [m.status.face] : []));
const ended = (t: Tab) => t.all("ended");

/** A store of two bound faces in its boot record, and a vessel whose surface switches land in `log`. */
async function twoFaces(label: string) {
  const idbName = `host-tabs-${label}-${crypto.randomUUID()}`;
  const first = await boundFace(idbName), second = await boundFace(idbName);
  await nameFaces(idbName, [first, second]);
  const log: string[] = [];
  const base = fakeVessel(log);
  const openVessel = async (o: { idbName: string; face?: string | null }) => {
    log.push(`open ${o.face ?? "none"}`);
    return { ...(await base(o)), activeSurface: () => "s", setActiveSurface: (surface: string) => { log.push(`surface ${surface}`); } };
  };
  return { idbName, first, second, log, openVessel };
}

describe("a tab that names no face wears the face the lit vessel wears", () => {
  test("TT1 a fresh tab wears the lit vessel's face — CONTROL: a tab naming its own face keeps it", async () => {
    const s = await twoFaces("fresh");
    const sit = hostOver(s.idbName, s.openVessel);
    const a = sit({ face: s.second });
    await until("the second face lit", () => s.log.includes(`lit ${s.second}`) && stoodIn(a));
    const b = sit();
    await until("the fresh tab admitted", () => stoodIn(b) || ended(b).length > 0);
    expect(worn(b), "the fresh tab hears the lit face as its own").toEqual([s.second]);
    expect(b.asks().every((q) => q.face === s.second), "its unlock asks that face").toBe(true);
    b.send({ t: "set-surface", surface: "from-fresh" });
    await until("the fresh tab's surface act lands", () => s.log.includes("surface from-fresh"));

    const own = sit({ face: s.first });
    await until("the naming tab admitted", () => stoodIn(own) || ended(own).length > 0);
    expect(worn(own), "CONTROL: a tab that names a face keeps it").toEqual([s.first]);
  });

  test("TT1b a fresh tab arriving while the vessel lights wears the face that light wears", async () => {
    const s = await twoFaces("lighting");
    let stand!: () => void;
    const gate = new Promise<void>((resolve) => { stand = resolve; });
    const sit = hostOver(s.idbName, async (o: { idbName: string; face?: string | null }) => { const v = await s.openVessel(o); await gate; return v; });
    const a = sit({ face: s.second });
    await until("the light runs", () => s.log.includes(`open ${s.second}`));
    const b = sit();
    await until("the fresh tab asks", () => b.asks().length > 0);
    expect(b.asks()[0]!.face, "the ask names the face the light wears").toBe(s.second);
    stand();
    await until("both stand", () => stoodIn(a) && stoodIn(b));
  });
});
