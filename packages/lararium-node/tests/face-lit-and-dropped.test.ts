import { afterEach, expect, test, vi } from "vitest";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { findOrThrow } from "@lararium/mesh/find-or-throw";
import { hexToBytes } from "@lararium/mesh/crypto";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { standFoundedIsland, foundedHivePort } from "./stand-founded-island.js";

const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) teardown.pop()!(); });
const entry = (auth: any) => {
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags } = auth;
  return { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags };
};

test("faces drop and light through the host door", async () => {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const c = await standFoundedIsland(teardown, { seedOffset: 20 });
  const opts = operatorDaemonOptions({ daemonAuth: { ...a.daemonAuth, joinedFaces: [entry(b.daemonAuth)] } } as never, { dyadReading: () => "clear", hivePort: await foundedHivePort() });
  const verifier = await opts.verifierFactory!(a.ctx);
  const ask = (key: string) => verifier.verify({ presenter: `0x${key}`, bagUrl: DAEMON_BAG_ID, access: "read", channel: "local" });
  const host = (message: unknown) => opts.onHostMessage!(message as never, a.ctx);
  expect(await ask(b.daemonAuth.atom.key)).toMatchObject({ ok: true });
  await host({ type: "daemon:face-drop", atomKey: b.daemonAuth.atom.key });
  expect(await ask(b.daemonAuth.atom.key)).toMatchObject({ ok: false, reason: expect.stringContaining("hive-unreached") });
  expect(await ask(a.daemonAuth.atom.key)).toMatchObject({ ok: true });
  await expect(host({ type: "daemon:face-drop", atomKey: a.daemonAuth.atom.key })).rejects.toThrow(/mounted face/);
  expect(await ask(a.daemonAuth.atom.key)).toMatchObject({ ok: true });
  await expect(host({ type: "daemon:face-lit", entry: { ...entry(c.daemonAuth), faceAnchor: null } })).rejects.toThrow();
  expect(await ask(c.daemonAuth.atom.key)).toMatchObject({ ok: false, reason: expect.stringMatching(/^face-light-refused: .*anchor-missing/) });
  await host({ type: "daemon:face-lit", entry: entry(c.daemonAuth) });
  expect(await ask(c.daemonAuth.atom.key)).toMatchObject({ ok: true });
});

test("a refused sibling leaves the mounted and healthy faces serving", async () => {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const c = await standFoundedIsland(teardown, { seedOffset: 20 });
  const opts = operatorDaemonOptions({ daemonAuth: { ...a.daemonAuth, joinedFaces: [{ ...entry(b.daemonAuth), faceAnchor: null }, entry(c.daemonAuth)] } } as never, { dyadReading: () => "clear", hivePort: await foundedHivePort() });
  const verifier = await opts.verifierFactory!(a.ctx);
  const ask = (key: string) => verifier.verify({ presenter: `0x${key}`, bagUrl: DAEMON_BAG_ID, access: "read", channel: "local" });
  expect(await ask(a.daemonAuth.atom.key)).toMatchObject({ ok: true });
  expect(await ask(c.daemonAuth.atom.key)).toMatchObject({ ok: true });
  // The sibling whose light refused answers by that refusal, with the light's own words.
  expect(await ask(b.daemonAuth.atom.key)).toMatchObject({ ok: false, reason: expect.stringMatching(/^face-light-refused: .*anchor-missing/) });
});

test("a face lit beside the worn one opens its own catalog within its light", async () => {
  const a = await standFoundedIsland(teardown), b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const opts = operatorDaemonOptions({ daemonAuth: { ...a.daemonAuth, joinedFaces: [] } } as never, { dyadReading: () => "clear", hivePort: await foundedHivePort() });
  await opts.verifierFactory!(a.ctx);
  const lit = entry(b.daemonAuth), read = () => findOrThrow((a.ctx as { repo: Parameters<typeof findOrThrow>[0] }).repo, faceCatalogDocUrl(hexToBytes(lit.faceAddressSecret)), "the face's catalog");
  await opts.onHostMessage!({ type: "daemon:face-lit", entry: lit } as never, a.ctx);
  expect((await read()).isReady()).toBe(true);
});

test("a face whose own catalog will not open still lights, and says its catalog waits", async () => {
  const a = await standFoundedIsland(teardown), b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const opts = operatorDaemonOptions({ daemonAuth: { ...a.daemonAuth, joinedFaces: [] } } as never, { dyadReading: () => "clear", hivePort: await foundedHivePort() });
  const verifier = await opts.verifierFactory!(a.ctx);
  const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  try {
    await opts.onHostMessage!({ type: "daemon:face-lit", entry: { ...entry(b.daemonAuth), faceAddressSecret: "no secret at all" } } as never, a.ctx);
    expect(warned.mock.calls.flat().join("\n")).toMatch(/lights while its own catalog waits/);
  } finally { warned.mockRestore(); }
  expect(await verifier.verify({ presenter: `0x${b.daemonAuth.atom.key}`, bagUrl: DAEMON_BAG_ID, access: "read", channel: "local" })).toMatchObject({ ok: true });
});
