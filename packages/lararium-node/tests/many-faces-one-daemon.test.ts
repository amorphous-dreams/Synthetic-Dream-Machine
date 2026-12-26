import { memoryEventRest } from "./memory-event-rest.js";
import { afterEach, expect, test, vi } from "vitest";
import { RestedEventStore, KeyhiveProvider } from "@lararium/keyhive";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { standFoundedIsland, veilShore } from "./stand-founded-island.js";

const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) teardown.pop()!(); });
const B_BAG = "lar:///ha.ka.ba/@test/bags/face-b";

test("one daemon routes presenters to their joined face providers", async () => {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const c = await standFoundedIsland(teardown, { seedOffset: 20 });
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid,
    meshCabalDocIdHex, faceAddressSecret } = b.daemonAuth;
  const daemonAuth = { ...a.daemonAuth, joinedFaces: [{ atom, personaGroupId, faceAnchor, personaKel, deviceEdge,
    signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags: [DAEMON_BAG_ID, B_BAG] }] };
  const providers: KeyhiveProvider[] = [];
  const init = KeyhiveProvider.prototype.init;
  const spy = vi.spyOn(KeyhiveProvider.prototype, "init").mockImplementation(function (this: KeyhiveProvider, ...args) {
    providers.push(this);
    return init.apply(this, args);
  });
  try {
    const verifier = await operatorDaemonOptions({ daemonAuth } as never, { dyadReading: () => "clear", eventRest: memoryEventRest() }).verifierFactory!(a.ctx);
    const ask = (presenter: string, bagUrl: string) => verifier.verify({ presenter, bagUrl, access: "read", channel: "local" });
    expect.soft(await ask(`0x${a.daemonAuth.atom.key}`, DAEMON_BAG_ID)).toMatchObject({ ok: true });
    expect.soft(await ask(`0x${b.daemonAuth.atom.key}`, DAEMON_BAG_ID)).toMatchObject({ ok: true });
    expect.soft(await ask(`0x${b.daemonAuth.atom.key}`, B_BAG)).toMatchObject({ ok: true });
    expect.soft(await ask(`0x${c.daemonAuth.atom.key}`, DAEMON_BAG_ID)).toMatchObject({ ok: false, reason: expect.stringContaining("no provider") });
    expect.soft(await ask(`0x${a.daemonAuth.placeVerifyingKey}`, DAEMON_BAG_ID)).toMatchObject({ ok: false });
  } finally {
    spy.mockRestore();
    await Promise.all(providers.map((provider) => provider.dispose()));
  }
});

/** Three founded islands; `a` wears, `b` joins with the composition. Each hive's `init` past the worn one waits on `gate`. */
async function composeWithJoined(joinedExtra: Record<string, unknown> = {}) {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret } = b.daemonAuth;
  const daemonAuth = { ...a.daemonAuth, joinedFaces: [{ atom, personaGroupId, faceAnchor, personaKel, deviceEdge,
    signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags: [DAEMON_BAG_ID, B_BAG], ...joinedExtra }] };
  const providers: KeyhiveProvider[] = [];
  let open!: () => void, entered!: () => void;
  const gate = new Promise<void>((resolve) => { open = resolve; });
  const joinedBoots = new Promise<void>((resolve) => { entered = resolve; });
  const init = KeyhiveProvider.prototype.init;
  const spy = vi.spyOn(KeyhiveProvider.prototype, "init").mockImplementation(async function (this: KeyhiveProvider, ...args) {
    providers.push(this);
    if (providers.length > 1) { entered(); await gate; }
    return init.apply(this, args);
  });
  const said: Array<{ type?: string; atomKey?: string; op?: string; ok?: boolean; reason?: string }> = [];
  (a.ctx as { post: (msg: unknown) => void }).post = (msg) => { said.push(msg as never); };
  const done = async (): Promise<void> => { open(); spy.mockRestore(); await new Promise((r) => setTimeout(r, 50)); await Promise.all(providers.map((provider) => provider.dispose().catch(() => {}))); };
  const settledWord = () => said.filter((m) => m.type === "daemon:face-settled" && m.op === "composed");
  return { a, b, daemonAuth, open, joinedBoots, said, settledWord, done };
}
const within = <T>(pending: Promise<T>, ms: number): Promise<T | "still-waiting"> =>
  Promise.race([pending, new Promise<"still-waiting">((resolve) => setTimeout(() => resolve("still-waiting"), ms))]);

