/**
 * vessel-face-sessions — A SESSION WEARS ONE FACE (browser-vessel-lift slice 3 part ii; k15-wave-b-lane; k19-hive-lane).
 *
 *   VF1 RED the stranger's port: a session the house never minted, and one it never admitted, read no sealed body and refuse
 *       by name. CONTROL (same face): another admitted session of the face reads, and an admitted same-face port receives
 *       its body.
 *   VF2 RED one Keyhive provider per unlocked face: face A lights at its first admitted session and drops at its last,
 *       through the provider door (`daemon:face-lit` / `daemon:face-drop`), while face B stays lit and keeps reading; A's
 *       last close overwrites A's key alone; the vessel stays up until the last session of every face closes.
 *   VF3 RED sibling sealing: the asker's session seals; with the asker gone, another admitted unlocked session of the SAME
 *       face seals; a session of another face never does, and the work names `seal-awaits-session`.
 *   VF4 RED a session acts only as the face it wears, booked by request id: a booking for another face refuses
 *       `face-not-worn`; a booking spends once.
 *   VF5 RED `face` rides every ask, and a clear names one face: a faceless clear refuses `clear-face-absent`, a clear of
 *       another face refuses `face-not-worn`, and `h<N>` never names a face.
 *   VF6 RED `no-custody-slot`: a face with no slot tree admits nothing until a secret's mint binds one (asked as
 *       `bind-first`, naming the face).
 *   VF7 RED the face switch's fence (line `B8`): the switch freezes the session's calls, admits the target face by the
 *       session's OWN unlock, fences the old generation (its bookings retire, its acts end), advances the generation and
 *       moves the face; a refused preflight leaves the old face and generation live.
 *   VF8 RED an admission a lock overtakes while it asks refuses `lock-ended` by name: the lock overwrote what it would seat.
 *       CONTROL: the same face's admission after the lock settles admits and lights anew.
 *   VF9 RED an admission begun while a lock brings the vessel down waits that lock out (`onAdmissionWaits` names the wait)
 *       and lights only once the lock ends, so the lock's end retires nothing of its light. CONTROL: it then admits.
 *   VF10 RED a session whose face carries a one-shot ask (`relightsFor`: a landed join's admit, reaching a vessel another tab
 *       lit) stands the lit vessel again wearing its face, the earlier vessel down once and its session still admitted, its
 *       face's provider lit again. CONTROL: once the ask landed, a later session of that face admits over the vessel as it stands.
 *   VF11 RED a session with no face opens the tree a join bound in an earlier page by its own unlock of that face; a wrong route,
 *       with another session holding the face open, leaves it no right to act.
 *
 * Faces and secrets stay synthetic, over scratch stores. Each face's tree derives with scrypt, so the cases run slow.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift
 */
import { afterEach, describe, expect, test } from "vitest";
import { bindFirstFaceSlot, faceCustodyHeld, lockFaceCustody, writeFaceRecord } from "../src/browser-face-custody.js";
import { standVesselHouse, type HouseAsk, type LitVessel, type VesselHouse } from "../src/vessel-sessions.js";

const PASS_A = { kind: "passphrase", passphrase: "face A keeps its own fire" } as const;
const PASS_B = { kind: "passphrase", passphrase: "face B keeps another fire" } as const;
const face = (tag: string): string => `pg-${tag}-${crypto.randomUUID()}`;
const text = (b: Uint8Array | null): string | null => b === null ? null : new TextDecoder().decode(b);

const houses: VesselHouse[] = [];
afterEach(async () => { for (const h of houses.splice(0)) await h.release().catch(() => undefined); });

