import { afterEach, expect, test } from "vitest";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { standFoundedIsland, foundedHivePort } from "./stand-founded-island.js";

const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) teardown.pop()!(); });
const joined = (auth: any, extra: Record<string, unknown> = {}) => {
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret } = auth;
  return { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags: [DAEMON_BAG_ID], ...extra };
};

test("one daemon answers each presenter from that face's own hive, and a face it never lit has none", async () => {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const c = await standFoundedIsland(teardown, { seedOffset: 20 });
  const daemonAuth = { ...a.daemonAuth, joinedFaces: [joined(b.daemonAuth)] };
  const verifier = await operatorDaemonOptions({ daemonAuth } as never, { dyadReading: () => "clear", hivePort: await foundedHivePort() }).verifierFactory!(a.ctx);
  const ask = (presenter: string, bagUrl: string) => verifier.verify({ presenter, bagUrl, access: "read", channel: "local" });
  expect.soft(await ask(`0x${a.daemonAuth.atom.key}`, DAEMON_BAG_ID)).toMatchObject({ ok: true });
  expect.soft(await ask(`0x${b.daemonAuth.atom.key}`, DAEMON_BAG_ID)).toMatchObject({ ok: true });
  // The third face stands founded and its hive stands at the vessel, yet this island never lit it: it answers for nobody.
  expect.soft(await ask(`0x${c.daemonAuth.atom.key}`, DAEMON_BAG_ID)).toMatchObject({ ok: false, reason: expect.stringContaining("hive-unreached") });
  expect.soft(await ask(`0x${a.daemonAuth.placeVerifyingKey}`, DAEMON_BAG_ID)).toMatchObject({ ok: false });
});

/** Two founded islands; `a` wears, `b` joins with the composition. The joined face's light waits at its Binding Gate (the dyad's reading) until `open`. */
async function composeWithJoined(joinedExtra: Record<string, unknown> = {}) {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const daemonAuth = { ...a.daemonAuth, joinedFaces: [joined(b.daemonAuth, joinedExtra)] };
  let open!: () => void, entered!: () => void;
  const gate = new Promise<void>((resolve) => { open = resolve; });
  const joinedLights = new Promise<void>((resolve) => { entered = resolve; });
  const dyadReading = async (_root: string, device: string): Promise<"clear"> => {
    if (device === b.daemonAuth.deviceEdge.deviceVerifyingKey) { entered(); await gate; }
    return "clear";
  };
  const said: Array<{ type?: string; atomKey?: string; op?: string; ok?: boolean; reason?: string }> = [];
  (a.ctx as { post: (msg: unknown) => void }).post = (msg) => { said.push(msg as never); };
  const settledWord = () => said.filter((m) => m.type === "daemon:face-settled" && m.op === "composed");
  return { a, b, daemonAuth, dyadReading, open, joinedLights, said, settledWord };
}
const within = <T>(pending: Promise<T>, ms: number): Promise<T | "still-waiting"> =>
  Promise.race([pending, new Promise<"still-waiting">((resolve) => setTimeout(() => resolve("still-waiting"), ms))]);

test("the verifier stands before a joined face lights; that face's ask waits on its light, the worn face's read does not, and the lit word crosses", async () => {
  const rig = await composeWithJoined();
  try {
    const standing = operatorDaemonOptions({ daemonAuth: rig.daemonAuth } as never, { dyadReading: rig.dyadReading, hivePort: await foundedHivePort() }).verifierFactory!(rig.a.ctx);
    await rig.joinedLights;
    // The joined face stands held at its gate: the verifier answers for the worn face all the same.
    const verifier = await within(standing, 20_000);
    expect(verifier, "the daemon's ea waited on a joined face's light").not.toBe("still-waiting");
    const ask = (presenter: string, bagUrl: string) => (verifier as Exclude<typeof verifier, string>).verify({ presenter, bagUrl, access: "read", channel: "local" });
    expect(await within(ask(`0x${rig.a.daemonAuth.atom.key}`, DAEMON_BAG_ID), 20_000)).toMatchObject({ ok: true });
    // The joined face still lights: its ask waits, and never reads as a face nobody lit.
    const joinedAsk = ask(`0x${rig.b.daemonAuth.atom.key}`, DAEMON_BAG_ID);
    expect(await within(joinedAsk, 500)).toBe("still-waiting");
    expect(rig.settledWord()).toEqual([]);
    rig.open();
    expect(await joinedAsk).toMatchObject({ ok: true });
    expect(rig.settledWord()).toMatchObject([{ atomKey: rig.b.daemonAuth.atom.key, ok: true }]);
  } finally { rig.open(); }
});

test("a joined face whose light refused answers that refusal by name, and the refused word crosses", async () => {
  // A face that arrives with no sealed anchor refuses at its gate, before any door answers for it.
  const rig = await composeWithJoined({ faceAnchor: null });
  rig.open();
  const options = operatorDaemonOptions({ daemonAuth: rig.daemonAuth } as never, { dyadReading: rig.dyadReading, hivePort: await foundedHivePort() });
  const verifier = await options.verifierFactory!(rig.a.ctx);
  await options.facesSettled();
  const answer = await verifier.verify({ presenter: `0x${rig.b.daemonAuth.atom.key}`, bagUrl: DAEMON_BAG_ID, access: "read", channel: "local" });
  expect(answer).toMatchObject({ ok: false, reason: expect.stringMatching(/^face-light-refused: .*anchor-missing/) });
  expect(rig.settledWord()).toMatchObject([{ atomKey: rig.b.daemonAuth.atom.key, ok: false }]);
});
