/**
 * vessel-host-remembers — THIS BROWSER OPENS UNDER THE FACE ITS PERSON LAST CHOSE (lar:///ha.ka.ba/memory/rulings/a-tab-wears-the-vessel-lights).
 *
 * Each case closes every tab, ends the keeper worker and lets the first host go, then stands a fresh host and a fresh keeper over the
 * same store. Nothing in memory crosses, so the resting record alone (`browser-worn-home`) can name the face.
 *
 *   RM1 RED a person chooses h2 and closes every tab: a new tab that names no face opens under h2.
 *       CONTROL: a store where nobody ever chose opens under its first face.
 *   RM2 RED two tabs choose, h2 first and h1 after, and h2's tab closes last: a new tab opens under h1. The person's latest CHOICE
 *       names the face. Closing a tab chooses nothing: a browser that quits ends its tabs in an order nobody picked.
 *   RM3 RED a founding turns its tab to the new face, and that landing counts as a choice: with no switch pressed since, every tab
 *       closed and the keeper gone, a new tab opens under the face founded last.
 *   RM4 RED "Drop this tab's choice of face and load again" lands on the face the device remembers, h2, the last one chosen. Another tab
 *       under h1 names nothing, and neither does the face this tab wore by its own stored key.
 *   RM5 RED a face whose light refuses, though chosen last, never takes the tab that lets it go: the tab lands on one that opens.
 */
import { afterEach, describe, expect, test } from "vitest";
import { lockBrowserCustody, sealBrowserKeystore, unlockBrowserCustody } from "@lararium/browser";
import { boot, boundFace, fakeVessel, hostOver, nameFaces, ROUTE, until } from "./vessel-host.rig.js";

const workers: Worker[] = [];
afterEach(() => { for (const w of workers.splice(0)) w.terminate(); });

/** A fresh host over a fresh keeper worker. */
function standHouse(idbName: string, founds?: readonly string[], refuses?: string) {
  const worker = new Worker(new URL("./fixtures/keeper-stand-in-roots.worker.ts", import.meta.url), { type: "module" });
  workers.push(worker);
  const { port1, port2 } = new MessageChannel();
  worker.postMessage({ t: "vessel" }, [port2]);
  const house = crypto.randomUUID();
  const log: string[] = [], lit = new Set<string>(), base = fakeVessel(log);
  const sit = hostOver(idbName, async (o: { idbName: string; face?: string | null }) => ({
    ...(await base(o)),
    // The made face reads last in the roster `founds` names.
    makeFace: async () => { await nameFaces(idbName, founds!); return founds!.at(-1)!; },
    litFaces: () => [...(o.face ? [o.face] : []), ...[...lit].filter((f) => f !== o.face)],
    faceProviders: { lit: async (f: string) => { if (f === refuses) throw new Error("face-not-lit"); lit.add(f); }, drop: async (f: string) => { lit.delete(f); } },
  }), {
    keeper: Promise.resolve(port1),
    // A vessel worker gives its locks back as it ends; one test page never ends, so each house asks under names of its own.
    locks: { request: (name: string, ...rest: [never]) => navigator.locks.request(`${house}:${name}`, ...rest) },
  });
  /** Every tab closes, the last to close named last; then the keeper ends with all it held in memory. */
  const goDark = async (...tabs: Array<ReturnType<typeof sit>>): Promise<void> => {
    for (const t of tabs) t.send({ t: "page:life", life: "pagehide" });
    await until("the vessel stands down", () => log.includes("down"));
    worker.terminate();
  };
  /** The vessel's own boot opens the place as it lights; the stand-in opens it here. */
  const openPlace = async (): Promise<void> => { expect(await unlockBrowserCustody(idbName, [{ kind: "passphrase", passphrase: ROUTE }])).toMatchObject({ reading: "opens" }); };
  return { sit, goDark, openPlace };
}
type Tab = ReturnType<ReturnType<typeof standHouse>["sit"]>;
const choose = async (t: Tab, h: number): Promise<void> => {
  const reply = await t.call({ t: "verb", argv: ["vessel", "choose", `h${h}`], readFace: "http://127.0.0.1:1" });
  expect(reply.ok, JSON.stringify(reply)).toBe(true);
};
/** The face a tab that names none opens under. */
async function freshTab(idbName: string): Promise<string[]> {
  const t = standHouse(idbName).sit();
  await until("the fresh tab opens or ends", () => t.admitted() || t.all("ended").length > 0).catch((err: unknown) => { throw new Error(`${String(err)}: it heard ${JSON.stringify(t.heard).slice(0, 1500)}`); });
  expect(t.all("ended")).toEqual([]);
  return t.all("status").flatMap((m) => (m.status.face !== undefined ? [m.status.face] : []));
}
async function threeFaces() {
  const idbName = `host-remembers-${crypto.randomUUID()}`;
  const faces = [await boundFace(idbName), await boundFace(idbName), await boundFace(idbName)] as const;
  await nameFaces(idbName, faces);
  // The place founds beside them, and rests locked as a fresh worker finds it.
  await sealBrowserKeystore(idbName, { kind: "passphrase", passphrase: ROUTE });
  lockBrowserCustody(idbName);
  return { idbName, faces };
}