function fakeVessel() {
  const v = { lit: 0, closed: 0 };
  return { v, light: (): Promise<LitVessel> => { v.lit++; return Promise.resolve({ close: async () => { v.closed++; } }); } };
}
function providers() {
  const log: string[] = [];
  return { log, doors: { lit: async (f: string) => { log.push(`lit ${f}`); }, drop: async (f: string, why: string) => { log.push(`drop ${f} ${why}`); } } };
}
/** A tab's ceremony: it answers each ask with its route and keeps every ask it heard, face and all. */
function tab(route: typeof PASS_A | typeof PASS_B | null) {
  const asked: HouseAsk[] = [];
  return { asked, ask: (q: HouseAsk) => { asked.push(q); return Promise.resolve(route); } };
}
/** A store with faces A and B founded, each under its own tree and a record of its own, both locked as a fresh worker stands. */
async function twoFaces(tag: string): Promise<{ idbName: string; a: string; b: string }> {
  const idbName = `face-sessions-${tag}-${crypto.randomUUID()}`;
  const a = face("a"), b = face("b");
  await bindFirstFaceSlot(idbName, a, PASS_A);
  await bindFirstFaceSlot(idbName, b, PASS_B);
  await writeFaceRecord(idbName, a, "recipe/1", new TextEncoder().encode("A's recipe"));
  await writeFaceRecord(idbName, b, "ledger/1", new TextEncoder().encode("B's ledger"));
  lockFaceCustody(idbName, a); lockFaceCustody(idbName, b);
  return { idbName, a, b };
}
async function stand(idbName: string, extra: Partial<Parameters<typeof standVesselHouse>[0]> = {}): Promise<VesselHouse> {
  const house = await standVesselHouse({ idbName, light: fakeVessel().light, ...extra });
  houses.push(house);
  return house;
}

describe("the stranger's port and the same face", () => {
  test("VF1 RED a session never minted and one never admitted read no body — CONTROL: same-face sessions read their bodies", async () => {
    const { idbName, a } = await twoFaces("stranger");
    const house = await stand(idbName);
    await expect(house.body("a-port-from-another-page", "recipe/1")).rejects.toMatchObject({ refusal: "unknown-session" });
    const a1 = house.open({ tabId: "a1", face: a }), a2 = house.open({ tabId: "a2", face: a });
    await expect(house.body(a2.sessionId, "recipe/1"), "an unadmitted port of the same face reads nothing").rejects.toMatchObject({ refusal: "session-unadmitted" });
    await house.admit(a1.sessionId, { ask: tab(PASS_A).ask });
    expect(text(await house.body(a1.sessionId, "recipe/1")), "CONTROL: the admitted port receives its body").toBe("A's recipe");
    await expect(house.body(a2.sessionId, "recipe/1"), "A1's unlock admits no sibling").rejects.toMatchObject({ refusal: "session-unadmitted" });
    const t2 = tab(PASS_A);
    await house.admit(a2.sessionId, { ask: t2.ask });
    expect(t2.asked.map((q) => q.kind), "the sibling proves its own unlock").toEqual(["unlock"]);
    expect(text(await house.body(a2.sessionId, "recipe/1")), "CONTROL: another admitted session of the same face reads").toBe("A's recipe");
  });
});

describe("a reloaded tab", () => {
  test("RED: wears its open face again and asks nothing — CONTROLS: a new tab asks, another face asks, and a key put out asks", async () => {
    const { idbName, a, b } = await twoFaces("reload");
    const house = await stand(idbName);
    const ids: string[] = [];
    const open = (tabId: string, face: string) => { const s = house.open({ tabId, face }); ids.push(s.sessionId); return s; };
    const first = open("t1", a), sibling = open("t2", a);
    await house.admit(first.sessionId, { ask: tab(PASS_A).ask });
    await house.admit(sibling.sessionId, { ask: tab(PASS_A).ask });
    await house.close(ids.shift()!, "pagehide");
    const back = tab(null), again = open("t1", a);
    await house.admit(again.sessionId, { ask: back.ask });
    expect(back.asked, "the sibling kept the key, so the reloaded tab asks nobody").toEqual([]);
    expect(again.admittedBy).toBe("held");
    expect(text(await house.body(again.sessionId, "recipe/1"))).toBe("A's recipe");

    const fresh = tab(PASS_A), other = tab(PASS_B);
    await house.admit(open("t3", a).sessionId, { ask: fresh.ask });
    expect(fresh.asked.map((q) => q.kind), "a new tab proves its own unlock").toEqual(["unlock"]);
    await house.admit(open("t4", b).sessionId, { ask: tab(PASS_B).ask });
    await house.admit(open("t1", b).sessionId, { ask: other.ask });
    expect(other.asked.map((q) => q.face), "a face this tab never opened asks, open elsewhere or not").toEqual([b]);

    for (const id of ids) await house.close(id, "pagehide");
    expect(faceCustodyHeld(idbName, a), "the last tab took the key along").toBe(false);
    const after = tab(PASS_A);
    await house.admit(open("t1", a).sessionId, { ask: after.ask });
    expect(after.asked.map((q) => q.kind), "a key put out asks").toContain("unlock");
  });
});

