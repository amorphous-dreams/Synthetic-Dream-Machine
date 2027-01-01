/**
 * vessel-host-faces — A PRODUCTION SESSION WEARS THE FACE ITS HELLO NAMES (browser-vessel-lift slice 3's production reach).
 *
 *   HF1 RED the host reads the session's face from `hello` (the tab's own selection, a PersonaGroup): the session's first ask
 *       names that face, and the ceremony's unlock of THAT face's tree admits it; a hint grants nothing, so a wrong route
 *       admits nothing. CONTROL: a hello that names no face over a browser with no face asks nothing of any face.
 *   HF2 RED the host wires the vessel's provider door: the face's first admitted session lights its provider, and its last
 *       session's close drops it, per face.
 *   HF3 RED a fleet join acts only as the session's own face: an offer naming a face the boot record names for another session
 *       refuses `face-not-worn` before any ask or write. CONTROL: an offer naming a new face asks its first bind, naming that
 *       face, and the key it seats drops when that session closes while a sibling session's own face stays held.
 *   HF4 RED a join outlives its page (lar:///ha.ka.ba/course/the-join-road): a later host over the same store names what waits to
 *       a faceless tab. Anyone there may abandon it, asked for nothing, and the face takes a fresh offer. The answer lands by
 *       the tab's own unlock of that face, and a boot on it that throws keeps it: a plain tab hears the same join, and the next tab
 *       that wears the face lights on the same admit, under the pet name the person chose with the offer. A boot that stops past the record's landing says nothing waits before it says it ended.
 *   HF5 B3 a session of a lit sibling face reaches the vessel's ports: its placement lands, and its surface act
 *       lands under its own face; once its face goes dark (the lit set no longer reads it), a placement refuses `face-dark`.
 *
 * The vessel the host lights stands in for the real one (`VesselHostEnv.openVessel`), so the cases read the host's wiring
 * alone; faces and secrets stay synthetic, over scratch stores.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift
 */
import { describe, expect, test } from "vitest";
import { bindFirstFaceSlot, faceCustodyHeld, fleetJoinRecords, idbDelete, idbPut, makeBrowserPersonaPetnameStore, openVesselIdb } from "@lararium/browser";
import { fleetJoinOffer, type FleetJoinRequest } from "@lararium/mesh/fleet-join";
import { answerTo } from "../../lararium-browser/tests/fleet-join.fixture.js";
import { chain, pair } from "../../lararium-mesh/tests/face-proof-fixture.js";
import { boundFace, fakeVessel, hostOver, stoodIn, until } from "./vessel-host.rig.js";

