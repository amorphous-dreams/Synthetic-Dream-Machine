/**
 * vessel-port — the page's road to the vessel worker reads each vessel message onto the page callback it replaces, and
 * carries the page's acts across as typed messages (browser-vessel-lift slice 2). A fake worker stands in for the vessel.
 */
import { expect, test, vi } from "vitest";
import { standVesselPort, hasMoved, turnTabFace, vesselWorkerOfPort, VesselRefused, type VesselWorkerLike } from "../src/vessel-port.js";
import { PROTOCOL_SKEW, VESSEL_PROTOCOL } from "../src/vessel-protocol.js";
import type { PageToVessel, VesselToPage } from "../src/vessel-protocol.js";

function fakeWorker() {
  const sent: Array<{ msg: PageToVessel; transfer: Transferable[] }> = [];
  const listeners: Array<(e: MessageEvent) => void> = [];
  const worker: VesselWorkerLike = {
    postMessage(msg: PageToVessel, transfer: Transferable[] = []) { sent.push({ msg, transfer }); },
    addEventListener(type: string, listener: (e: never) => void) { if (type === "message") listeners.push(listener as (e: MessageEvent) => void); },
    terminate() {},
  };
  const say = (msg: VesselToPage): void => { for (const l of listeners) l(new MessageEvent("message", { data: msg })); };
  return { worker, sent, say };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

test("a vessel placement refusal reads as the binding's own refusal, and says once whether it asked the port open", () => {
  const { worker, say } = fakeWorker();
  const got: Array<[string, unknown]> = [];
  standVesselPort(worker, { onPortMessage: (binding, _key, msg) => got.push([binding, msg]) });
  say({ t: "port:refused", binding: "b1", reason: "no-live-island", opening: true, portId: "p1" });
  expect(got).toEqual([["b1", { type: "transport:refused", reason: "no-live-island", opening: true, binding: "b1", portId: "p1" }]]);
  got.length = 0;
  say({ t: "port:refused", binding: "b1", reason: "port-unleased", opening: false });
  expect(got).toEqual([["b1", { type: "transport:refused", reason: "port-unleased", opening: false, binding: "b1" }]]);
});

test("RED a call still open when its vessel goes refuses vessel-moved, crosses once, and a later call never waits on a vessel that left", async () => {
  for (const leave of ["ended", "terminate"] as const) {
    const { worker, sent, say } = fakeWorker();
    const port = standVesselPort(worker, {});
    const answered = port.callWiki("daemon", "get", {}), open = port.callWiki("daemon", "put", { title: "Soup" });
    const [first, second] = sent.map(({ msg }) => (msg as { callId: string }).callId);
    say({ t: "reply", callId: first!, ok: true, value: { status: "answered", answer: {} } });
    if (leave === "ended") say({ t: "ended", why: "the tab closed", stage: "open" }); else port.terminate();
    expect(await answered).toEqual({ status: "answered", answer: {} });
    expect(await open).toMatchObject({ status: "refused", reason: "vessel-moved", detail: expect.stringContaining("may have run") });
    say({ t: "reply", callId: second!, ok: true, value: "late" });
    expect(await port.callWiki("daemon", "put", {})).toMatchObject({ reason: "vessel-moved", detail: expect.stringContaining("Nothing ran") });
    expect(sent, "nothing crossed again").toHaveLength(2);
  }
});

test("RED every ask a page has open refuses by name when its vessel leaves, whichever door it took, and a later one never waits", async () => {
  const { worker, sent } = fakeWorker(), port = standVesselPort(worker, {});
  const heard = (asked: Promise<unknown>): Promise<unknown> => asked.then(() => "answered", (error: unknown) => (hasMoved(error) ? error.message : error));
  const open = [port.verb(["vessel", "read"], "local"), port.openWiki("herm"), port.joinAnswer("text"), port.fleetRoot.faces()].map(heard);
  expect(sent).toHaveLength(4);
  port.terminate();
  for (const words of await Promise.all(open)) expect(words).toContain("may have run");
  expect(await heard(port.verb(["vessel", "read"], "local"))).toContain("Nothing ran");
  expect(sent, "nothing crossed to a vessel that left").toHaveLength(4);
});

test("RED: an ask crosses as public words and the page posts no answer; the ceremony's port crosses transferred, and a refusal crosses by name", async () => {
  const { worker, sent, say } = fakeWorker();
  const asked: unknown[] = [];
  const settled: string[] = [];
  const port = standVesselPort(worker, { onAsk: (ask) => { asked.push(ask); }, onAskSettled: (id) => { settled.push(id); } });
  say({ t: "ask", askId: "a1", kind: "unlock", act: "boot", words: "attempt 1 of 3", face: null });
  await tick();
  expect(asked).toEqual([{ askId: "a1", kind: "unlock", act: "boot", words: "attempt 1 of 3", face: null }]);
  expect(sent, "the page answers nothing on the vessel's port").toEqual([]);
  const channel = new MessageChannel();
  port.ceremonyPort("a1", channel.port1);
  expect(sent).toEqual([{ msg: { t: "ceremony:port", askId: "a1", port: channel.port1 }, transfer: [channel.port1] }]);
  port.ceremonyRefused("a2", "ceremony-broker-absent");
  expect(sent.at(-1)?.msg).toEqual({ t: "ceremony:refused", askId: "a2", refusal: "ceremony-broker-absent" });
  say({ t: "ask:settled", askId: "a1" });
  expect(settled).toEqual(["a1"]);
});

test("a read resolves on its own reply, a refusal rejects with the vessel's named refusal, and a reply for no call goes nowhere", async () => {
  const { worker, sent, say } = fakeWorker();
  const port = standVesselPort(worker, {});
  const inputs = port.readFloor("http://h/");
  const join = port.joinOffer("{}");
  const [read, offer] = sent.map((s) => s.msg) as [Extract<PageToVessel, { t: "read:floor" }>, Extract<PageToVessel, { t: "join:offer" }>];
  expect(read).toMatchObject({ t: "read:floor", baseUrl: "http://h/" });
  expect(offer).toMatchObject({ t: "join:offer", text: "{}" });
  say({ t: "reply", callId: "nobody", ok: true, value: 1 });
  say({ t: "reply", callId: offer.callId, ok: false, error: { name: "BrowserFleetJoinRefused", message: "pending", refusal: "join-pending" } });
  say({ t: "reply", callId: read.callId, ok: true, value: { coreCid: "c", pluginCids: [] } });
  await expect(inputs).resolves.toEqual({ coreCid: "c", pluginCids: [] });
  const refused = await join.catch((e: unknown) => e);
  expect(refused).toBeInstanceOf(VesselRefused);
  expect((refused as VesselRefused).refusal).toBe("join-pending");
});

test("the page's acts cross as typed messages: a placement (answered at once) and a close", () => {
  const { worker, sent } = fakeWorker();
  const port = standVesselPort(worker, {});
  expect(port.ports.place("lararium", "b", { type: "port:open" })).toEqual({ ok: true });
  port.ports.close("b");
  port.pageLife("hidden");
  expect(sent.map((s) => s.msg)).toEqual([
    { t: "port:place", surface: "lararium", binding: "b", msg: { type: "port:open" } },
    { t: "port:close", binding: "b" },
    { t: "page:life", life: "hidden" },
  ]);
});

test("the crossing reads the vessel's last report, and a listener hears each new one", () => {
  const { worker, say } = fakeWorker();
  const port = standVesselPort(worker, {});
  expect(port.connectionState.getSnapshot()).toEqual({ status: "local" });
  const heard: unknown[] = [];
  port.connectionState.subscribe((s) => heard.push(s));
  say({ t: "status", status: { connection: { status: "floor", reason: "no pin" } } });
  expect(port.connectionState.getSnapshot()).toEqual({ status: "floor", reason: "no pin" });
  expect(heard).toEqual([{ status: "floor", reason: "no pin" }]);
});

test("RED: the greeting's session holds its lifetime lock before it says armed, a ping answers pong, and a refused owner crosses by name — CONTROL: no lock, no armed", async () => {
  const { worker, sent, say } = fakeWorker();
  const held: string[] = [];
  let release: (() => void) | null = null;
  const locks = { request: (name: string, callback: () => Promise<unknown>) => { held.push(name); const p = callback(); release = () => undefined; return p; } };
  const greeted: unknown[] = [];
  const ended: unknown[] = [];
  const port = standVesselPort(worker, { onGreeting: (g) => greeted.push(g), onEnded: (why, stage, refusal) => ended.push({ why, stage, refusal }) }, { locks });
  say({ t: "greeting", protocol: VESSEL_PROTOCOL, ownerEpoch: "e1", sessionId: "s1", lifetimeLock: "lares:vessel-session:s1" });
  await tick();
  expect(held).toEqual(["lares:vessel-session:s1"]);
  expect(sent.map((s) => s.msg)).toEqual([{ t: "session:armed", sessionId: "s1" }]);
  expect(port.greeting()).toEqual({ ownerEpoch: "e1", sessionId: "s1", lifetimeLock: "lares:vessel-session:s1" });
  expect(greeted).toHaveLength(1);
  say({ t: "ping", n: 7 });
  expect(sent.at(-1)?.msg).toEqual({ t: "pong", n: 7 });
  say({ t: "ended", why: "this vessel worker cannot own the store", stage: "open", refusal: "store-owned" });
  expect(ended).toEqual([{ why: "this vessel worker cannot own the store", stage: "open", refusal: "store-owned" }]);
  expect(release).not.toBeNull();

  const bare = fakeWorker();
  standVesselPort(bare.worker, {}, { locks: null });
  bare.say({ t: "greeting", protocol: VESSEL_PROTOCOL, ownerEpoch: "e1", sessionId: "s2", lifetimeLock: "lares:vessel-session:s2" });
  await tick();
  expect(bare.sent, "CONTROL: a page with no Web Locks says no armed it cannot hold").toEqual([]);
});

test("a hello names an earlier greeting only when the page hands one", () => {
  const { worker, sent } = fakeWorker();
  const port = standVesselPort(worker, {}, { locks: null });
  const boot = { idbName: "x" } as unknown as Parameters<typeof port.hello>[0];
  port.hello(boot);
  port.hello(boot, { ownerEpoch: "e0", sessionId: "s0" });
  expect((sent[0]!.msg as { resume?: unknown }).resume).toBeUndefined();
  expect((sent[1]!.msg as { resume?: unknown }).resume).toEqual({ ownerEpoch: "e0", sessionId: "s0" });
});

/** Every message the far end of a channel hears, in order. */
function farEnd(port: MessagePort) {
  const heard: PageToVessel[] = [];
  port.onmessage = (e: MessageEvent<PageToVessel>) => { heard.push(e.data); };
  return heard;
}
const settle = async (ok: () => boolean): Promise<void> => { for (let i = 0; i < 80 && !ok(); i++) await new Promise((r) => setTimeout(r, 10)); };

test("RED: the owner's page asks its vessel to mint a follower's port and takes the minted end unread — CONTROL: a refusal mints null, another want's reply settles nothing", async () => {
  const { worker, sent, say } = fakeWorker();
  const port = standVesselPort(worker, {}, { locks: null });
  say({ t: "greeting", protocol: VESSEL_PROTOCOL, ownerEpoch: "e1", sessionId: "s1", lifetimeLock: "lares:vessel-session:s1" });
  const minted = port.mintPort("w1", "tab-b");
  expect(sent.at(-1)?.msg, "the want crosses as a typed message").toEqual({ t: "port:want", wantId: "w1", tabSession: "tab-b" });
  const refused = port.mintPort("w2", "tab-c");
  const { port1, port2 } = new MessageChannel();
  let w2: MessagePort | null | "open" = "open";
  void refused.then((p) => { w2 = p; });
  say({ t: "port:minted", wantId: "w1", port: port1 } as VesselToPage);
  await expect(minted, "the owner's page holds the follower's end, to offer it unread").resolves.toBe(port1);
  await tick();
  expect(w2, "CONTROL: w1's reply settles w2 not at all").toBe("open");
  say({ t: "port:minted", wantId: "w2", refused: "session-unadmitted" } as VesselToPage);
  await expect(refused, "CONTROL: a refused want mints nothing").resolves.toBeNull();
  port2.close();
});

test("RED: a want that arrives before the vessel greets this page waits for the greeting and then crosses — CONTROL: a want after the greeting crosses at once", async () => {
  const { worker, sent, say } = fakeWorker();
  const port = standVesselPort(worker, {}, { locks: null });
  const early = port.mintPort("w-early", "tab-c");
  await tick();
  expect(sent.some((x) => x.msg.t === "port:want"), "no session stands yet, so the want waits and the vessel refuses nothing").toBe(false);
  say({ t: "greeting", protocol: VESSEL_PROTOCOL, ownerEpoch: "e1", sessionId: "s1", lifetimeLock: "lares:vessel-session:s1" });
  expect(sent.at(-1)?.msg, "the greeting releases the held want").toEqual({ t: "port:want", wantId: "w-early", tabSession: "tab-c" });
  const { port1, port2 } = new MessageChannel();
  say({ t: "port:minted", wantId: "w-early", port: port1 } as VesselToPage);
  await expect(early).resolves.toBe(port1);
  void port.mintPort("w-late", "tab-d");
  expect(sent.at(-1)?.msg, "CONTROL: after the greeting a want crosses at once").toEqual({ t: "port:want", wantId: "w-late", tabSession: "tab-d" });
  port2.close();
});

test("RED: a follower's vessel port over its brokered port holds its lifetime lock, carries its leaving word, and closes the port at its end", async () => {
  const { port1, port2 } = new MessageChannel();
  const heard = farEnd(port2);
  const held: string[] = [];
  const locks = { request: (name: string, callback: () => Promise<unknown>) => { held.push(name); return callback(); } };
  const port = standVesselPort(vesselWorkerOfPort(port1), {}, { locks });
  port2.postMessage({ t: "greeting", protocol: VESSEL_PROTOCOL, ownerEpoch: "e1", sessionId: "s9", lifetimeLock: "lares:vessel-session:s9" } satisfies VesselToPage);
  await settle(() => heard.length > 0);
  expect(held, "the follower's tab holds its own session's lifetime lock").toEqual(["lares:vessel-session:s9"]);
  expect(heard, "and says armed over the brokered port").toEqual([{ t: "session:armed", sessionId: "s9" }]);
  port.pageLife("pagehide");
  await settle(() => heard.length > 1);
  expect(heard.at(-1), "the follower's leaving word reaches the vessel over its own port").toEqual({ t: "page:life", life: "pagehide" });
  port.terminate();
  port.pageLife("hidden");
  await new Promise((r) => setTimeout(r, 50));
  expect(heard, "a terminated follower port carries nothing more").toHaveLength(2);
});

test("W2 RED: a greeting naming another protocol, or none, ends the road by name with its cure: no greeting kept, no lock armed, the worker let go; CONTROL: this build's own name greets", async () => {
  for (const theirs of [`sha256-${"0".repeat(64)}`, undefined]) {
    const { worker, sent, say } = fakeWorker();
    let terminated = 0;
    worker.terminate = () => { terminated += 1; };
    const held: string[] = [];
    const locks = { request: (name: string, callback: () => Promise<unknown>) => { held.push(name); return callback(); } };
    const greeted: unknown[] = [];
    const ended: Array<{ why: string; stage: string; refusal: string | undefined }> = [];
    const port = standVesselPort(worker, { onGreeting: (g) => greeted.push(g), onEnded: (why, stage, refusal) => ended.push({ why, stage, refusal }) }, { locks });
    say({ t: "greeting", ...(theirs ? { protocol: theirs } : {}), ownerEpoch: "e1", sessionId: "s1", lifetimeLock: "lares:vessel-session:s1" } as VesselToPage);
    await tick();
    expect(ended).toHaveLength(1);
    expect(ended[0]).toMatchObject({ stage: "open", refusal: PROTOCOL_SKEW });
    expect(ended[0]!.why, "the refusal names its cure").toMatch(/Reload or close the other tabs of this site, then reload this one/);
    expect(greeted, "a vessel of another build opens no session here").toEqual([]);
    expect(port.greeting()).toBeNull();
    expect(held, "no lifetime lock arms").toEqual([]);
    expect(sent, "the page says nothing back").toEqual([]);
    expect(terminated).toBe(1);
  }
  // CONTROL: one build.
  const same = fakeWorker();
  const ended: unknown[] = [];
  const port = standVesselPort(same.worker, { onEnded: (why) => ended.push(why) }, { locks: null });
  same.say({ t: "greeting", protocol: VESSEL_PROTOCOL, ownerEpoch: "e1", sessionId: "s1", lifetimeLock: "lares:vessel-session:s1" });
  await tick();
  expect(ended).toEqual([]);
  expect(port.greeting()?.sessionId).toBe("s1");
});

test("W2: the hello names this build's protocol", () => {
  const { worker, sent } = fakeWorker();
  const port = standVesselPort(worker, {});
  port.hello({ idbName: "i" } as never);
  expect(sent[0]?.msg).toMatchObject({ t: "hello", protocol: VESSEL_PROTOCOL });
});

test("RED: the person's end of a seat wait crosses as the seat call's own end, and the vessel's abandon answers the call by name (lar:///waits.end-by-a-hand/seat-grant)", async () => {
  const { worker, sent, say } = fakeWorker();
  const port = standVesselPort(worker, {});
  const abandon = new AbortController();
  const seat = port.fleetRoot.seat("{\"personaGroup\":\"g\"}", abandon.signal);
  const asked = sent.at(-1)!.msg as Extract<PageToVessel, { t: "fleet-root:seat" }>;
  expect(asked).toMatchObject({ t: "fleet-root:seat", text: "{\"personaGroup\":\"g\"}" });
  expect(sent, "nothing ends the wait before the person does").toHaveLength(1);
  abandon.abort();
  expect(sent.at(-1)?.msg).toEqual({ t: "fleet-root:seat-end", callId: asked.callId });
  say({ t: "reply", callId: asked.callId, ok: false, error: { name: "CarriedSeatRefused", message: "seat-grant-abandoned", refusal: "seat-grant-abandoned" } });
  const refused = await seat.catch((e: unknown) => e);
  expect((refused as VesselRefused).refusal).toBe("seat-grant-abandoned");
  // CONTROL: a seat the vessel granted crosses no end, and an end after the grant moves nothing.
  const later = new AbortController();
  const granted = port.fleetRoot.seat("{}", later.signal);
  const second = sent.at(-1)!.msg as Extract<PageToVessel, { t: "fleet-root:seat" }>;
  say({ t: "reply", callId: second.callId, ok: true, value: { kind: "seat-grant", text: "grant" } });
  await expect(granted).resolves.toBe("grant");
  later.abort();
  expect(sent.at(-1)?.msg).toBe(second);
});

/** A tab's storage standing in, with `face` kept under the tab's own key. */
function tabKeeping(face: string | null) {
  const kept = new Map<string, string>(face === null ? [] : [["lares:tab-face", face]]);
  vi.stubGlobal("sessionStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } });
  return { face: () => kept.get("lares:tab-face") ?? null };
}

/** A port whose status handler turns the tab as the boot's does. */
function turningTab(face: string | null) {
  const tab = tabKeeping(face);
  const { worker, say } = fakeWorker();
  let reloads = 0;
  standVesselPort(worker, { onStatus: (status) => turnTabFace(status, () => { reloads += 1; }) });
  return { ...tab, say, reloads: () => reloads };
}

test("RED: a status naming another face to wear selects it for the tab and reloads once", () => {
  const t = turningTab("face-a");
  t.say({ t: "status", status: { wearNext: "face-b" } });
  expect(t.face()).toBe("face-b");
  t.say({ t: "status", status: { wearNext: "face-b" } });
  expect(t.reloads()).toBe(1);
  vi.unstubAllGlobals();
});

test("CONTROL: a status naming the worn face to wear moves nothing", () => {
  const t = turningTab("face-a");
  t.say({ t: "status", status: { wearNext: "face-a" } });
  expect([t.face(), t.reloads()]).toEqual(["face-a", 0]);
  vi.unstubAllGlobals();
});

test("RED: a turning tab keeps the face it turns to when the session's own face reads after it", () => {
  const t = turningTab("face-a");
  t.say({ t: "status", status: { wearNext: "face-b" } });
  t.say({ t: "status", status: { custody: "held", face: "face-a" } });
  expect(t.face(), "the next load's hello reads the face the tab turns to").toBe("face-b");
  vi.unstubAllGlobals();
});

// ── a refusal's code reaches the page, and `face-not-worn` offers one press ──────────────────────────
// Node alone: each case stands its own `window` and `document`, which a real engine keeps unforgeable.
const nodeOnly = test.skipIf(typeof window !== "undefined");
const FORGET_PRESS = "Drop this tab's choice of face and load again";
const FACE_GONE = "This tab's face did not open in this browser. The face itself stays here: load the page again to try once more, or let this tab go on without it.";

/** `bootVessel` over fake workers: the keeper starts or fails as the case says, and the vessel worker says whatever the case hands it, once
 *  the page's hello reaches it. A boot that ends ahead of its hello answers `say: null`, so no case waits on a worker that never stood. */
async function bootOverFakeWorkers(keeper: "starts" | "fails" = "starts") {
  vi.resetModules();
  vi.doMock("../src/ceremony-page.js", () => ({ standCeremonyBroker: () => Promise.resolve({ refusal: "no-broker" }) }));
  vi.doMock("../src/page/seeding-peer.js", () => ({
    VESSEL_DIALED_KEY: "dialed", VESSEL_STOOD_KEY: "stood", vesselMark: () => false, peerAwayWords: () => "",
    readPeerSeed: () => Promise.resolve({ kind: "held", why: "test" }),
  }));
  let greeted!: (say: (msg: VesselToPage) => void) => void;
  const hello = new Promise<(msg: VesselToPage) => void>((resolve) => { greeted = resolve; });
  vi.stubGlobal("Worker", class {
    private readonly heard: Array<(e: MessageEvent) => void> = [];
    constructor(_url: URL, private readonly options: { name: string }) {}
    addEventListener(type: string, listener: (e: never) => void): void {
      if (type === "message") this.heard.push(listener as (e: MessageEvent) => void);
      if (this.options.name !== "lares-keeper") return;
      if (type === "message" && keeper === "starts") queueMicrotask(() => (listener as (e: MessageEvent) => void)(new MessageEvent("message", { data: { t: "bundle", image: "a".repeat(64), floor: "b".repeat(64) } })));
      if (type === "error" && keeper === "fails") queueMicrotask(() => (listener as () => void)());
    }
    postMessage(msg: { t?: string }): void {
      if (msg.t === "hello") greeted((said) => { for (const l of this.heard) l(new MessageEvent("message", { data: said })); });
    }
    terminate(): void {}
  });
  const { bootVessel } = await import("../src/page/vessel-boot.js");
  const nothing = { addEventListener: () => {}, removeEventListener: () => {} };
  const boot = bootVessel({
    location: { origin: "http://h", href: "http://h/", search: "", hash: "", protocol: "http:", host: "h", reload: () => {} } as never,
    window: { ...nothing, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } } as never,
    document: { ...nothing, visibilityState: "visible" } as never,
    fetch: () => Promise.reject(new Error("no house")),
  });
  const ended = new Promise<unknown>((resolve) => { boot.on((event) => { if (event.kind === "ended") resolve(event); }); });
  return { boot, ended, say: await Promise.race([hello, ended.then(() => null)]) };
}

nodeOnly("RED: an ended vessel keeps its refusal's code in the `ended` event and in `state().ended`", async () => {
  const t = await bootOverFakeWorkers();
  expect(t.say, "the page greeted its vessel").not.toBeNull();
  t.say!({ t: "ended", why: "refused in words", stage: "open", refusal: "face-not-worn" });
  await expect(t.ended).resolves.toEqual({ kind: "ended", stage: "open", why: "refused in words", refusal: "face-not-worn" });
  expect(t.boot.state().ended).toEqual({ stage: "open", why: "refused in words", refusal: "face-not-worn" });
  vi.unstubAllGlobals();
});

nodeOnly("a keeper that fails to start ends the boot by name, and no vessel gets greeted", async () => {
  const t = await bootOverFakeWorkers("fails");
  await expect(t.ended).resolves.toMatchObject({ kind: "ended", stage: "open", refusal: "keeper-failed" });
  expect(t.say).toBeNull();
  vi.unstubAllGlobals();
});

/** `entry.ts` over a fake boot and a fake splash: what the page says, and what each press does. */
async function pageOverFakeBoot() {
  vi.resetModules();
  vi.doUnmock("../src/ceremony-page.js");
  vi.doUnmock("../src/page/seeding-peer.js");
  const listeners: Array<(event: unknown) => void> = [];
  const again = vi.fn();
  vi.doMock("../src/page/vessel-boot.js", () => ({ bootVessel: () => ({
    on: (l: (event: unknown) => void) => { listeners.push(l); return () => {}; },
    state: () => ({ stood: null, build: null, peerAway: null }), again, bootLocal: () => {}, turnsWith: () => {},
  }) }));
  const alerts = new Map<string, string>();
  const presses = new Map<string, () => boolean>();
  vi.doMock("@lararium/browser/page-island", () => ({ // The engine stands after the vessel answered, as a real one waits for its manifest.
    standPageIsland: () => new Promise((stands) => setImmediate(() => stands({ context: { tw5: { $tw: {} } } }))) }));
  vi.doMock("@lararium/tw5/page", () => ({ SWITCHER_STATE_TITLE: "$:/temp/lares/switcher", userIdField: (slug: string) => `user-id-${slug}`, pageCallOf: () => () => {}, standWikisBeside: () => ({ open: () => {}, unkept: () => [] }), seatStockPage: () => ({
    tw: { lares: {}, wiki: { addTiddler: () => {}, deleteTiddler: () => {}, getTiddler: () => undefined, addEventListener: () => {} }, Tiddler: class {}, rootWidget: { addEventListener: (type: string, l: () => boolean) => { presses.set(type, l); } } },
    alert: (subject: string, text: string) => { alerts.set(subject, text); }, settle: () => {}, unkept: () => [],
  }) }));
  const element = (textContent: string) => {
    let click = (): void => {};
    return { textContent, hidden: true, dataset: {} as Record<string, string>, addEventListener: (_: string, l: () => void) => { click = l; }, press: () => click() };
  };
  const line = element(""), tryAgain = element("Try again");
  const house: { lares?: { painted: Promise<unknown> } } = {};
  const reload = vi.fn();
  vi.stubGlobal("window", house);
  vi.stubGlobal("document", { querySelector: (s: string) => s.endsWith("[data-lar-boot-line]") ? line : s.endsWith("[data-lar-boot-again]") ? tryAgain : null });
  vi.stubGlobal("location", { hash: "", origin: "http://h", reload });
  const tab = tabKeeping("c3".repeat(16));
  const removable = globalThis.sessionStorage as unknown as { removeItem(key: string): void; getItem(key: string): string | null };
  let kept = true;
  vi.stubGlobal("sessionStorage", { getItem: (k: string) => kept ? removable.getItem(k) : null, setItem: () => {}, removeItem: (k: string) => { if (k === "lares:tab-face") kept = false; } });
  await import("../src/page/entry.js");
  const emit = (event: unknown): void => { for (const l of listeners) l(event); };
  return { emit, line, tryAgain, again, reload, alerts, presses, house, face: () => kept ? tab.face() : null };
}
const stood = (standWiki: () => Promise<unknown>) => ({ kind: "stood", stood: { activeWikiId: "herm", did: "did", face: null, vessel: { standWiki } } });

nodeOnly("RED: an ended boot coded `face-not-worn` says so in plain words and offers one press, which alone turns the tab", async () => {
  const p = await pageOverFakeBoot();
  p.emit({ kind: "ended", stage: "open", why: "words the page never matches", refusal: "face-not-worn" });
  expect([p.line.textContent, p.tryAgain.textContent, p.tryAgain.hidden]).toEqual([FACE_GONE, FORGET_PRESS, false]);
  expect([p.face() !== null, p.reload.mock.calls.length], "nothing turns by itself").toEqual([true, 0]);
  p.tryAgain.press();
  expect([p.face(), p.reload.mock.calls.length, p.again.mock.calls.length]).toEqual([null, 1, 0]);
  vi.unstubAllGlobals();
});

nodeOnly("CONTROL: an ended boot with no code keeps its own words and the retry press", async () => {
  const p = await pageOverFakeBoot();
  p.emit({ kind: "ended", stage: "open", why: "face-not-worn: a sentence alone" });
  expect([p.line.textContent, p.tryAgain.textContent]).toEqual(["face-not-worn: a sentence alone", "Try again"]);
  p.tryAgain.press();
  expect([p.again.mock.calls.length, p.reload.mock.calls.length, p.face() !== null]).toEqual([1, 0, true]);
  vi.unstubAllGlobals();
});

nodeOnly("RED: a wiki that does not stand on a `face-not-worn` refusal says the same words and offers the same press", async () => {
  const p = await pageOverFakeBoot();
  p.emit(stood(() => Promise.reject(new VesselRefused({ name: "VesselSessionRefused", message: "refused in words", refusal: "face-not-worn" }))));
  await p.house.lares!.painted;
  expect([p.line.textContent, p.tryAgain.textContent, p.tryAgain.hidden]).toEqual([FACE_GONE, FORGET_PRESS, false]);
  p.tryAgain.press();
  expect([p.face(), p.reload.mock.calls.length]).toEqual([null, 1]);
  vi.unstubAllGlobals();
});

nodeOnly("RED: after the wiki stands, a `face-not-worn` end raises an alert whose one press forgets the face and loads again", async () => {
  const p = await pageOverFakeBoot();
  p.emit(stood(() => Promise.resolve()));
  await p.house.lares!.painted;
  p.emit({ kind: "ended", stage: "open", why: "refused in words", refusal: "face-not-worn" });
  const alert = p.alerts.get("vessel")!;
  expect(alert).toContain(FACE_GONE);
  expect(alert).toContain(`<$button message="tm-lares-forget-face">${FORGET_PRESS}</$button>`);
  expect(alert).not.toContain("refused in words");
  expect(p.face()).not.toBeNull();
  p.presses.get("tm-lares-forget-face")!();
  expect([p.face(), p.reload.mock.calls.length]).toEqual([null, 1]);
  vi.unstubAllGlobals();
});

const UNSEALED = "This browser holds no sealed copy of this tab's face.";

nodeOnly("RED: an ended boot coded `no-custody-slot` says this browser holds no sealed copy, and offers the same one press", async () => {
  const p = await pageOverFakeBoot();
  p.emit({ kind: "ended", stage: "open", why: "words the page never matches", refusal: "no-custody-slot" });
  expect([p.line.textContent, p.tryAgain.textContent, p.tryAgain.hidden]).toEqual([UNSEALED, FORGET_PRESS, false]);
  expect([p.face() !== null, p.reload.mock.calls.length], "nothing turns by itself").toEqual([true, 0]);
  p.tryAgain.press();
  expect([p.face(), p.reload.mock.calls.length, p.again.mock.calls.length]).toEqual([null, 1, 0]);
  vi.unstubAllGlobals();
});

nodeOnly("RED: after the wiki stands, a `no-custody-slot` end raises its own sentence with the forget press", async () => {
  const p = await pageOverFakeBoot();
  p.emit(stood(() => Promise.resolve()));
  await p.house.lares!.painted;
  p.emit({ kind: "ended", stage: "open", why: "refused in words", refusal: "no-custody-slot" });
  const alert = p.alerts.get("vessel")!;
  expect(alert).toContain(UNSEALED);
  expect(alert).not.toContain(FACE_GONE);
  expect(alert).toContain(`<$button message="tm-lares-forget-face">${FORGET_PRESS}</$button>`);
  p.presses.get("tm-lares-forget-face")!();
  expect([p.face(), p.reload.mock.calls.length]).toEqual([null, 1]);
  vi.unstubAllGlobals();
});