describe("one provider per unlocked face", () => {
  test("VF2 RED face A lights and drops apart from face B; A's last close overwrites A's key alone", async () => {
    const { idbName, a, b } = await twoFaces("providers");
    const { v, light } = fakeVessel();
    const p = providers();
    const house = await stand(idbName, { light, providers: p.doors });
    const a1 = house.open({ tabId: "a1", face: a }), a2 = house.open({ tabId: "a2", face: a }), b1 = house.open({ tabId: "b1", face: b });
    await house.admit(a1.sessionId, { ask: tab(PASS_A).ask });
    await house.admit(b1.sessionId, { ask: tab(PASS_B).ask });
    await house.admit(a2.sessionId, { ask: tab(PASS_A).ask });
    expect(p.log, "one provider per face, lit at its first admitted session").toEqual([`lit ${a}`, `lit ${b}`]);
    expect(v.lit, "one vessel for every face").toBe(1);
    expect(house.faceCensus()).toEqual({ lit: 2, faceKeys: 2 });

    await house.close(a1.sessionId, "pagehide");
    expect(p.log.length, "A's sibling still stands: no drop").toBe(2);
    expect(faceCustodyHeld(idbName, a)).toBe(true);
    await house.close(a2.sessionId, "pagehide");
    expect(p.log).toEqual([`lit ${a}`, `lit ${b}`, `drop ${a} pagehide`]);
    expect(faceCustodyHeld(idbName, a), "A's last session overwrote A's key").toBe(false);
    expect(faceCustodyHeld(idbName, b), "B's key stands").toBe(true);
    expect(house.floor(), "the vessel stays up for B").toBe("lit");
    expect(v.closed).toBe(0);
    expect(text(await house.body(b1.sessionId, "ledger/1")), "CONTROL: B reads on").toBe("B's ledger");

    await house.close(b1.sessionId, "pagehide");
    expect(p.log.at(-1)).toBe(`drop ${b} pagehide`);
    expect(house.floor()).toBe("floor");
    expect(v.closed).toBe(1);
    expect(house.faceCensus()).toEqual({ lit: 0, faceKeys: 0 });
  });
});

describe("the asker's session seals", () => {
  test("VF3 RED with the asker gone a same-face session seals; another face never does (seal-awaits-session)", async () => {
    const { idbName, a, b } = await twoFaces("seal");
    const house = await stand(idbName);
    const a1 = house.open({ tabId: "a1", face: a }), a2 = house.open({ tabId: "a2", face: a }), b1 = house.open({ tabId: "b1", face: b });
    for (const [s, route] of [[a1, PASS_A], [a2, PASS_A], [b1, PASS_B]] as const) await house.admit(s.sessionId, { ask: tab(route).ask });

    expect(await house.seal(a1.sessionId, a, async (sealer) => sealer.sessionId), "the asker's own session seals").toBe(a1.sessionId);
    await expect(house.seal(b1.sessionId, a, async () => "sealed"), "a session of another face never seals for A").rejects.toMatchObject({ refusal: "face-not-worn" });
    await house.close(a1.sessionId, "pagehide");
    expect(await house.seal(a1.sessionId, a, async (sealer) => sealer.sessionId), "the sibling of the same face seals").toBe(a2.sessionId);
    await house.close(a2.sessionId, "pagehide");
    let ran = false;
    await expect(house.seal(a1.sessionId, a, async () => { ran = true; }), "B stands, and B never seals A's record").rejects.toMatchObject({ refusal: "seal-awaits-session" });
    expect(ran).toBe(false);
  });

  test("VF4 RED a session acts only as the face it wears, booked by request id; a booking spends once", async () => {
    const { idbName, a, b } = await twoFaces("booking");
    const house = await stand(idbName);
    const a1 = house.open({ tabId: "a1", face: a });
    await house.admit(a1.sessionId, { ask: tab(PASS_A).ask });
    expect(() => house.book(a1.sessionId, "req-1", b)).toThrow(/face-not-worn/);
    house.book(a1.sessionId, "req-2", a);
    expect(() => house.book(a1.sessionId, "req-2", a), "one id books once").toThrow(/request-booked/);
    expect(house.spend("req-2")).toEqual({ sessionId: a1.sessionId, face: a, generation: 0 });
    expect(() => house.spend("req-2"), "the booking spent").toThrow(/request-unbooked/);
    expect(() => house.spend("req-never")).toThrow(/request-unbooked/);
  });
});