describe("the host reads each session's face from its hello", () => {
  test("HF1 RED the session's ask names the hello's face, and that face's own unlock admits — CONTROL: no face asks no face", async () => {
    const idbName = `host-faces-${crypto.randomUUID()}`;
    const face = await boundFace(idbName);
    const log: string[] = [];
    const t = hostOver(idbName, fakeVessel(log))({ face });
    await until("an ask", () => t.asks().length > 0);
    expect(t.asks()[0], "the session's first ask names the face its hello named").toMatchObject({ kind: "unlock", face });
    expect((t.asks()[0] as { words?: string }).words, "the page's own word names no face").toMatch(/^attempt 1 of /);
    // barrier: the face's provider lit, the far side of the admission
    await until("the face lit", () => log.includes(`lit ${face}`));
    expect(t.heard.some((m) => m.t === "ended"), "the face's own unlock admitted the session").toBe(false);
    // THE PAGE DRAWS HOME: a vessel that wears a face names that face's daemon wiki for the page, whatever wiki it mounted.
    const drawn = (tab: { heard: Array<{ t: string; status?: { vessel?: { activeWikiId: string } } }> }) => tab.heard.flatMap((m) => m.t === "status" && m.status?.vessel ? [m.status.vessel.activeWikiId] : []);
    await until("the faced vessel's status", () => stoodIn(t));
    expect(drawn(t as never), "a worn face opens the page on its daemon wiki").toEqual(["daemon"]);

    const idb2 = `host-faces-wrong-${crypto.randomUUID()}`, face2 = await boundFace(idb2);
    const wrong = hostOver(idb2, fakeVessel([]))({ face: face2, route: "not this face's route" });
    // barrier: the host names the session's end
    await until("the wrong route ends", () => wrong.heard.some((m) => m.t === "ended"));
    expect(wrong.asks().every((a) => a.face === face2), "a hint grants nothing: every ask still names the face").toBe(true);
    expect(wrong.heard.find((m) => m.t === "ended"), "a wrong route admits nothing").toMatchObject({ stage: "custody" });

    const none = hostOver(`host-faces-none-${crypto.randomUUID()}`, fakeVessel([]))();
    await until("the vessel status", () => stoodIn(none));
    expect(none.asks().filter((a) => a.face !== null), "CONTROL: a hello with no face over no face asks no face").toEqual([]);
    expect(drawn(none as never), "CONTROL: a faceless vessel opens the page on the wiki it mounted").toEqual(["w"]);
  });

  test("HF1b RED a window calls a locked face by its place and an open face by its pet name", async () => {
    const idbName = `host-named-${crypto.randomUUID()}`, face = await boundFace(idbName);
    await (await makeBrowserPersonaPetnameStore(idbName)).set(0, "gecko — of the wall");
    let ward: ((act: string, kind: "open", page?: string) => Promise<unknown>) | undefined;
    const light = fakeVessel([]);
    const t = hostOver(idbName, (o: { idbName: string; face?: string | null; askWardRoute: typeof ward }) => { ward = o.askWardRoute; return light(o); })({ face });
    await until("the face stands", () => stoodIn(t));
    expect(t.called, "the boot's window meets a locked face").toEqual(["face h0"]);
    await ward!("a small act", "open", t.all("greeting").at(-1)!.sessionId);
    expect(t.called.at(-1), "the same face, open: its own name, whatever marks it holds").toBe("gecko — of the wall");
    expect(JSON.stringify(t.heard), "the page's messages carry no pet name").not.toContain("gecko");
  });

  test("HF2 RED the face's first admitted session lights its provider, and its last drops it", async () => {
    const idbName = `host-providers-${crypto.randomUUID()}`;
    const face = await boundFace(idbName);
    const log: string[] = [];
    const sit = hostOver(idbName, fakeVessel(log));
    const a = sit({ face });
    await until("A lit", () => log.includes(`lit ${face}`));
    const b = sit({ face });
    await until("B admitted", () => stoodIn(b));
    expect(log.filter((l) => l.startsWith("lit")), "one provider per face: the second session lights none").toEqual([`lit ${face}`]);
    a.send({ t: "page:life", life: "pagehide" });
    // barrier: B still reads its vessel's status after A's close
    await until("A closed", () => log.length > 1 || a.heard.length > 0);
    expect(log.some((l) => l.startsWith("drop")), "a sibling session keeps the face lit").toBe(false);
    b.send({ t: "page:life", life: "pagehide" });
    await until("the face dropped", () => log.some((l) => l.startsWith(`drop ${face}`)));
    expect(log.indexOf(`drop ${face} pagehide`), "the face's last session drops its provider").toBeGreaterThan(log.indexOf(`lit ${face}`));
  });
});

describe("a session of any lit face reaches its ports (B3)", () => {
  test("HF5 a lit sibling's session places a port and switches its own surface, and a dark face's placement refuses face-dark", async () => {
    const idbName = `host-lit-set-${crypto.randomUUID()}`;
    const worn = await boundFace(idbName), sibling = await boundFace(idbName);
    const log: string[] = [];
    const lit = new Set<string>();
    const base = fakeVessel(log);
    const openVessel = async (o: { idbName: string; face?: string | null }) => ({
      ...(await base(o)),
      litFaces: () => [...(o.face ? [o.face] : []), ...lit],
      siblingSeals: () => [],
      faceProviders: { lit: async (f: string) => { log.push(`lit ${f}`); if (f !== o.face) lit.add(f); }, drop: async (f: string) => { lit.delete(f); } },
      ports: { place: (_surface: string, binding: string, _msg: unknown, face?: string | null) => { log.push(`placed ${binding} ${face}`); return { ok: true }; }, close: () => undefined, wake: async () => null },
    });
    const sit = hostOver(idbName, openVessel);
    const a = sit({ face: worn });
    await until("the worn face lit", () => log.includes(`lit ${worn}`));
    const b = sit({ face: sibling });
    await until("the sibling lit", () => log.includes(`lit ${sibling}`) && stoodIn(b));
    b.send({ t: "port:place", surface: "s", binding: "sibling-port", msg: { type: "port:open", portId: "p1" } });
    await until("the sibling's port placed", () => log.includes(`placed sibling-port ${sibling}`));
    a.send({ t: "port:place", surface: "s", binding: "worn-port", msg: { type: "port:open", portId: "p3" } });
    await until("the worn face places its port", () => log.includes(`placed worn-port ${worn}`));
    lit.delete(sibling);
    b.send({ t: "port:place", surface: "s", binding: "dark-port", msg: { type: "port:open", portId: "p2" } });
    await until("the dark face's refusal", () => b.heard.some((m) => m.t === "port:refused" && m.binding === "dark-port"));
    expect(b.heard.find((m) => m.t === "port:refused" && m.binding === "dark-port")).toMatchObject({ reason: "face-dark" });
    expect(log.some((line) => line.startsWith("placed dark-port "))).toBe(false);
  });
});

