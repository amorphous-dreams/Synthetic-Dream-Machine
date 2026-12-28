/**
 * vessel-host-founding-turn — THE FOUNDING TAB HEARS WHICH FACE ITS FOUNDING MADE (lar:///ha.ka.ba/kina/a-new-face-writes-in-the-old-ones-wiki).
 *
 *   FT1 RED a founding beside a standing face posts `status{wearNext}` naming the new face to the founding tab, once; the
 *       tab's session opened wearing the face it kept. CONTROL: a first founding posts none, and a plain hello posts none.
 *
 * The vessel the host lights stands in for the real one: on a founding ask it writes the new face into the scratch store's
 * boot record, as a founding does.
 */
import { describe, expect, test } from "vitest";
import { idbPut, openVesselIdb } from "@lararium/browser";
import { boot, boundFace, fakeVessel, hostOver, stoodIn, until } from "./vessel-host.rig.js";

const nameFaces = async (idbName: string, faces: readonly string[]): Promise<void> => {
  const db = await openVesselIdb(idbName);
  try { await idbPut(db, "bootstrap", "social-bootstrap", { faces: Object.fromEntries(faces.map((f) => [f, { personaGroupId: f }])) }); }
  finally { db.close(); }
};

/** A vessel that founds: a founding ask writes `made` into the store beside `standing`. */
const founding = (standing: readonly string[], made: string) => {
  const base = fakeVessel([]);
  return async (o: { idbName: string; face?: string | null; foundFace?: unknown }) => {
    if (o.foundFace) await nameFaces(o.idbName, [...standing, made]);
    return base(o);
  };
};

type Tab = ReturnType<ReturnType<typeof hostOver>>;
const turns = (t: Tab): string[] => t.all("status").flatMap((m) => (m.status.wearNext !== undefined ? [m.status.wearNext] : []));
/** The vessel's status follows the light, so a turn the light posted reads as heard once it stands. */
const stands = async (t: Tab): Promise<void> => { await until("the vessel stands", () => stoodIn(t)); };

describe("the vessel tells the founding tab which face it made", () => {
  test("FT1 a founding beside a standing face names the new face to the founding tab — CONTROL: a first founding and a plain hello name none", async () => {
    const idbName = `host-founding-beside-${crypto.randomUUID()}`;
    const first = await boundFace(idbName), made = `pg-host-made-${crypto.randomUUID()}`;
    await nameFaces(idbName, [first]);
    const beside = hostOver(idbName, founding([first], made))({ face: first, hello: { boot: { ...boot(idbName), foundFace: { beside: [first] }, faceName: "newt" } } });
    await stands(beside);
    expect(turns(beside), "the founding tab hears the face its founding made").toEqual([made]);

    const idbFirst = `host-founding-first-${crypto.randomUUID()}`, only = `pg-host-only-${crypto.randomUUID()}`;
    const firstFounding = hostOver(idbFirst, founding([], only))({ hello: { boot: { ...boot(idbFirst), foundFace: true, faceName: "heron" } } });
    await stands(firstFounding);
    expect(turns(firstFounding), "CONTROL: a first founding's session wears what it founds").toEqual([]);

    const idbPlain = `host-founding-plain-${crypto.randomUUID()}`;
    const kept = await boundFace(idbPlain);
    await nameFaces(idbPlain, [kept]);
    const plain = hostOver(idbPlain, founding([kept], "unmade"))({ face: kept });
    await stands(plain);
    expect(turns(plain), "CONTROL: a plain hello names no face to wear").toEqual([]);
  });
});
