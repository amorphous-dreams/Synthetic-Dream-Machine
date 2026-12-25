import { afterEach, expect, test, vi } from "vitest";
import { KeyhiveProvider } from "@lararium/keyhive";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { standFoundedIsland } from "./stand-founded-island.js";

vi.setConfig({ testTimeout: 900_000, hookTimeout: 900_000 });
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
    const verifier = await operatorDaemonOptions({ daemonAuth } as never, { dyadReading: () => "clear" }).verifierFactory!(a.ctx);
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
    const standing = operatorDaemonOptions({ daemonAuth: rig.daemonAuth } as never, { dyadReading: () => "clear" }).verifierFactory!(rig.a.ctx);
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
    const verifier = await operatorDaemonOptions({ daemonAuth: { ...rig.daemonAuth, archiveOpens: false } } as never, { dyadReading: () => "clear" }).verifierFactory!(rig.a.ctx);
    const answer = await verifier.verify({ presenter: `0x${rig.b.daemonAuth.atom.key}`, bagUrl: DAEMON_BAG_ID, access: "read", channel: "local" });
    expect(answer).toMatchObject({ ok: false, reason: expect.stringContaining("face-light-refused") });
    expect(answer.reason).toContain("Archive");
    expect(rig.settledWord()).toMatchObject([{ atomKey: rig.b.daemonAuth.atom.key, ok: false }]);
  } finally { await rig.done(); }
});
