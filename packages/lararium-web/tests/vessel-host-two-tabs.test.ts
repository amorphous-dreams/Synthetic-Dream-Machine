/**
 * vessel-host-two-tabs — TWO TABS OVER ONE VESSEL KEEP THEIR FACES (lar:///ha.ka.ba/kina/a-new-face-writes-in-the-old-ones-wiki).
 *
 *   TT1 RED a tab that names no face, arriving at a lit vessel, wears the face that vessel stands lit for, and hears that face
 *       as its own selection; so does one arriving while the light runs. CONTROL: a tab that names a face keeps it.
 *   TT2 RED a founding asked over a standing house answers the ASKING tab: it hears the face its founding made, the other tab
 *       hears none, and the asking tab's next hello wears that face on a vessel that restands wearing it.
 *   TT3 RED a founding's ask rides its own tab's light alone: another tab admitting first founds nothing and hears no turn.
 *   TT4 RED a founding that founds nothing over a standing house answers the asking tab by a refusal code, and the vessel
 *       stands for the other tab as before.
 *
 * The vessel the host lights stands in for the real one: on a founding ask it writes the new face into the scratch store's
 * boot record, as a founding does.
 */
import { describe, expect, test } from "vitest";
import { idbPut, openVesselIdb } from "@lararium/browser";
import { answerAt, boot, boundFace, fakeVessel, hostOver, ROUTE, stoodIn, until } from "./vessel-host.rig.js";

const nameFaces = async (idbName: string, faces: readonly string[]): Promise<void> => {
  const db = await openVesselIdb(idbName);
  try { await idbPut(db, "bootstrap", "social-bootstrap", { faces: Object.fromEntries(faces.map((f) => [f, { personaGroupId: f }])) }); }
  finally { db.close(); }
};

type Tab = ReturnType<ReturnType<typeof hostOver>>;
const turns = (t: Tab): string[] => t.all("status").flatMap((m) => (m.status.wearNext !== undefined ? [m.status.wearNext] : []));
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

/** A store with one standing face, a second bound but unnamed, and a vessel that names it on a founding ask. */
async function founding(label: string, refuse?: string) {
  const idbName = `host-tabs-${label}-${crypto.randomUUID()}`;
  const standing = await boundFace(idbName), made = await boundFace(idbName);
  await nameFaces(idbName, [standing]);
  const log: string[] = [];
  const base = fakeVessel(log);
  const openVessel = async (o: { idbName: string; face?: string | null; foundFace?: unknown }) => {
    log.push(`open ${o.face ?? "none"}${o.foundFace ? " founding" : ""}`);
    if (o.foundFace) {
      if (refuse) throw Object.assign(new Error("the founding refuses"), { refusal: refuse });
      await nameFaces(o.idbName, [standing, made]);
    }
    return { ...(await base(o)), activeSurface: () => "s", setActiveSurface: (surface: string) => { log.push(`surface ${surface}`); } };
  };
  const ask = { boot: { ...boot(idbName), foundFace: { beside: [standing] }, faceName: "newt" } };
  return { idbName, standing, made, log, openVessel, ask };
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

describe("a founding asked over a standing house answers the asking tab", () => {
  test("TT2 the asking tab hears the face its founding made, and its next hello wears it", async () => {
    const s = await founding("lands");
    const sit = hostOver(s.idbName, s.openVessel);
    const a = sit({ face: s.standing });
    await until("the first tab stands", () => stoodIn(a));
    const b = sit({ face: s.standing, hello: s.ask });
    await until("the asking tab hears an answer", () => turns(b).length > 0 || ended(b).length > 0 || stoodIn(b));
    expect(turns(b), "the asking tab hears the face its founding made").toEqual([s.made]);
    expect(turns(a), "the other tab hears no turn").toEqual([]);

    // The page turns: its session leaves and a hello names the made face.
    b.send({ t: "page:life", life: "pagehide" });
    const next = sit({ face: s.made });
    await until("the made face stands", () => stoodIn(next) || ended(next).length > 0);
    next.send({ t: "set-surface", surface: "from-made" });
    await until("the made face's surface act lands", () => s.log.includes("surface from-made"));
    expect(s.log.filter((l) => l.startsWith("open")), "the vessel stood again wearing the made face").toEqual([`open ${s.standing}`, `open ${s.standing} founding`, `open ${s.made}`]);
  });

  test("TT3 another tab admitting first founds nothing, and the asking tab still hears the turn", async () => {
    const s = await founding("ordering");
    const sit = hostOver(s.idbName, s.openVessel);
    const asker = sit({ face: s.standing, route: null, hello: s.ask });
    await until("the asking tab's ask stands", () => asker.asks().length > 0);
    const other = sit({ face: s.standing });
    await until("the other tab stands", () => stoodIn(other));
    expect(s.log.filter((l) => l.startsWith("open")), "the other tab's light carries no founding").toEqual([`open ${s.standing}`]);
    const channel = new MessageChannel();
    answerAt(channel.port2, ROUTE);
    asker.send({ t: "ceremony:port", askId: asker.asks()[0]!.askId, port: channel.port1 });
    await until("the asking tab hears an answer", () => turns(asker).length > 0 || ended(asker).length > 0 || stoodIn(asker));
    expect(turns(asker), "the asking tab hears the face its founding made").toEqual([s.made]);
    expect(turns(other), "the other tab hears no turn").toEqual([]);
  });

  test("TT4 a founding that founds nothing answers the asking tab by code, and the other tab's vessel stands", async () => {
    const s = await founding("refused", "face-name-unfit");
    const sit = hostOver(s.idbName, s.openVessel);
    const a = sit({ face: s.standing });
    await until("the first tab stands", () => stoodIn(a));
    const b = sit({ face: s.standing, hello: s.ask });
    await until("the asking tab hears an answer", () => turns(b).length > 0 || ended(b).length > 0 || stoodIn(b));
    expect(ended(b).map((m) => m.refusal), "the asking tab hears the founding's own code").toEqual(["face-name-unfit"]);
    a.send({ t: "set-surface", surface: "still-standing" });
    await until("the first tab's surface act lands", () => s.log.includes("surface still-standing"));

    // A roster that moved since the person asked founds nothing, and takes nothing down.
    const stale = sit({ face: s.standing, hello: { boot: { ...boot(s.idbName), foundFace: { beside: ["pg-gone"] }, faceName: "vole" } } });
    const opens = s.log.filter((l) => l.startsWith("open")).length;
    await until("the stale ask hears an answer", () => turns(stale).length > 0 || ended(stale).length > 0 || stoodIn(stale));
    expect(ended(stale).map((m) => m.refusal)).toEqual(["face-not-founded"]);
    expect(s.log.filter((l) => l.startsWith("open")).length, "no vessel stood again for it").toBe(opens);
  });
});