describe("the face on every ask, and the clear that names one", () => {
  test("VF5 RED every ask names the session's face; a clear names one face; h<N> names none", async () => {
    const { idbName, a, b } = await twoFaces("asks");
    const house = await stand(idbName);
    expect(() => house.open({ tabId: "t", face: "h0" })).toThrow(/face-names-a-handle/);
    const a1 = house.open({ tabId: "a1", face: a });
    const t = tab(PASS_A);
    await house.admit(a1.sessionId, { ask: t.ask });
    expect(t.asked.length).toBeGreaterThan(0);
    for (const q of t.asked) expect(q.face, "the ask names the face it speaks for").toBe(a);

    await expect(house.clear(a1.sessionId, { face: null, ask: t.ask, confirm: () => true })).rejects.toMatchObject({ refusal: "clear-face-absent" });
    await expect(house.clear(a1.sessionId, { face: undefined as unknown as string, ask: t.ask, confirm: () => true })).rejects.toMatchObject({ refusal: "clear-face-absent" });
    await expect(house.clear(a1.sessionId, { face: b, ask: t.ask, confirm: () => true })).rejects.toMatchObject({ refusal: "face-not-worn" });
    expect(await house.clear(a1.sessionId, { face: a, ask: t.ask, confirm: () => false })).toMatchObject({ reading: "asked" });
    expect(t.asked.at(-1)).toMatchObject({ kind: "clear", face: a });
  });

  test("VF6 RED a face with no slot tree admits nothing (no-custody-slot) until a secret's mint binds one, asked naming the face", async () => {
    const idbName = `face-sessions-noslot-${crypto.randomUUID()}`;
    const c = face("c");
    const house = await stand(idbName);
    const c1 = house.open({ tabId: "c1", face: c });
    await expect(house.admit(c1.sessionId, { ask: tab(PASS_A).ask })).rejects.toMatchObject({ refusal: "no-custody-slot" });
    expect(c1.admission).toBe("unadmitted");
    const t = tab(PASS_A);
    await house.admit(c1.sessionId, { ask: t.ask, secretMintDue: true });
    expect(t.asked).toEqual([{ kind: "bind-first", why: "face-secret-mint-due", face: c }]);
    expect(c1.admittedBy).toBe("bind-first");
    expect(faceCustodyHeld(idbName, c)).toBe(true);
  });
});

