/**
 * vessel-host-follower — A FOLLOWER TAB OPENS ITS OWN SESSION OVER A BROKERED PORT (browser-vessel-lift slice 4, the floor).
 *
 * On the floor one tab's dedicated vessel worker owns the store. A second tab claims a port through the broker; the owner's
 * page hears the want and asks its own vessel worker to mint one (`port:want{wantId, tabSession}`); the host mints a
 * MessageChannel, connects one end as a fresh connection (a session of its own, opened only by that tab's `hello`), and hands
 * the other end to the owner's page (`port:minted{wantId, port}`), which offers it to the broker unread. Every tab carries a
 * live session (the 2026-11-06 ruling): the follower's session keeps its own unlock through its own ceremony door, and its
 * ceremony's answer bytes travel on the ceremony's own port, never through the broker.
 *
 *   FB4 RED   the follower's hello over the minted port opens a session of its own (a greeting naming a sessionId the
 *             owner's session does not hold); its ask names its face and reaches the follower alone; its own ceremony
 *             (its port handed through the broker's ceremony routes) admits it; and nothing the broker saw carries an
 *             `answer` or an ArrayBuffer.
 *   FB4b RED  the follower's own unlock decides it: a wrong route ends the follower's session (`ended`, stage custody) while
 *             the owner's session stands. CONTROL: a want on a connection with no hello mints nothing
 *             (`port:minted{refused: "session-unadmitted"}`).
 *   FB10      THE FENCE THE RETIRED glass-tab-fence CARRIED: a brokered port that speaks before its hello places nothing and reads
 *             nothing: its read refuses `session-unadmitted`. CONTROL: the owner's admitted session reads.
 *
 * The broker stands as its real served bytes (fixtures/broker-scope.ts); the vessel the host lights stands in, as in
 * vessel-host-faces.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift
 */
import { describe, expect, test } from "vitest";
import { VESSEL_PROTOCOL } from "../src/vessel-protocol.js";
import type { PageToVessel, VesselToPage } from "../src/vessel-protocol.js";
import { standVesselHost } from "../src/workers/vessel-host.js";
import { client, standBroker } from "./fixtures/broker-scope.js";
import { answerAt, boot, boundFace, fakeVessel, hostOver, ROUTE, stoodIn, until } from "./vessel-host.rig.js";

const SLOW = 300_000;

type Ask = Extract<VesselToPage, { t: "ask" }>;
type Minted = { t: "port:minted"; wantId: string; port?: MessagePort; refused?: string };
const mintedTo = (t: { heard: VesselToPage[] }): Minted | undefined => (t.heard as unknown as Minted[]).find((m) => m.t === "port:minted");

/** An owner admitted at its own host over a fresh store; `downs` counts the vessel's closes. */
async function standOwner() {
  const idbName = `host-follower-${crypto.randomUUID()}`, face = await boundFace(idbName);
  const log: string[] = [];
  const owner = hostOver(idbName, fakeVessel(log))({ face });
  await until("the owner admitted", owner.admitted);
  return { idbName, face, owner, downs: () => log.filter((l) => l === "down").length };
}

/** True when `v` carries an `answer` key or binary bytes anywhere in its structure. */
const carriesAnswer = (v: unknown, depth = 0): boolean => {
  if (depth > 8 || v === null || typeof v !== "object") return false;
  if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) return true;
  if (v instanceof MessagePort) return false;
  return Object.entries(v).some(([k, x]) => k === "answer" || carriesAnswer(x, depth + 1));
};

/**
 * Stand the floor: an owner admitted on its own connection; a follower whose page claims through the real broker, whose
 * owner page asks its vessel worker for a port and offers it, and whose ceremony port rides the broker's ceremony routes.
 */
