/**
 * vessel-host-surface — SURFACE TRAFFIC REACHES EACH SESSION OVER ITS OWN PORT (browser-vessel-lift slice 4, every tab its
 * own session, the 2026-11-06 ruling).
 *
 * The host once sent surface traffic (frames, phases, rest, coherence, port messages) to ONE surface session, so a second
 * tab's mirror never painted. Now the vessel's surface reaches every admitted session that wears the face the lit vessel
 * boots (THE FACE CHECK: `session.face === litVessel.face`); a session wearing another face, or one not yet admitted, hears
 * none of it. Port traffic (the mirror's road) rides its binding: a binding belongs to the session whose `port:place`
 * opened it, its replies reach that session alone, and another session's place on it refuses `binding-not-owned`.
 *
 *   SV1 RED  two admitted sessions of the lit face each hear the vessel's frame over their own port; each hears its OWN
 *            binding's port traffic and never the other's; a place on the other's binding refuses `binding-not-owned` and
 *            reaches no vessel port. CONTROL: an admitted session of ANOTHER face hears no frame and no port traffic of the
 *            lit face (the face check), and a session greeted but not yet admitted hears no frame.
 *   SV2 RED  a session that closes (pagehide) hears no frame after its close, and its bindings close at the vessel; its loss
 *            frees nothing of the other's: the survivor still hears frames and its own binding's traffic, and its binding
 *            stays open at the vessel. CONTROL: before the close both sessions hear the frame.
 *   SV6 RED  a session admitted for ANOTHER face acts on nothing of the lit face: its control event, its surface switch, its
 *            place and its mirror read never reach the vessel: the read refuses `face-not-worn` by name, and the place `face-dark`
 *            (its face stands neither worn nor lit here; a lit sibling's session places its port, vessel-host-faces HF5).
 *            CONTROL: the same four acts from the lit face's session reach the vessel.
 *   SV7 RED  a control event naming an eventId another session's event still holds pending refuses and never reaches the
 *            vessel; the pending result returns to its own sender alone. CONTROL: the second session's own eventId reaches
 *            the vessel and its result returns to it.
 *   SV4 RED  a session admitted AFTER the vessel lit missed every frame already sent (its mirror never stands: glass-tabs
 *            e2e, the second tab): its admission hears the shown surface whole (every key at its newest, folded from the
 *            frames already sent) over its own port ALONE, under the epoch the other sessions act under; the vessel
 *            repaints nothing and moves no epoch, so no other tab's view moves. CONTROL: the lighting session hears its
 *            frames live, and a late session of ANOTHER face hears no catch-up.
 *   SV5 RED  the catch-up names the surface that shows, never the wiki behind it.
 *   SV8 RED  a session admitted while another session's act waits leaves that act answered `applied`, never
 *            `stale-target` (the golden road's W4: a second tab's arrival once re-minted the epoch under the first tab's
 *            close). CONTROL: the late session paints the current surface.
 *   SV9 RED  the fold lives no longer than the lit vessel: the face's LAST session closes (the house locks with no session
 *            left to hear a floor), the worker relights for ANOTHER face on the same surface slug, and that face's late
 *            session hears nothing of the first face's frames, nor any frame the closed vessel sends after its close.
 *            CONTROL: within the second face's own lighting a late session still catches up on its frames.
 *   SV10 RED a face admitted while another face's lock brings its vessel down keeps its light: that lock's end retires
 *            nothing of the new light, so face B's frames fan out and its late session catches up. CONTROL: the lock still
 *            takes face A's fold (B's late session hears nothing of face A).
 *   SV11 RED a light's connection events reach the sessions wearing its face alone, and its listener ends with it: a closed
 *            light's late event reaches no session of the relit vessel. CONTROL: each lit face hears its own vessel's.
 *
 * The vessel the host lights stands in (as in vessel-host-faces), with its surface callbacks held so a case can fire them.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift
 */