describe("the face switch (record B8)", () => {
  test("VF7 RED the switch admits the target by the session's own unlock, fences the old generation and advances — a refused preflight leaves A live", async () => {
    const { idbName, a, b } = await twoFaces("switch");
    const p = providers();
    const house = await stand(idbName, { providers: p.doors });
    const s = house.open({ tabId: "s", face: a });
    await house.admit(s.sessionId, { ask: tab(PASS_A).ask });
    house.book(s.sessionId, "req-old", a);

    // A refused preflight (the person declines B's unlock) leaves A's generation live.
    await expect(house.switchFace(s.sessionId, b, { ask: tab(null).ask })).rejects.toMatchObject({ refusal: "admission-declined" });
    expect({ face: s.face, generation: s.generation, admission: s.admission }).toEqual({ face: a, generation: 0, admission: "admitted" });
    expect(text(await house.body(s.sessionId, "recipe/1"))).toBe("A's recipe");

    const steps: string[] = [];
    const inFlight = house.act(s.sessionId, () => new Promise<never>(() => { /* never answers */ })).then(() => null, (e: unknown) => e);
    const t = tab(PASS_B);
    await house.switchFace(s.sessionId, b, { ask: t.ask, intent: async (i) => { steps.push(`intent ${i.from}->${i.to}`); }, outcome: async (o) => { steps.push(`outcome ${o.generation}`); } });
    expect(t.asked.map((q) => [q.kind, q.face]), "the target face admits by the session's own unlock").toEqual([["unlock", b]]);
    expect(steps).toEqual([`intent ${a}->${b}`, "outcome 1"]);
    expect(await inFlight, "the old generation's act ends").toMatchObject({ refusal: "lock-ended" });
    expect(() => house.spend("req-old"), "the old generation's booking retires").toThrow(/request-unbooked/);
    expect({ face: s.face, generation: s.generation, admission: s.admission }).toEqual({ face: b, generation: 1, admission: "admitted" });
    expect(p.log, "A's last session left A: its provider drops; B lights").toEqual([`lit ${a}`, `drop ${a} face-switch`, `lit ${b}`]);
    expect(faceCustodyHeld(idbName, a)).toBe(false);
    expect(text(await house.body(s.sessionId, "ledger/1"))).toBe("B's ledger");
    await expect(house.body(s.sessionId, "recipe/1"), "the session reads as B alone now").rejects.toMatchObject({ refusal: "body-absent" });
  });
});

describe("an admission and the lock in flight", () => {
  test("VF8 RED an admission the lock overtakes while it asks refuses `lock-ended` — CONTROL: one after the lock settles admits", async () => {
    const { idbName, a, b } = await twoFaces("overtaken");
    const { v, light } = fakeVessel();
    const house = await stand(idbName, { light });
    const a1 = house.open({ tabId: "a1", face: a }), b1 = house.open({ tabId: "b1", face: b });
    await house.admit(a1.sessionId, { ask: tab(PASS_A).ask });
    // B's ceremony holds its answer until the case lets it go; the house hears B ask first.
    let asked = (): void => undefined;
    const askHeard = new Promise<void>((r) => { asked = r; });
    let answer = (_: typeof PASS_B): void => undefined;
    const admitting = house.admit(b1.sessionId, { ask: () => { asked(); return new Promise((r) => { answer = r; }); } });
    const refused = admitting.then(() => null, (e: unknown) => e);
    await askHeard;
    await house.close(a1.sessionId, "pagehide");
    expect(house.floor(), "A's last close ran the lock").toBe("floor");
    answer(PASS_B);
    expect(await refused, "the lock overtook B's admission").toMatchObject({ refusal: "lock-ended" });
    expect(faceCustodyHeld(idbName, b), "the overtaken admission holds no key").toBe(false);

    const b2 = house.open({ tabId: "b2", face: b });
    await house.admit(b2.sessionId, { ask: tab(PASS_B).ask });
    expect(house.floor(), "CONTROL: an admission after the lock settles lights anew").toBe("lit");
    expect(v.lit).toBe(2);
    expect(faceCustodyHeld(idbName, b)).toBe(true);
  });

  test("VF9 RED an admission begun during a lock waits it out and lights after it — CONTROL: it then admits", async () => {
    const { idbName, a, b } = await twoFaces("waits");
    let lit = 0;
    let letGo = (): void => undefined;
    let closing = (): void => undefined;
    const closeHeard = new Promise<void>((r) => { closing = r; });
    let lightHeard = (): void => undefined;
    const secondLight = new Promise<"lit">((r) => { lightHeard = () => r("lit"); });
    const light = (): Promise<LitVessel> => {
      if (++lit === 2) lightHeard();
      // The first vessel's close stands open until the case lets it go; a later vessel closes at once.
      const first = lit === 1;
      return Promise.resolve({ close: () => { if (!first) return Promise.resolve(); closing(); return new Promise<void>((r) => { letGo = r; }); } });
    };
    let waitHeard = (): void => undefined;
    const waits = new Promise<"waits">((r) => { waitHeard = () => r("waits"); });
    const house = await stand(idbName, { light, onAdmissionWaits: () => waitHeard() });
    const a1 = house.open({ tabId: "a1", face: a }), b1 = house.open({ tabId: "b1", face: b });
    await house.admit(a1.sessionId, { ask: tab(PASS_A).ask });
    const closed = house.close(a1.sessionId, "pagehide");
    await closeHeard;
    const admitting = house.admit(b1.sessionId, { ask: tab(PASS_B).ask });
    // The order rides the house's own events: B's wait on the lock, or (the old race) B's light while the lock still stands.
    expect(await Promise.race([waits, secondLight]), "B's admission waits on the lock in flight, lighting nothing under it").toBe("waits");
    expect(lit).toBe(1);
    letGo();
    await closed;
    await admitting;
    expect(lit, "CONTROL: B lights once the lock ends").toBe(2);
    expect(house.floor()).toBe("lit");
    expect(faceCustodyHeld(idbName, b)).toBe(true);
  });
});