describe("a browser that wears no face stands its glass on the floor", () => {
  test("HF6 RED: a session with no face places a port on the vessel that wears none; HF5 holds the control, a dark face's refusal", async () => {
    const log: string[] = [];
    const base = fakeVessel(log);
    const openVessel = async (o: { idbName: string; face?: string | null }) => ({
      ...(await base(o)),
      ports: { place: (_surface: string, binding: string) => { log.push(`placed ${binding}`); return { ok: true }; }, close: () => undefined, wake: async () => null },
    });
    const t = hostOver(`host-floor-${crypto.randomUUID()}`, openVessel)();
    await until("the vessel status", () => stoodIn(t));
    t.send({ t: "port:place", surface: "s", binding: "glass", msg: { type: "port:open", portId: "p1" } });
    await until("the port's answer", () => log.includes("placed glass") || t.heard.some((m) => m.t === "port:refused" && m.binding === "glass"));
    expect(t.heard.find((m) => m.t === "port:refused"), "a floor's own session reaches its ports").toBeUndefined();
    expect(log).toContain("placed glass");
  });
});

describe("a fleet join acts as the session's own face", () => {
  test("HF3 RED an offer naming another session's face refuses face-not-worn — CONTROL: a new face asks its first bind, and its key drops with the session alone", async () => {
    const idbName = `host-join-${crypto.randomUUID()}`;
    const a = await boundFace(idbName);
    // B stands bound, named by the boot record and unlocked on this thread, as another session of B would hold it.
    const b = `pg-host-b-${crypto.randomUUID()}`;
    await bindFirstFaceSlot(idbName, b, { kind: "passphrase", passphrase: "B's own fire" });
    const db = await openVesselIdb(idbName);
    try { await idbPut(db, "bootstrap", "social-bootstrap", { faces: { [a]: { personaGroupId: a }, [b]: { personaGroupId: b } } }); } finally { db.close(); }
    const sit = hostOver(idbName, fakeVessel([]));
    const t = sit({ face: a }), sibling = sit({ face: a });
    await until("both admitted", () => stoodIn(t) && stoodIn(sibling));
    const offerNaming = (group: string) => t.call({ t: "join:offer", text: JSON.stringify({ personaGroup: group, not: "a whole offer" }) });
    const asksBefore = t.asks().length;
    expect(await offerNaming(b), "A's session joins no face it does not wear").toMatchObject({ ok: false, error: { refusal: "face-not-worn" } });
    expect(t.asks().length, "and asks nothing for it").toBe(asksBefore);

    const n = `pg-host-new-${crypto.randomUUID()}`;
    await offerNaming(n);
    expect(t.asks().slice(asksBefore), "CONTROL: a new face asks its first bind, naming that face").toMatchObject([{ kind: "bind-first", face: n }]);
    expect(faceCustodyHeld(idbName, n), "the join bound the new face's tree in this session").toBe(true);
    t.send({ t: "page:life", life: "pagehide" });
    await until("the join's key drops with its session", () => !faceCustodyHeld(idbName, n));
    expect(faceCustodyHeld(idbName, a), "CONTROL: the sibling's own face stays held").toBe(true);
  });

  test("HF4 RED the answer lands in a later page, a boot that throws keeps it, and the next act to finish needs no second paste", async () => {
    const idbName = `host-join-outlives-${crypto.randomUUID()}`, group = `0x${"b7".repeat(32)}`;
    const root = await pair("host join root"), joined = await chain("host join face", "nexus-host.synthetic");
    const offer = fleetJoinOffer({ personaGroup: group, rootKey: root.key, nonce: "5e".repeat(32), scopes: [joined.scope as never] });
    const lit: Array<{ face: string | null; admit: string | null; name?: string }> = [];
    const standing = (o: { idbName: string; face?: string | null; admit?: { personaGroupId: string }; faceName?: string }) => { lit.push({ face: o.face ?? null, admit: o.admit?.personaGroupId ?? null, ...(o.faceName ? { name: o.faceName } : {}) }); return fakeVessel([])(o); };
    /** One page's life over the store: its own host, whose owner lock frees as the page leaves (a closed worker frees it so). */
    const page = async (wears?: string, openVessel: unknown = standing) => {
      let gone = (): void => undefined;
      const left = new Promise<void>((r) => { gone = r; });
      const held: Array<Promise<unknown>> = [];
      const locks = { request: (name: string, o: LockOptions, cb: (lock: Lock | null) => unknown) => {
        const asked = navigator.locks.request(name, o, (lock) => lock === null ? cb(lock) : Promise.race([cb(lock), left]));
        held.push(asked);
        return asked;
      } };
      const t = hostOver(idbName, openVessel, { locks })(wears ? { face: wears } : {});
      const waits = () => t.heard.flatMap((m) => m.t === "status" && m.status.joins ? [m.status.joins] : []).at(-1);
      await until("the vessel stands or ends", () => stoodIn(t) || t.heard.some((m) => m.t === "ended"));
      await until(`the page hears what waits: ${JSON.stringify(t.heard).slice(-600)}`, () => waits() !== undefined);
      return { ...t, waits, leave: async () => { t.send({ t: "page:life", life: "pagehide" }); await until("the face's key drops", () => !faceCustodyHeld(idbName, group)); gone(); await Promise.allSettled(held); } };
    };

    const first = await page();
    const requestOn = async (t: typeof first): Promise<FleetJoinRequest> => {
      const asked = await t.call({ t: "join:offer", text: JSON.stringify(offer), name: "kiwi" });
      expect(asked, JSON.stringify(asked)).toMatchObject({ ok: true });
      return JSON.parse((asked as unknown as { value: { text: string } }).value.text) as FleetJoinRequest;
    };
    await requestOn(first);
    await first.leave();

    const forgot = await page();
    const opening = forgot.asks().length;
    expect(forgot.waits(), "a later page reads the join before it opens the face").toEqual([{ face: group, waitsOn: "answer" }]);
    expect(await forgot.call({ t: "join:abandon", face: group })).toMatchObject({ ok: true });
    expect(forgot.waits()).toEqual([]);
    expect(await forgot.call({ t: "join:answer", text: JSON.stringify({ personaGroup: group }) }), "nothing waits for that answer").toMatchObject({ ok: false, error: { refusal: "join-absent" } });
    expect(forgot.asks().length, "leaving asks nothing").toBe(opening);
    const request = await requestOn(forgot);
    await forgot.leave();

    const second = await page();
    const asks = second.asks().length;
    const landed = await second.call({ t: "join:answer", text: JSON.stringify(await answerTo({ group, root, face: joined }, request)) });
    expect(landed, JSON.stringify(landed)).toMatchObject({ ok: true, value: { kind: "landed", face: group } });
    expect(second.heard.flatMap((m) => m.t === "status" && m.status.wearNext ? [m.status.wearNext] : []), "the landed answer turns the asking tab to the joined face").toEqual([group]);
    expect(second.asks().slice(asks), "the tab's own unlock of the joined face").toMatchObject([{ kind: "unlock", face: group }]);
    await second.leave();

    const torn = await page(group, async () => { throw new Error("the boot broke"); });
    expect(torn.heard.find((m) => m.t === "ended")).toMatchObject({ stage: "open" });
    await torn.leave();

    lit.length = 0;
    /** The boot stops past its record's landing, which ends the join in the same write (`veil-floor-boot` VF3 holds the write itself). */
    const stopsPastTheRecord = async (o: Parameters<typeof standing>[0]) => {
      await standing(o);
      const db = await openVesselIdb(idbName);
      try { for (const [store, key] of await fleetJoinRecords(idbName, group)) await idbDelete(db, store, key); } finally { db.close(); }
      throw new Error("the boot broke later");
    };
    const floor = await page();
    expect(floor.waits(), "a plain tab finds the same join").toEqual([{ face: group, waitsOn: "boot" }]);
    await floor.leave();
    const last = await page(group, stopsPastTheRecord);
    expect(last.waits(), "the page hears the join ended before it hears the boot did").toEqual([]);
    expect(lit, "the plain tab lit the floor, and the last lit the face on the kept answer, under the name the person gave").toEqual([{ face: null, admit: null }, { face: group, admit: group, name: "kiwi" }]);
    await last.leave();
  });
});