import { describe, expect, test } from "vitest";
import type { VesselToPage } from "../src/vessel-protocol.js";
import { boundFace, fakeVessel as plainVessel, hostOver, ROUTE, until } from "./vessel-host.rig.js";

const OTHER_ROUTE = "the other face keeps another";

type SurfaceHooks = {
  onFrame?: ((frame: unknown, faces?: readonly (string | null)[]) => void) | undefined;
  onControlResult?: ((surface: string, result: Extract<VesselToPage, { t: "control-result" }>["result"], faces?: readonly (string | null)[]) => void) | undefined;
  onPortMessage?: ((binding: string, islandKey: string, msg: unknown) => void) | undefined;
};

/** A stand-in vessel whose surface callbacks the case fires, and whose port doors log every place and close. */
function fakeVessel() {
  const hooks: SurfaceHooks = {};
  const placed: Array<{ surface: string; binding: string }> = [];
  const closed: string[] = [];
  /** Wikis whose island stands down, each with what its waking waits on; and every wake and placement in the order the vessel saw it. */
  const cold = new Map<string, () => Promise<void>>();
  const order: string[] = [];
  const controlEvents: string[] = [];
  const resent: string[] = [];
  const surfaces: string[] = [];
  const mirrorReads: string[] = [];
  let closes = 0;
  /** A close the case holds open: the lock stands in flight until the case lets it go. */
  let closeGate: Promise<void> | null = null;
  /** Each light's connection listeners, in light order: a case fires a closed light's own. */
  const connections: Array<Set<(state: unknown) => void>> = [];
  /** Each light's open, heard as it lands: `opened(n)` settles once the n-th light opens. */
  const openWaits: Array<{ n: number; heard: () => void }> = [];
  const opened = (n: number): Promise<void> => new Promise<void>((heard) => { if (connections.length >= n) heard(); else openWaits.push({ n, heard }); });
  let shown = "w";
  /** The camera's mount epoch, as the island's camera keeps it: a resend re-mints it, and an act under another answers stale-target. */
  let epoch = 1;
  let rev = 0;
  const acts = new Map<string, { surface: string; mountEpoch: number }>();
  const open = async (o: { idbName: string; face?: string | null } & SurfaceHooks) => {
    // Every surface here speaks to the booted face, as that face's own wiki does.
    const own = [o.face ?? null];
    hooks.onFrame = (frame) => o.onFrame?.(frame, own);
    hooks.onControlResult = (surface, result) => o.onControlResult?.(surface, result, own);
    hooks.onPortMessage = o.onPortMessage;
    const listeners = new Set<(state: unknown) => void>();
    connections.push(listeners);
    for (const w of openWaits.splice(0)) { if (connections.length >= w.n) w.heard(); else openWaits.push(w); }
    return {
      ...(await plainVessel()(o)),
      connectionState: { getSnapshot: () => ({ status: "local" }), subscribe: (l: (state: unknown) => void) => { listeners.add(l); return () => { listeners.delete(l); }; } },
      ports: {
        place: (surface: string, binding: string, msg?: { type?: string }) => {
          if (cold.has(surface)) return { ok: false as const, reason: "surface-unknown" };
          placed.push({ surface, binding }); order.push(`${binding} ${msg?.type}`); return { ok: true as const };
        },
        wake: async (surface: string) => {
          order.push(`wake ${surface}`); await cold.get(surface)?.(); cold.delete(surface);
          return surface === "retired" ? "surface-unknown" : null;
        },
        close: (binding: string) => { closed.push(binding); },
      },
      flush: async () => undefined, close: async () => { closes++; await closeGate; },
      sendControlEvent: (surface: string, ev: { eventId: string; mountEpoch?: number }) => {
        controlEvents.push(ev.eventId);
        acts.set(ev.eventId, { surface, mountEpoch: ev.mountEpoch ?? epoch });
      },
      resend: (surface: string) => { resent.push(surface); epoch++; return { ok: true as const }; },
      activeSurface: () => shown,
      setActiveSurface: (surface: string) => { surfaces.push(surface); shown = surface; },
      mirrorInputs: (surface: string) => { mirrorReads.push(surface); return {}; },
    };
  };
  /** The camera paints the shown surface: the keys named, each under a fresh revision, under the epoch it stands in. */
  const paint = (keys: Record<string, string>): void => hooks.onFrame!({
    type: "lar:frame", surface: shown, wikiUri: "lar:///w", cameraId: "lar:story", mountEpoch: epoch, sensedRevision: {},
    keys: Object.entries(keys).map(([key, v]) => (key === "lar:style" ? { key, rev: ++rev, css: v } : { key, rev: ++rev, html: v })),
  });
  /** The camera answers one act: applied under the epoch it was made in, stale-target under any other. */
  const answer = (eventId: string): void => {
    const act = acts.get(eventId)!;
    hooks.onControlResult!(act.surface, { type: "lar:control-result", eventId, cameraId: "lar:story", mountEpoch: epoch, status: act.mountEpoch === epoch ? "applied" : "stale-target" } as never);
  };
  return { open, hooks, placed, closed, cold, order, controlEvents, resent, surfaces, mirrorReads, show: (s: string) => { shown = s; }, paint, answer, epoch: () => epoch, closes: () => closes,
    holdClose: (): (() => void) => { let open = (): void => undefined; closeGate = new Promise<void>((r) => { open = r; }); return () => { closeGate = null; open(); }; },
    connections, opened };
}

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 200));