test("VF11 RED a faceless session acts as a joinee whose tree an earlier page bound only by its own unlock", async () => {
  const { idbName, b } = await twoFaces("joinee");
  const house = await stand(idbName, { recordNames: async () => false });
  const holder = house.open({ tabId: "B" }), s = house.open({ tabId: "floor" });
  for (const { sessionId } of [holder, s]) await house.admit(sessionId, { ask: tab(null).ask });
  await house.openJoinee(holder.sessionId, b, tab(PASS_B).ask);
  await expect(house.openJoinee(s.sessionId, b, tab(PASS_A).ask)).rejects.toMatchObject({ refusal: "no-slot-opens" });
  await expect(house.faceAct(s.sessionId, b, async () => "acted")).rejects.toMatchObject({ refusal: "face-not-worn" });
  expect(await house.openJoinee(s.sessionId, b, tab(PASS_B).ask)).toBe(true);
  expect(await house.faceAct(s.sessionId, b, async () => "acted")).toBe("acted");
});

describe("a one-shot ask over a vessel another tab lit", () => {
  test("VF10 RED the session whose face carries the ask stands the vessel again wearing it — CONTROL: a later session of that face lights nothing", async () => {
    const { idbName, a, b } = await twoFaces("relight");
    const worn: Array<string | null> = [];
    let closed = 0;
    const light = (first: { readonly face?: string | null }): Promise<LitVessel> => { worn.push(first.face ?? null); return Promise.resolve({ face: first.face ?? null, close: async () => { closed++; } }); };
    let asked = true;
    const p = providers(), again: string[] = [];
    const house = await stand(idbName, { light: light as never, providers: p.doors, relightsFor: (f) => asked && f === b,
      onStoodAgain: (session) => { again.push(session.sessionId); expect(p.log, "its own face lights before it hears").toContain(`lit ${session.face}`); } });
    const a1 = house.open({ tabId: "a1", face: a });
    await house.admit(a1.sessionId, { ask: tab(PASS_A).ask });
    expect(worn).toEqual([a]);

    const b1 = house.open({ tabId: "b1", face: b });
    const v = await house.admit(b1.sessionId, { ask: tab(PASS_B).ask });
    asked = false;
    expect(worn, "the vessel stood again wearing the face the ask names").toEqual([a, b]);
    expect(v.face).toBe(b);
    expect(closed, "the vessel A lit came down once").toBe(1);
    expect(house.session(a1.sessionId).admission, "A keeps its admission").toBe("admitted");
    expect(p.log, "A's provider lit again on the new vessel, then B's").toEqual([`lit ${a}`, `lit ${a}`, `lit ${b}`]);

    expect(again, "A alone hears that the vessel stands again: B asked for it").toEqual([a1.sessionId]);

    // CONTROL: the ask landed once; a later session of B admits over the vessel as it stands.
    const b2 = house.open({ tabId: "b2", face: b });
    await house.admit(b2.sessionId, { ask: tab(PASS_B).ask });
    expect(worn).toEqual([a, b]);
    expect(closed).toBe(1);
    expect(again).toHaveLength(1);
  });
});