test("RED: the verifier stands before a joined face lights; that face's ask waits on its light, the worn face's read does not, and the lit word crosses", async () => {
  const rig = await composeWithJoined();
  try {
    const standing = operatorDaemonOptions({ daemonAuth: rig.daemonAuth } as never, { dyadReading: () => "clear", eventRest: memoryEventRest() }).verifierFactory!(rig.a.ctx);
    await rig.joinedBoots;
    // The joined face's hive stands held at its boot: the verifier answers for the worn face all the same.
    const verifier = await within(standing, 20_000);
    expect(verifier, "the daemon's ea waited on a joined face's light").not.toBe("still-waiting");
    const ask = (presenter: string, bagUrl: string) => (verifier as Exclude<typeof verifier, string>).verify({ presenter, bagUrl, access: "read", channel: "local" });
    expect(await within(ask(`0x${rig.a.daemonAuth.atom.key}`, DAEMON_BAG_ID), 20_000)).toMatchObject({ ok: true });
    // The joined face still lights: its ask waits, and never reads "no provider".
    const joinedAsk = ask(`0x${rig.b.daemonAuth.atom.key}`, DAEMON_BAG_ID);
    expect(await within(joinedAsk, 500)).toBe("still-waiting");
    // A "no" for the worn face waits on the handovers the lighting faces owe it, then asks once more.
    const wornNo = ask(`0x${rig.a.daemonAuth.atom.key}`, "lar:///ha.ka.ba/@test/bags/nobody-registered");
    expect(await within(wornNo, 500)).toBe("still-waiting");
    expect(rig.settledWord()).toEqual([]);
    rig.open();
    expect(await joinedAsk).toMatchObject({ ok: true });
    expect(await wornNo).toMatchObject({ ok: false });
    expect(rig.settledWord()).toMatchObject([{ atomKey: rig.b.daemonAuth.atom.key, ok: true }]);
  } finally { await rig.done(); }
});

test("RED: a joined face whose light refused answers that refusal by name, and the refused word crosses", async () => {
  // A recard on a vessel that rests no Archive refuses before anything mints.
  const rig = await composeWithJoined({ recard: true });
  try {
    rig.open();
    const verifier = await operatorDaemonOptions({ daemonAuth: { ...rig.daemonAuth, archiveOpens: false } } as never, { dyadReading: () => "clear", eventRest: memoryEventRest() }).verifierFactory!(rig.a.ctx);
    const answer = await verifier.verify({ presenter: `0x${rig.b.daemonAuth.atom.key}`, bagUrl: DAEMON_BAG_ID, access: "read", channel: "local" });
    expect(answer).toMatchObject({ ok: false, reason: expect.stringContaining("face-light-refused") });
    expect(answer.reason).toContain("Archive");
    expect(rig.settledWord()).toMatchObject([{ atomKey: rig.b.daemonAuth.atom.key, ok: false }]);
  } finally { await rig.done(); }
});