type Tab = ReturnType<ReturnType<typeof hostOver>>;
const openOn = (binding: string) => ({ t: "port:place", surface: "lararium", binding, msg: { type: "port:open", portId: binding } });

describe("surface traffic reaches each session over its own port", () => {
  test("SV1 RED both sessions of the lit face hear the frame; each hears its own binding alone — CONTROL: another face hears nothing", async () => {
    const idbName = `host-surface-${crypto.randomUUID()}`;
    const face = await boundFace(idbName);
    const other = await boundFace(idbName, OTHER_ROUTE);
    const v = fakeVessel();
    const sit = hostOver(idbName, v.open);

    const a = sit({ face });
    await until("A admitted", a.admitted);
    const b = sit({ face });
    await until("B admitted", b.admitted);
    const g = sit({ face: other, route: OTHER_ROUTE });
    await until("G admitted (its own face, its own unlock)", g.admitted);
    expect(g.heard.some((m) => m.t === "ended"), "the other face's own unlock admitted its session").toBe(false);

    v.hooks.onFrame!({ n: 1 });
    // barrier: A hears the frame (the surface it lit)
    await until("A hears the frame", () => a.all("frame").length > 0);
    await until("B hears the frame over its own port", () => b.all("frame").length > 0);

    a.send(openOn("bind-a"));
    b.send(openOn("bind-b"));
    await until("both bindings placed", () => v.placed.length === 2);
    v.hooks.onPortMessage!("bind-a", "isle", { to: "a" });
    v.hooks.onPortMessage!("bind-b", "isle", { to: "b" });
    await until("A hears its own binding", () => a.all("port-msg").some((m) => m.binding === "bind-a"));
    await until("B hears its own binding", () => b.all("port-msg").some((m) => m.binding === "bind-b"));
    await settle();
    expect(a.all("port-msg").map((m) => m.binding), "A never hears B's binding").toEqual(["bind-a"]);
    expect(b.all("port-msg").map((m) => m.binding), "B never hears A's binding").toEqual(["bind-b"]);

    // A binding belongs to the session that opened it: B's place on A's binding reaches no vessel port.
    b.send(openOn("bind-a"));
    await until("B's refusal", () => b.heard.some((m) => m.t === "port:refused" && m.binding === "bind-a"));
    expect(b.heard.find((m) => m.t === "port:refused" && m.binding === "bind-a"), "a binding another session owns refuses by name").toMatchObject({ reason: "binding-not-owned" });
    expect(v.placed.filter((p) => p.binding === "bind-a"), "the refused place never reached the vessel").toHaveLength(1);

    expect(g.all("frame"), "CONTROL (the face check): a session of another face hears no frame of the lit face").toEqual([]);
    expect(g.all("port-msg"), "CONTROL: nor any of its port traffic").toEqual([]);

    // CONTROL: a session greeted but not yet admitted hears no frame (its ceremony never answers).
    const pending = sit({ face, route: null });
    await until("the pending greeting", () => pending.heard.some((m) => m.t === "greeting"));
    v.hooks.onFrame!({ n: 2 });
    await until("A hears the second frame", () => a.all("frame").length > 1);
    await settle();
    expect(pending.all("frame"), "CONTROL: an unadmitted session hears no frame").toEqual([]);
    expect(g.all("frame"), "CONTROL: the other face still hears none").toEqual([]);
  });

  test("SV2 RED a closed session hears no more frames and its bindings close; the survivor loses nothing — CONTROL: both heard before", async () => {
    const idbName = `host-surface-close-${crypto.randomUUID()}`;
    const face = await boundFace(idbName);
    const v = fakeVessel();
    const sit = hostOver(idbName, v.open);
    const a = sit({ face });
    await until("A admitted", a.admitted);
    const b = sit({ face });
    await until("B admitted", b.admitted);
    a.send(openOn("bind-a"));
    b.send(openOn("bind-b"));
    await until("both bindings placed", () => v.placed.length === 2);

    v.hooks.onFrame!({ n: 1 });
    await until("CONTROL: A hears the frame", () => a.all("frame").length === 1);
    await until("CONTROL: B hears the frame", () => b.all("frame").length === 1);

    a.send({ t: "page:life", life: "pagehide" });
    await until("A's binding closes at the vessel with its session", () => v.closed.includes("bind-a"));
    v.hooks.onFrame!({ n: 2 });
    v.hooks.onPortMessage!("bind-b", "isle", { to: "b" });
    v.hooks.onPortMessage!("bind-a", "isle", { to: "a, gone" });
    await until("B hears the frame after A's close", () => b.all("frame").length === 2);
    await until("B hears its own binding after A's close", () => b.all("port-msg").some((m) => m.binding === "bind-b"));
    await settle();
    expect(a.all("frame"), "a closed session hears no frame after its close").toHaveLength(1);
    expect(a.all("port-msg"), "nor its gone binding's traffic").toEqual([]);
    expect(v.closed, "A's loss closes nothing of B's").not.toContain("bind-b");
  });

  test("SV4 RED a late session hears the shown surface whole, alone, under the held epoch — CONTROL: the lighting session and another face hear none", async () => {
    const idbName = `host-surface-late-${crypto.randomUUID()}`;
    const face = await boundFace(idbName);
    const other = await boundFace(idbName, OTHER_ROUTE);
    const v = fakeVessel();
    const sit = hostOver(idbName, v.open);
    const a = sit({ face });
    await until("A admitted", a.admitted);
    v.paint({ "lar:surface": "<p>one</p>", "lar:style": "p{}" });
    v.paint({ "lar:surface": "<p>two</p>" });
    expect(a.all("frame"), "CONTROL: the session that lit the vessel hears its frames live").toHaveLength(2);

    const b = sit({ face });
    await until("B admitted", b.admitted);
    await until("B hears the shown surface over its own port", () => b.all("frame").length > 0);
    expect(v.resent, "a late session moves no epoch: the vessel repaints nothing").toEqual([]);
    const caught = b.all("frame")[0]!;
    expect(caught.frame.surface).toBe("w");
    expect(caught.frame.mountEpoch, "the catch-up rides the epoch the others act under").toBe(v.epoch());
    expect(Object.fromEntries(caught.frame.keys.map((k) => [k.key, k.html ?? k.css])), "every key whole, each at its newest").toEqual({ "lar:surface": "<p>two</p>", "lar:style": "p{}" });
    expect(a.all("frame"), "one tab's arrival never moves what the others show").toHaveLength(2);

    const g = sit({ face: other, route: OTHER_ROUTE });
    await until("G admitted (its own face)", g.admitted);
    await settle();
    expect(g.all("frame"), "CONTROL: a session of another face hears no catch-up of the lit face's surface").toEqual([]);
    expect(v.resent).toEqual([]);
  });

  test("SV5 RED a tab joining while surface X shows catches up on X, never the wiki — CONTROL: the joining tab paints X", async () => {
    const idbName = `host-surface-shown-${crypto.randomUUID()}`;
    const face = await boundFace(idbName);
    const v = fakeVessel();
    const sit = hostOver(idbName, v.open);
    const a = sit({ face });
    await until("A admitted", a.admitted);
    v.paint({ "lar:surface": "<p>wiki</p>" });
    v.show("daemon");
    v.paint({ "lar:surface": "<p>daemon</p>" });
    const b = sit({ face });
    await until("B admitted", b.admitted);
    await until("CONTROL: the joining tab paints the shown surface over its own port", () => b.all("frame").length > 0);
    await settle();
    const surfaces = b.all("frame").map((m) => m.frame.surface);
    expect(surfaces, "the catch-up names the surface that shows, so no tab flips").toEqual(["daemon"]);
    expect(v.resent).toEqual([]);
  });

  test("SV8 RED a late session leaves another's waiting act applied, never stale-target — CONTROL: the late session paints", async () => {
    const idbName = `host-surface-race-${crypto.randomUUID()}`;
    const face = await boundFace(idbName);
    const v = fakeVessel();
    const sit = hostOver(idbName, v.open);
    const a = sit({ face });
    await until("A admitted", a.admitted);
    v.paint({ "lar:surface": "<p>sentinel</p>" });
    a.send({ t: "control-event", surface: "w", ev: { eventId: "evClose", mountEpoch: v.epoch() } });
    await until("A's close reaches the vessel", () => v.controlEvents.includes("evClose"));

    const b = sit({ face });
    await until("B admitted", b.admitted);
    v.answer("evClose");
    const results = a.all("control-result");
    expect(results.map((m) => [m.result.eventId, m.result.status]), "A's act answers under the epoch it was made in").toEqual([["evClose", "applied"]]);
    await until("CONTROL: B paints the current surface", () => b.all("frame").length > 0);
  });

  test("SV9 RED the last close takes the fold with the vessel; a relit face hears nothing of the old — CONTROL: its own late session catches up", async () => {
    const idbName = `host-surface-relight-${crypto.randomUUID()}`;
    const faceA = await boundFace(idbName);
    const faceB = await boundFace(idbName, OTHER_ROUTE);
    const v = fakeVessel();
    const sit = hostOver(idbName, v.open);
    const a = sit({ face: faceA });
    await until("A admitted", a.admitted);
    v.paint({ "lar:surface": "<p>face A's own words</p>" });
    expect(a.all("frame"), "A hears its frame live").toHaveLength(1);
    const closedVesselFrame = v.hooks.onFrame!;

    a.send({ t: "page:life", life: "pagehide" });
    await until("A's last close brings the vessel down", () => v.closes() === 1);
    await settle();

    const b1 = sit({ face: faceB, route: OTHER_ROUTE });
    await until("B1 admitted (face B lights the vessel anew)", b1.admitted);
    closedVesselFrame({
      type: "lar:frame", surface: "w", wikiUri: "lar:///w", cameraId: "lar:aside", mountEpoch: 1, sensedRevision: {},
      keys: [{ key: "lar:surface", rev: 99, html: "<p>face A's late words</p>" }],
    });
    const b2 = sit({ face: faceB, route: OTHER_ROUTE });
    await until("B2 admitted", b2.admitted);
    await settle();
    const said = (t: Tab) => JSON.stringify(t.all("frame"));
    expect(said(b2), "a late session of face B hears nothing of face A's frames").not.toContain("face A");
    expect(said(b1), "the closed vessel's late frame reaches no session of the relit vessel").not.toContain("face A");
    expect(b2.all("frame")).toEqual([]);

    v.paint({ "lar:surface": "<p>face B's own words</p>" });
    const b3 = sit({ face: faceB, route: OTHER_ROUTE });
    await until("B3 admitted", b3.admitted);
    await until("CONTROL: a late session within face B's lighting catches up", () => b3.all("frame").length > 0);
    expect(said(b3)).toContain("face B's own words");
    expect(said(b3)).not.toContain("face A");
  });

  test("SV10 RED a face admitted while another face's lock brings its vessel down keeps its light: its frames fan out and its late session catches up — CONTROL: the lock takes the first face's fold", async () => {
    const idbName = `host-surface-lock-race-${crypto.randomUUID()}`;
    const faceA = await boundFace(idbName);
    const faceB = await boundFace(idbName, OTHER_ROUTE);
    const v = fakeVessel();
    let waitHeard = (): void => undefined;
    const waits = new Promise<"waits">((r) => { waitHeard = () => r("waits"); });
    const sit = hostOver(idbName, v.open, { onAdmissionWaits: () => waitHeard() });
    const a = sit({ face: faceA });
    await until("A admitted", a.admitted);
    v.paint({ "lar:surface": "<p>face A's own words</p>" });

    // A's last close runs the lock; its vessel's close stands open while face B's first tab asks.
    const letGo = v.holdClose();
    a.send({ t: "page:life", life: "pagehide" });
    await until("A's lock reaches its vessel's close", () => v.closes() === 1);
    const b1 = sit({ face: faceB, route: OTHER_ROUTE });
    // The order rides the house's own events: B's admission waits on the lock, or (the old race) B's light opens under it.
    await Promise.race([waits, v.opened(2)]);
    letGo();
    await until("B1 admitted", b1.admitted);
    await settle();

    const said = (t: Tab) => JSON.stringify(t.all("frame"));
    v.paint({ "lar:surface": "<p>face B's own words</p>" });
    expect(said(b1), "the lock that closed face A's vessel leaves face B's light standing: B's frame fans out").toContain("face B's own words");
    const b2 = sit({ face: faceB, route: OTHER_ROUTE });
    await until("B2 admitted", b2.admitted);
    await until("B2 catches up on face B's frames", () => b2.all("frame").length > 0);
    expect(said(b2)).toContain("face B's own words");
    expect(said(b2), "CONTROL: face A's fold left with its lock").not.toContain("face A");
  });

  test("SV11 RED a light's connection events reach its own face's sessions alone and end with it — CONTROL: the lit face hears its own", async () => {
    const idbName = `host-surface-connection-${crypto.randomUUID()}`;
    const faceA = await boundFace(idbName);
    const faceB = await boundFace(idbName, OTHER_ROUTE);
    const v = fakeVessel();
    const sit = hostOver(idbName, v.open);
    const connectionsHeard = (t: Tab) => t.heard.filter((m) => m.t === "status" && m.status.vessel === undefined && m.status.connection !== undefined).map((m) => JSON.stringify(m.t === "status" ? m.status.connection : null));
    const a = sit({ face: faceA });
    await until("A admitted", a.admitted);
    const g = sit({ face: faceB, route: OTHER_ROUTE });
    await until("G admitted (its own face, its own unlock)", g.admitted);
    for (const l of v.connections[0]!) l({ status: "a-live" });
    expect(connectionsHeard(a), "CONTROL: the lit face hears its own vessel's connection").toEqual([JSON.stringify({ status: "a-live" })]);
    expect(connectionsHeard(g), "a session wearing another face hears none of the lit face's connection").toEqual([]);

    const firstLight = [...v.connections[0]!];
    a.send({ t: "page:life", life: "pagehide" });
    g.send({ t: "page:life", life: "pagehide" });
    await until("the last close brings face A's vessel down", () => v.closes() === 1);
    await settle();
    expect(v.connections[0]!.size, "the lock ends the closed light's connection listener").toBe(0);
    const b1 = sit({ face: faceB, route: OTHER_ROUTE });
    await until("B1 admitted (face B lights anew)", b1.admitted);
    for (const l of firstLight) l({ status: "a-late" });
    expect(connectionsHeard(b1), "the closed light's late connection event reaches no session of the relit vessel").toEqual([]);
    for (const l of v.connections[1]!) l({ status: "b-live" });
    expect(connectionsHeard(b1), "CONTROL: face B hears its own vessel's connection").toEqual([JSON.stringify({ status: "b-live" })]);
  });

  test("SV6 RED a session of another face acts on nothing of the lit face — CONTROL: the lit face's session acts", async () => {
    const idbName = `host-surface-gate-${crypto.randomUUID()}`;
    const face = await boundFace(idbName);
    const other = await boundFace(idbName, OTHER_ROUTE);
    const v = fakeVessel();
    const sit = hostOver(idbName, v.open);
    const a = sit({ face });
    await until("A admitted", a.admitted);
    const g = sit({ face: other, route: OTHER_ROUTE });
    await until("G admitted (its own face, its own unlock)", g.admitted);
    const replyOf = (t: Tab, callId: string) => t.heard.find((m) => m.t === "reply" && m.callId === callId);
    const refusalOf = (t: Tab, binding: string) => t.heard.find((m) => m.t === "port:refused" && m.binding === binding);

    g.send({ t: "control-event", surface: "lararium", ev: { eventId: "evG" } });
    g.send({ t: "set-surface", surface: "g-surface" });
    g.send(openOn("bind-g"));
    g.send({ t: "read:mirror-inputs", callId: "read-g", surface: "g-read" });
    await until("G's place answers", () => refusalOf(g, "bind-g") !== undefined || v.placed.some((p) => p.binding === "bind-g"));
    await until("G's mirror read answers", () => replyOf(g, "read-g") !== undefined);

    // CONTROL, and the barrier: the lit face's own four acts, sent after G's, reach the vessel.
    a.send({ t: "control-event", surface: "lararium", ev: { eventId: "evA" } });
    a.send({ t: "set-surface", surface: "a-surface" });
    a.send(openOn("bind-a"));
    a.send({ t: "read:mirror-inputs", callId: "read-a", surface: "a-read" });
    await until("CONTROL: A's control event reaches the vessel", () => v.controlEvents.includes("evA"));
    await until("CONTROL: A's surface switch reaches the vessel", () => v.surfaces.includes("a-surface"));
    await until("CONTROL: A's place reaches the vessel", () => v.placed.some((p) => p.binding === "bind-a"));
    await until("CONTROL: A's mirror read answers", () => replyOf(a, "read-a") !== undefined);
    expect(replyOf(a, "read-a"), "CONTROL: A's read answers ok").toMatchObject({ ok: true });
    await settle();

    expect(v.controlEvents, "G's control event never reaches the lit face's vessel").toEqual(["evA"]);
    expect(v.surfaces, "G's surface switch never moves the lit face's surface").toEqual(["a-surface"]);
    expect(v.placed.map((p) => p.binding), "G's place never reaches a vessel port").toEqual(["bind-a"]);
    expect(v.mirrorReads, "G reads no mirror input of the lit face").toEqual(["a-read"]);
    expect(refusalOf(g, "bind-g"), "G's place refuses by name: its face stands dark here").toMatchObject({ reason: "face-dark" });
    expect(replyOf(g, "read-g"), "G's mirror read refuses by name").toMatchObject({ ok: false, error: { refusal: "face-dark" } });
  });

  test("SV7 RED a control event naming another session's pending eventId refuses — CONTROL: its own eventId acts", async () => {
    const idbName = `host-surface-pending-${crypto.randomUUID()}`;
    const face = await boundFace(idbName);
    const v = fakeVessel();
    const sit = hostOver(idbName, v.open);
    const a = sit({ face });
    await until("A admitted", a.admitted);
    const b = sit({ face });
    await until("B admitted", b.admitted);
    const results = (t: Tab) => t.all("control-result").map((m) => m.result.eventId);
    const result = (eventId: string) => ({ eventId } as Extract<VesselToPage, { t: "control-result" }>["result"]);

    a.send({ t: "control-event", surface: "lararium", ev: { eventId: "evX" } });
    await until("A's event reaches the vessel", () => v.controlEvents.includes("evX"));
    b.send({ t: "control-event", surface: "lararium", ev: { eventId: "evX" } });
    b.send({ t: "control-event", surface: "lararium", ev: { eventId: "evB" } });
    await until("CONTROL: B's own event reaches the vessel", () => v.controlEvents.includes("evB"));
    expect(v.controlEvents, "B's event under A's pending eventId never reaches the vessel").toEqual(["evX", "evB"]);
    // THE RETRY LAW (dreamdom-port-contract #/retry-law): a resend that meets its act still waiting draws a named, causal reply to its
    // sender, so the page counts that send as acknowledged; it never reaches the vessel a second time.
    a.send({ t: "control-event", surface: "lararium", ev: { eventId: "evX" } });
    const pendings = (t: Tab) => t.all("control-pending").map((m) => m.eventId);
    await until("A's resend draws the pending reply", () => pendings(a).length > 0);
    expect(pendings(a), "A's resend of its waiting act hears it pending").toEqual(["evX"]);
    expect(pendings(b), "B's send under A's pending eventId hears it pending too, and reaches nothing").toEqual(["evX"]);
    expect(v.controlEvents, "CONTROL: no resend reaches the vessel twice").toEqual(["evX", "evB"]);

    v.hooks.onControlResult!("lararium", result("evX"));
    v.hooks.onControlResult!("lararium", result("evB"));
    expect(results(a), "A's pending result returns to A").toEqual(["evX"]);
    expect(results(b), "CONTROL: B hears its own result alone").toEqual(["evB"]);
    v.hooks.onControlResult!("lararium", result("unknown"));
    expect([results(a), results(b)], "a result no session asked for reaches every session of the face").toEqual([["evX", "unknown"], ["evB", "unknown"]]);
  });

  test("SV8 RED a port that opens on a cooled wiki wakes it first, and a write sent behind the open waits its turn; a retired wiki's open refuses by name", async () => {
    const idbName = `host-surface-wake-${crypto.randomUUID()}`;
    const face = await boundFace(idbName);
    const v = fakeVessel();
    const sit = hostOver(idbName, v.open);
    const a = sit({ face });
    await until("A admitted", a.admitted);
    let wake!: () => void;
    const woken = new Promise<void>((r) => { wake = r; });
    v.cold.set("lararium", () => woken);
    a.send(openOn("bind-a"));
    a.send({ t: "port:place", surface: "lararium", binding: "bind-a", msg: { type: "port:write", portId: "bind-a" } });
    await until("the wake is asked", () => v.order.length > 0);
    a.send({ t: "port:place", surface: "other", binding: "bind-b", msg: { type: "port:ask", portId: "bind-b" } });
    await until("CONTROL: another binding never waits on this one", () => v.order.includes("bind-b port:ask"));
    expect(v.order.filter((o) => o.startsWith("bind-a")), "nothing lands on an island that stands down").toEqual([]);
    wake();
    await until("the write lands", () => v.order.includes("bind-a port:write"));
    expect(v.order.filter((o) => !o.startsWith("bind-b"))).toEqual(["wake lararium", "bind-a port:open", "bind-a port:write"]);
    expect(a.heard.filter((m) => m.t === "port:refused")).toEqual([]);

    a.send({ t: "port:place", surface: "retired", binding: "bind-c", msg: { type: "port:open", portId: "bind-c" } });
    await until("the refusal", () => a.heard.some((m) => m.t === "port:refused"));
    expect(a.heard.find((m) => m.t === "port:refused")).toMatchObject({ binding: "bind-c", reason: "surface-unknown", opening: true, portId: "bind-c" });
  });
});