async function standFloor(followerRoute: string) {
  const { idbName, face, owner, downs } = await standOwner();

  const ownerWin = client("lead", "/"), followerWin = client("follow", "/"), ceremonyWin = client("rite", "/ceremony.html");
  const broker = standBroker([ownerWin, followerWin, ceremonyWin]);

  // The follower claims; the owner's page hears the want and asks its own vessel worker to mint the follower's port.
  await broker.send(followerWin, { t: "vessel:claim", tabSession: "tab-follower" });
  const want = ownerWin.posted.map((p) => p.msg as { t?: string; claimId?: string }).find((m) => m.t === "vessel:want");
  expect(want?.claimId, "the owner's window hears the follower's want").toBeTypeOf("string");
  owner.send({ t: "port:want", wantId: want!.claimId!, tabSession: "tab-follower" });
  await until("port:minted", () => mintedTo(owner) !== undefined);
  const minted = mintedTo(owner)!;
  expect(minted.port, "the host hands the owner's page the follower's end").toBeInstanceOf(MessagePort);
  await broker.send(ownerWin, { t: "vessel:offer", claimId: want!.claimId }, [minted.port!]);
  const handed = followerWin.posted.find((p) => (p.msg as { t?: string }).t === "vessel:port");
  expect(handed?.ports.length, "the broker hands the follower its port").toBe(1);

  // The follower's page speaks to the vessel over its brokered port; its own ceremony answers each ask.
  const port = handed!.ports[0]!;
  const heard: VesselToPage[] = [];
  port.onmessage = (e: MessageEvent) => {
    const msg = e.data as VesselToPage;
    heard.push(msg);
    if (msg.t !== "ask") return;
    const rite = new MessageChannel();
    port.postMessage({ t: "ceremony:port", askId: msg.askId, port: rite.port1 }, [rite.port1]);
    void (async () => {
      await broker.send(followerWin, { t: "ceremony:offer", askId: msg.askId }, [rite.port2]);
      await broker.send(ceremonyWin, { t: "ceremony:claim", askId: msg.askId });
      const got = ceremonyWin.posted.find((p) => (p.msg as { t?: string; askId?: string }).t === "ceremony:port" && (p.msg as { askId?: string }).askId === msg.askId);
      answerAt(got!.ports[0]!, followerRoute);
    })();
  };
  port.postMessage({ t: "hello", protocol: VESSEL_PROTOCOL, tabSession: "tab-follower", boot: boot(idbName), face });
  return { face, owner, downs, follower: { heard, port, admitted: () => stoodIn({ heard }), asks: () => heard.filter((m): m is Ask => m.t === "ask") }, broker };
}

describe("a follower tab opens its own session over a brokered port", () => {
  test("FB4 RED the follower's own session, its own ask, its own ceremony; the broker sees no answer bytes", async () => {
    const { face, owner, follower, broker } = await standFloor(ROUTE);
    await until("the follower's greeting", () => follower.heard.some((m) => m.t === "greeting"));
    const ownerGreeting = owner.heard.find((m): m is Extract<VesselToPage, { t: "greeting" }> => m.t === "greeting")!;
    const followerGreeting = follower.heard.find((m): m is Extract<VesselToPage, { t: "greeting" }> => m.t === "greeting")!;
    expect(followerGreeting.sessionId, "the follower's session stands its own").not.toBe(ownerGreeting.sessionId);
    const ownerAsks = owner.heard.filter((m) => m.t === "ask").length;
    await until("the follower's ask", () => follower.asks().length > 0);
    expect(follower.asks()[0], "the follower's ask names its face").toMatchObject({ kind: "unlock", face });
    // barrier: the follower's admitted status, the far side of its own ceremony's answer
    await until("the follower admitted", follower.admitted);
    expect(follower.heard.some((m) => m.t === "ended"), "its own unlock admitted it").toBe(false);
    expect(owner.heard.filter((m) => m.t === "ask").length, "the owner's tab hears none of the follower's asks").toBe(ownerAsks);
    const kinds = broker.seen.map((m) => (m as { t?: string }).t);
    expect(kinds, "the broker brokered both the vessel port and the ceremony port").toEqual(expect.arrayContaining(["vessel:claim", "vessel:offer", "ceremony:offer", "ceremony:claim"]));
    expect(broker.seen.filter((m) => carriesAnswer(m)), "nothing the broker saw carries the ceremony's answer").toEqual([]);
  }, SLOW);

  test("FB4b RED a wrong route ends the follower alone — CONTROL: a want before hello mints nothing", async () => {
    const { owner, follower } = await standFloor("not this face's route");
    // barrier: the host names the follower's end
    await until("the follower ends", () => follower.heard.some((m) => m.t === "ended"));
    expect(follower.heard.find((m) => m.t === "ended"), "the follower's own unlock refuses it").toMatchObject({ stage: "custody" });
    expect(owner.heard.some((m) => m.t === "ended"), "the owner's session stands").toBe(false);

    const bare = { heard: [] as VesselToPage[] };
    standVesselHost({ locks: navigator.locks, openVessel: fakeVessel() } as never).connect({ postMessage: (m) => { bare.heard.push(m); } }).receive({ t: "port:want", wantId: "w1", tabSession: "tab-x" } as unknown as PageToVessel);
    await until("the refusal", () => mintedTo(bare) !== undefined);
    const refused = mintedTo(bare)!;
    expect(refused, "CONTROL: a want with no admitted session mints nothing").toMatchObject({ wantId: "w1", refused: "session-unadmitted" });
    expect(refused.port).toBeUndefined();
  }, SLOW);
});