describe("a browser opens under the face its person last chose", () => {
  test("RM1 RED a chosen face rests past every tab and the keeper — CONTROL: with no choice the first face opens", async () => {
    const untouched = await threeFaces();
    expect(await freshTab(untouched.idbName), "CONTROL").toEqual([untouched.faces[0]]);

    const { idbName, faces } = await threeFaces();
    const house = standHouse(idbName);
    const a = house.sit({ face: faces[0] });
    await until("a tab stands under h0", a.admitted);
    await house.openPlace();
    await choose(a, 2);
    await house.goDark(a);
    expect(await freshTab(idbName)).toEqual([faces[2]]);
  });

  test("RM2 RED of two tabs' choices the later one names the face, whichever tab closes last", async () => {
    const { idbName, faces } = await threeFaces();
    const house = standHouse(idbName);
    const a = house.sit({ face: faces[0] }), b = house.sit({ face: faces[0] });
    await until("both tabs stand", () => a.admitted() && b.admitted());
    await house.openPlace();
    await choose(b, 2);
    await choose(a, 1);
    await house.goDark(a, b);
    expect(await freshTab(idbName)).toEqual([faces[1]]);
  });

  test("RM3 RED the face founded last opens, with no switch pressed since", async () => {
    const { idbName, faces } = await threeFaces();
    const standing = faces.slice(0, 2);
    await nameFaces(idbName, standing);
    const house = standHouse(idbName, faces);
    const a = house.sit({ face: faces[0] });
    await until("a tab stands under h0", a.admitted);
    await house.openPlace();
    const founder = house.sit({ face: faces[0], hello: { boot: { ...boot(idbName), foundFace: { beside: standing }, faceName: "heron" } } });
    await until("the founding tab hears its new face", () => founder.all("status").some((m) => m.status.wearNext === faces[2]) || founder.all("ended").length > 0);
    expect(founder.all("ended")).toEqual([]);
    await house.goDark(a, founder);
    expect(await freshTab(idbName)).toEqual([faces[2]]);
  });

  test("RM4 RED a tab that forgets its face lands on the last chosen one", async () => {
    const { idbName, faces } = await threeFaces();
    const house = standHouse(idbName);
    const other = house.sit({ face: faces[1] });
    await until("another tab stands under h1", other.admitted);
    const mine = house.sit({ face: faces[1] });
    await until("this tab stands", mine.admitted);
    await choose(mine, 2);
    mine.send({ t: "page:life", life: "pagehide" });
    // Its stored key now names h0, by a hand and never by a choice.
    const forced = house.sit({ face: faces[0] });
    await until("the forced tab stands", forced.admitted);
    forced.send({ t: "page:life", life: "pagehide" });
    const forgot = house.sit();
    await until("the tab that forgot opens", forgot.admitted);
    expect(forgot.all("status").flatMap((m) => (m.status.face !== undefined ? [m.status.face] : []))).toEqual([faces[2]]);
  });

  test("RM5 RED a tab that lets go of a face that will not open lands on one that does, though the person chose the dark one last", async () => {
    const { idbName, faces } = await threeFaces();
    const house = standHouse(idbName, undefined, faces[2]);
    const mine = house.sit({ face: faces[0] });
    await until("this tab stands", mine.admitted);
    await choose(mine, 2);
    const dark = house.sit({ face: faces[2] });
    await until("the dark face's tab hears its end", () => dark.all("ended").length > 0);
    expect(dark.all("ended").map((m) => m.refusal)).toEqual(["face-not-worn"]);
    const next = house.sit();
    await until("the tab that names no face stands", () => next.admitted() || next.all("ended").length > 0);
    expect(next.all("ended")).toEqual([]);
    expect(next.all("status").flatMap((m) => (m.status.face !== undefined ? [m.status.face] : []))).toEqual([faces[0]]);
  });
});
