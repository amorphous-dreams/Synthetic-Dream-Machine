/**
 * vessel-host-stale-tabs — A TAB LIVES WHILE ITS FACE STANDS LIT, whichever face the vessel booted
 * (lar:///ha.ka.ba/memory/rulings/a-tab-wears-the-vessel-lights).
 *
 *   SB1 RED a face lit beside the booted one stands on its own surface: its tab hears no `unworn` and no end.
 *   SB2 a face whose provider refuses ends its tab by `face-not-worn`, with no face id in the words. CONTROL: the booted face's
 *       tab lives.
 *   SB3 nothing reaches that tab while its provider still lights.
 *
 * The vessel the host lights stands in for the real one: it lights its own sibling set, one provider at a time.
 */
import { describe, expect, test } from "vitest";
import { boot, boundFace, fakeVessel, hostOver, nameFaces, until } from "./vessel-host.rig.js";

/** Two faces, the first worn and the second lit beside it; `dark` names faces whose provider refuses, `held` one that waits. */
async function twoLit(label: string) {
  const idbName = `host-stale-${label}-${crypto.randomUUID()}`;
  const worn = await boundFace(idbName), sibling = await boundFace(idbName);
  await nameFaces(idbName, [worn, sibling]);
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
        drop: async (f: string) => { lit.delete(f); log.push(`dropped ${f}`); },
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

describe("a tab lives while its face stands lit", () => {
  test("SB1 RED a lit sibling's tab hears no word of standing apart", async () => {
    const s = await twoLit("lit");
    await new Promise((r) => setTimeout(r, 150));
    expect([unworn(s.a), unworn(s.b), s.a.all("ended"), s.b.all("ended")]).toEqual([[], [], [], []]);
  });

  test("SB2 SB3 a tab whose face's provider refuses ends once that provider settles, and never before — CONTROL: the booted face's tab lives", async () => {
    const s = await twoLit("dark");
    let release!: () => void;
    // The sibling's one tab leaves, so its next tab lights it again.
    s.b.send({ t: "page:life", life: "pagehide" });
    await until("the sibling goes dark", () => s.log.includes(`dropped ${s.sibling}`));
    s.dark.add(s.sibling);
    s.held.set(s.sibling, new Promise<void>((r) => { release = r; }));
    const lights = (): number => s.log.filter((l) => l === `lighting ${s.sibling} under ${s.worn}`).length, before = lights();
    const again = s.sit({ face: s.sibling });
    await until("the sibling's provider lights again", () => lights() > before);
    await new Promise((r) => setTimeout(r, 100));
    expect(again.all("ended"), "nothing said while its provider lights").toEqual([]);
    release();
    await until("the dark tab hears its end", () => again.all("ended").length > 0);
    expect(again.all("ended").map((m) => m.refusal)).toEqual(["face-not-worn"]);
    expect(again.all("ended")[0]!.why).not.toContain(s.sibling);
    expect(s.a.all("ended")).toEqual([]);
  });
});