test("RED: a sibling grants, hands over, cards again, revokes, and the house stops; the worn hive answers none before the crossing ends, the island answers before it, a refused crossing waits on the light, and the next start crosses nothing", async () => {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret } = b.daemonAuth;
  const daemonAuth = { ...a.daemonAuth, joinedFaces: [{ atom, personaGroupId, faceAnchor, personaKel, deviceEdge,
    signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags: [DAEMON_BAG_ID, B_BAG] }] };
  const { shore } = await veilShore(teardown, a, b);
  const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex");
  const providers: KeyhiveProvider[] = [];
  let gate: Promise<void> = Promise.resolve();
  const opens: Array<() => void> = [];
  const hold = (): void => { gate = new Promise<void>((resolve) => { opens.push(resolve); }); };
  const init = KeyhiveProvider.prototype.init;
  const spy = vi.spyOn(KeyhiveProvider.prototype, "init").mockImplementation(async function (this: KeyhiveProvider, ...args) {
    // The sibling's own hive waits at its boot while the gate stands; a hive held there never joins the house.
    if (hex((args[0] as { seed: Uint8Array }).seed) === atom.seed) await gate;
    providers.push(this);
    return init.apply(this, args);
  });
  const lines: string[] = [];
  const logs = vi.spyOn(console, "log").mockImplementation((...words: unknown[]) => { lines.push(words.join(" ")); });
  const crossed = (): string[] => lines.filter((line) => line.includes("cap event(s) crossed"));
  const live = async () => (await Promise.all(providers.map(async (p) => { try { await p.whoami(); return p; } catch { return null; } }))).filter((p): p is KeyhiveProvider => p !== null);
  const stand = () => operatorDaemonOptions({ daemonAuth } as never, { dyadReading: () => "clear", sealedStore: shore });
  // The house stops: every hive that stood leaves, and a sibling still held at its gate stays there.
  const stop = async (): Promise<void> => { await Promise.all(providers.map((p) => p.dispose().catch(() => {}))); providers.length = 0; };
  try {
    const first = stand();
    await first.verifierFactory!(a.ctx);
    await first.facesSettled();
    const stood = await live();
    const joined = stood.find((p) => p.docIdOfBag(B_BAG))!, worn = stood.find((p) => p !== joined && p.docIdOfBag(DAEMON_BAG_ID))!;
    const wornHex = await worn.vesselIdentifierHex(), docId = joined.docIdOfBag(B_BAG)!;
    // The sibling grants the worn face a seat and hands it over.
    const { id } = await joined.receiveContactCard(await worn.contactCard());
    await joined.delegate({ audience: id, bagUrl: B_BAG, access: "read" });
    await worn.ingestPeerEvents(await joined.eventsForPeer(id));
    expect(await worn.accessInDoc(wornHex, docId)).toBe("read");
    // It cards again (new prekey operations), then revokes; nothing hands over, and the house stops.
    await joined.contactCard(); await joined.contactCard();
    expect(await joined.revokeAudience(B_BAG, id)).toBe("revoked");
    await joined.settleEvents(); await worn.settleEvents();
    await stop();

    hold();
    lines.length = 0;
    const verifier = await within(stand().verifierFactory!(a.ctx), 120_000);
    expect(verifier, "the daemon's ea waited on a joined face's light").not.toBe("still-waiting");
    if (verifier === "still-waiting") return;
    const again = (await live()).find((p) => p.docIdOfBag(DAEMON_BAG_ID) && !p.docIdOfBag(B_BAG))!;
    expect(await again.vesselIdentifierHex()).toBe(wornHex);
    // The sibling's hive still waits at its boot. The worn face's first answer follows the crossing, so the sibling's rested
    // revocation stands in the worn hive by then.
    await within(verifier.verify({ presenter: daemonAuth.atom.key, bagUrl: DAEMON_BAG_ID, access: "read", channel: "local" }), 120_000);
    expect(await again.accessInDoc(wornHex, docId), "a revoked seat read as held while its granter still lit").toBeNull();
    expect(crossed()).toHaveLength(1);
    expect(crossed()[0]).not.toMatch(/: 0 cap/);
    await stop();

    // The store names what crossed: a start with nothing new at rest opens no body.
    hold();
    lines.length = 0;
    const later = await within(stand().verifierFactory!(a.ctx), 120_000);
    if (later === "still-waiting") throw new Error("the daemon's ea waited on a joined face's light");
    await within(later.verify({ presenter: daemonAuth.atom.key, bagUrl: DAEMON_BAG_ID, access: "read", channel: "local" }), 120_000);
    expect(crossed()).toHaveLength(1);
    expect(crossed()[0]).toMatch(/: 0 cap event\(s\) crossed to the worn hive, from [1-9]/);
    await stop();

    // THE ISLAND ANSWERS BEFORE THE CROSSING ENDS: the store's reading stays held, the verifier stands, and the worn face's
    // ask waits on the crossing alone.
    const beyond = RestedEventStore.prototype.beyond;
    let reading: () => void = () => {};
    const slow = vi.spyOn(RestedEventStore.prototype, "beyond").mockImplementation(async function (this: RestedEventStore, reader) {
      await new Promise<void>((resolve) => { reading = resolve; });
      return beyond.call(this, reader);
    });
    const wornAsk = { presenter: daemonAuth.atom.key, bagUrl: DAEMON_BAG_ID, access: "read", channel: "local" } as const;
    try {
      const early = await within(stand().verifierFactory!(a.ctx), 120_000);
      if (early === "still-waiting") throw new Error("the daemon's ea waited on the crossing");
      const ask = early.verify(wornAsk);
      expect(await within(ask, 300), "a worn answer left before the crossing ended").toBe("still-waiting");
      reading();
      expect(await within(ask, 120_000)).not.toBe("still-waiting");
    } finally { slow.mockRestore(); }
    await stop();

    // A CROSSING THE STORE REFUSES LEAVES THAT SIBLING UNHEARD: the worn face's answers wait on its light.
    hold();
    const refuses = vi.spyOn(RestedEventStore.prototype, "beyond").mockRejectedValue(new Error("the store refused the read"));
    const warns = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const unheard = await within(stand().verifierFactory!(a.ctx), 120_000);
      if (unheard === "still-waiting") throw new Error("the daemon's ea waited on a refused crossing");
      const ask = unheard.verify(wornAsk);
      expect(await within(ask, 300), "a worn answer left while an unheard sibling still lit").toBe("still-waiting");
      for (const open of opens.splice(0)) open();
      expect(await within(ask, 120_000)).not.toBe("still-waiting");
    } finally { refuses.mockRestore(); warns.mockRestore(); }
  } finally { logs.mockRestore(); spy.mockRestore(); for (const open of opens) open(); await new Promise((r) => setTimeout(r, 50)); await stop(); }
});
