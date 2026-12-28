/**
 * vessel-host-stale-tabs — A TAB WHOSE FACE LEFT THE WORN SEAT HEARS SO (lar:///ha.ka.ba/lares/api/pono/session-contract#/rulings).
 *
 *   SB0 RED the protocol's table carries `unworn` on a status, as an optional field.
 *   SB1 RED a wear to a sibling's face: the tab whose face stays lit hears `unworn: true` and lives, and hears no `status{face}`
 *       and no `wearNext`; the newly worn face's tab hears `unworn: false`.
 *   SB2 RED a wear that leaves a tab's face dark ends that tab by `face-not-worn`. CONTROL: the worn face's tab lives.
 *   SB3 RED the reading waits for the sibling's own provider: nothing reaches its tab while that provider still lights.
 *   SB4 RED a wear back tells the first tab `unworn: false` and the other `unworn: true`.
 *   SB5 RED the page's readings say it in plain words, with no face id.
 *
 * The vessel the host lights stands in for the real one: each vessel it opens lights its own sibling set, one provider at a time.
 */
import { describe, expect, test } from "vitest";
import { makeVesselReadings } from "../src/page/vessel-readings.js";
import { VESSEL_PROTOCOL_TABLE } from "../src/vessel-protocol.js";
import { boundFace, fakeVessel, hostOver, until } from "./vessel-host.rig.js";

/** Two faces, the first worn and the second lit beside it; `dark` names faces whose provider refuses, `held` one that waits. */
async function twoLit(label: string) {
  const idbName = `host-stale-${label}-${crypto.randomUUID()}`;
  const worn = await boundFace(idbName), sibling = await boundFace(idbName);
  const log: string[] = [];
  const dark = new Set<string>();
  const held = new Map<string, Promise<void>>();
  const base = fakeVessel(log);
  const openVessel = async (o: { idbName: string; face?: string | null }) => {
    const lit = new Set<string>();
    log.push(`open ${o.face}`);
    return {
      ...(await base(o)),
      litFaces: () => [...(o.face ? [o.face] : []), ...[...lit].filter((f) => f !== o.face)],
      faceProviders: {
        lit: async (f: string) => {
          log.push(`lighting ${f} under ${o.face}`);
          await held.get(f);
          if (dark.has(f) && f !== o.face) throw new Error("face-not-lit");
          lit.add(f);
          log.push(`lit ${f}`);
        },
        drop: async (f: string) => { lit.delete(f); },
      },
    };
  };
  const sit = hostOver(idbName, openVessel);
  const a = sit({ face: worn });
  await until("the first face lit", () => log.includes(`lit ${worn}`) && a.admitted());
  const b = sit({ face: sibling });
  await until("the sibling lit", () => log.includes(`lit ${sibling}`) && b.admitted());
  return { a, b, sit, idbName, worn, sibling, log, dark, held };
}

type Tab = Awaited<ReturnType<typeof twoLit>>["a"];
const unworn = (t: Tab): boolean[] => t.all("status").flatMap((m) => (m.status.unworn !== undefined ? [m.status.unworn] : []));
const named = (t: Tab): string[] => t.all("status").flatMap((m) => [m.status.face, m.status.wearNext].filter((f): f is string => f !== undefined));
const wearSend = (t: Tab, ordinal: number): void => t.send({ t: "verb", callId: crypto.randomUUID(), argv: ["vessel", "wear", `h${ordinal}`], readFace: "http://127.0.0.1:1" });

describe("the status says a tab's face stands unworn", () => {
  test("SB0 RED the table carries the optional field", () => {
    expect((VESSEL_PROTOCOL_TABLE.records.VesselStatus as Record<string, number>)["unworn"]).toBe(0);
  });

  test("SB1 RED a wear to the sibling tells the left tab `unworn` and no face; the newly worn tab hears `unworn: false`", async () => {
    const s = await twoLit("lit");
    await until("the sibling tab hears it stands unworn", () => unworn(s.b).length > 0);
    expect(unworn(s.a), "CONTROL: the worn face's tab hears nothing of it").toEqual([]);
    const before = named(s.a).length;
    wearSend(s.b, 1);
    await until("the left tab hears it", () => unworn(s.a).length > 0);
    await until("the worn tab hears it", () => unworn(s.b).at(-1) === false);
    expect(unworn(s.a)).toEqual([true]);
    expect(named(s.a).slice(before), "no face named to the left tab").toEqual([]);
    expect(s.a.all("ended")).toEqual([]);
  });

  test("SB2 RED a wear that leaves a face dark ends its tab by face-not-worn — CONTROL: the worn face's tab lives", async () => {
    const s = await twoLit("dark");
    s.dark.add(s.worn);
    const before = named(s.a).length;
    wearSend(s.b, 1);
    await until("the dark tab hears its end", () => s.a.all("ended").length > 0);
    expect(s.a.all("ended").map((m) => m.refusal)).toEqual(["face-not-worn"]);
    expect(s.a.all("ended")[0]!.why, "no face id in a page's words").not.toContain(s.sibling);
    expect(unworn(s.a)).toEqual([]);
    expect(named(s.a).slice(before)).toEqual([]);
    expect(s.b.all("ended")).toEqual([]);
  });

  test("SB3 RED a sibling's reading waits for its own provider to settle", async () => {
    const s = await twoLit("held");
    let release!: () => void;
    s.held.set(s.worn, new Promise<void>((r) => { release = r; }));
    wearSend(s.b, 1);
    await until("the first face's provider lights again", () => s.log.includes(`lighting ${s.worn} under ${s.sibling}`));
    await new Promise((r) => setTimeout(r, 100));
    expect([unworn(s.a), s.a.all("ended")], "nothing said while its provider lights").toEqual([[], []]);
    release();
    await until("the left tab hears it", () => unworn(s.a).length > 0);
    expect(unworn(s.a)).toEqual([true]);
    expect(s.a.all("ended")).toEqual([]);
  });

  test("SB4 RED a wear back tells the first tab `unworn: false` and the other `unworn: true`", async () => {
    const s = await twoLit("back");
    wearSend(s.b, 1);
    await until("the first tab unworn", () => unworn(s.a).at(-1) === true);
    await until("the second tab worn", () => unworn(s.b).at(-1) === false);
    wearSend(s.a, 0);
    await until("the first tab worn again", () => unworn(s.a).at(-1) === false);
    await until("the second tab unworn", () => unworn(s.b).at(-1) === true);
  });

  test("SB5 RED the readings say it in plain words", () => {
    const readings = makeVesselReadings(() => 0);
    readings.hear({ kind: "status", status: { unworn: true } } as never);
    expect(readings.readings()).toEqual([{ k: "drawn", v: "lit, not drawn here", tone: "warn" }]);
    readings.hear({ kind: "status", status: { unworn: false } } as never);
    expect(readings.readings()).toEqual([{ k: "drawn", v: "drawn here", tone: "ok" }]);
  });
});