describe("a brokered port before its hello", () => {
  test("FB10 a brokered port that speaks before hello refuses `session-unadmitted` — CONTROL: the owner's admitted session reads", async () => {
    const { owner } = await standOwner();
    owner.send({ t: "port:want", wantId: "w-fence", tabSession: "tab-fenced" });
    await until("port:minted", () => mintedTo(owner) !== undefined);
    const port = mintedTo(owner)!.port!;
    const heard: Array<{ t: string; callId?: string; ok?: boolean; error?: unknown }> = [];
    port.onmessage = (e: MessageEvent) => { heard.push(e.data); };
    port.postMessage({ t: "read:mirror-inputs", callId: "c-fenced", surface: "lararium" });
    await until("the fenced reply", () => heard.some((m) => m.t === "reply" && m.callId === "c-fenced"));
    const reply = heard.find((m) => m.t === "reply" && m.callId === "c-fenced")!;
    expect(reply.ok, "a port before its hello reads nothing").toBe(false);
    expect(JSON.stringify(reply.error)).toContain("session-unadmitted");
    const ownReply = await owner.call({ t: "read:mirror-inputs", surface: "lararium" });
    expect(JSON.stringify(ownReply), "CONTROL: the admitted owner is never refused unadmitted").not.toContain("session-unadmitted");
  }, SLOW);
});

/** THE ENGINE FACT, measured here and never assumed: closing one end of a MessageChannel fires `close` on the other. */
const portCloseFires = async (): Promise<boolean> => {
  const { port1, port2 } = new MessageChannel();
  let fired = false;
  port1.addEventListener("close", () => { fired = true; });
  port1.start();
  port2.close();
  for (let i = 0; i < 40 && !fired; i++) await new Promise((r) => setTimeout(r, 25));
  return fired;
};

const floorHeard = (heard: readonly VesselToPage[]): boolean => heard.some((m) => m.t === "status" && m.status.floor === "floor");

/**
 * THE CUSTODY SEAM: a follower's session ends with its tab. A minted connection hears its tab go three ways: its port's
 * `close` (where the engine fires one), the page's own leaving word over its port (`page:life` pagehide), and its lifetime
 * Web Lock (the platform grants the house that lock when the tab's context goes). The face's last session ending, the
 * follower's included, runs the lock (the vessel comes down).
 */
describe("a follower tab's session ends with its tab", () => {
  /** Three ways a tab goes, each with whether this engine shows it to a minted port. */
  const portCloses = (f: Awaited<ReturnType<typeof standFloor>>): void => { f.follower.port.close(); };
  const goings: ReadonlyArray<readonly [string, (f: Awaited<ReturnType<typeof standFloor>>) => void | Promise<void>, () => Promise<boolean>]> = [
    ["FB7b its minted port closes", portCloses, portCloseFires],
    ["FB8 its page says it leaves", (f) => { f.follower.port.postMessage({ t: "page:life", life: "pagehide" } satisfies PageToVessel); }, async () => true],
    ["FB9 its lifetime lock frees (its context gone)", async (f) => {
      const greeting = f.follower.heard.find((m): m is Extract<VesselToPage, { t: "greeting" }> => m.t === "greeting")!;
      let release!: () => void;
      await new Promise<void>((armed) => { void navigator.locks.request(greeting.lifetimeLock, () => new Promise<void>((r) => { release = r; armed(); })); });
      f.follower.port.postMessage({ t: "session:armed", sessionId: greeting.sessionId } satisfies PageToVessel);
      await new Promise((r) => setTimeout(r, 100));
      release();
    }, async () => true],
  ];
  test.for(goings)("RED %s: its session ends alone, and the owner leaving then locks the house", { timeout: SLOW }, async ([, go, shown], ctx) => {
    if (!(await shown())) ctx.skip("this engine fires no MessagePort close; FB8/FB9 carry the loss");
    const f = await standFloor(ROUTE);
    await until("the follower admitted", f.follower.admitted);
    const heardBefore = f.owner.heard.length;
    await go(f);
    await new Promise((r) => setTimeout(r, 300));
    expect(f.downs(), "CONTROL: a follower's loss leaves the owner's house lit").toBe(0);
    expect(floorHeard(f.owner.heard.slice(heardBefore)), "CONTROL: the owner hears no floor").toBe(false);
    expect(f.owner.all("ended"), "CONTROL: the owner's session stands").toEqual([]);
    // barrier: the owner leaving now leaves no session standing, so the house locks only if the follower's session ended
    f.owner.send({ t: "page:life", life: "pagehide" });
    await until("the house locks once the owner leaves", () => f.downs() === 1);
  });

  test("FB7 RED the follower held the last session: its minted port closing locks the house", async (ctx) => {
    if (!(await portCloseFires())) ctx.skip("this engine fires no MessagePort close; FB8/FB9 carry the loss");
    const f = await standFloor(ROUTE);
    await until("the follower admitted", f.follower.admitted);
    f.owner.send({ t: "page:life", life: "pagehide" });
    await new Promise((r) => setTimeout(r, 300));
    expect(f.downs(), "CONTROL: the follower's session keeps the house lit after the owner leaves").toBe(0);
    expect(floorHeard(f.follower.heard), "CONTROL: the follower hears no floor while its session stands").toBe(false);
    portCloses(f);
    await until("the house locks at its last session (the follower's port closed)", () => f.downs() === 1);
  }, SLOW);
});
