/**
 * live-face — a running island reads the face it wears off the face's LIVE lineage, never the boot's snapshot.
 *
 * The manifest carries the persona KEL chain as it stood at boot; a rotation merged into the island's own replica of the
 * KEL board after boot must reach the next read. `liveFace` reads the board replica the manifest names (the boot chain
 * until the replica holds the face's chain), and its watch wakes each reader when the board moves.
 *
 * SECURITY CLASS (authority input: the KEL lineage). Red: a rotation that lands mid-run moves the grant to the new root
 * and wakes the watcher. Controls: before the rotation the founding root holds the grant; with no board named, the boot
 * chain decides.
 */
import { describe, expect, test } from "vitest";
import { attestAndRotate, provisionThresholdRecoveryAtFounding } from "@lararium/mesh/recovery-keel-core";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { recoveryContactRegistrationCard } from "@lararium/mesh/recovery-registration";
import { writePersonaKelEvent } from "@lararium/mesh/persona-kel-board";
import { liveFace } from "../src/live-face.js";

const GROUP = "0x" + "d7".repeat(16);
const seeds = { opA: new Uint8Array(32).fill(41), opB: new Uint8Array(32).fill(42), g1: new Uint8Array(32).fill(43), g2: new Uint8Array(32).fill(44), g3: new Uint8Array(32).fill(45) };
const pubOf = (s: Uint8Array) => ed25519VerifyingKeyFromSeed(s);

async function island(opts: { readonly board: boolean }) {
  const keys = await Promise.all([pubOf(seeds.g1), pubOf(seeds.g2), pubOf(seeds.g3)]);
  const prov = provisionThresholdRecoveryAtFounding({
    foundingOpKeyDid: `0x${await pubOf(seeds.opA)}`,
    recoveryContacts: keys.map((k, i) => recoveryContactRegistrationCard((["mine", "contact-a", "contact-b"] as const)[i]!, k, null)), recoveryThreshold: 2,
  });
  const signer = async (s: Uint8Array) => ({ signer: await pubOf(s), sign: ed25519SignerFromSeed(s) });
  const rot = await attestAndRotate({
    head: prov.inception, freshOpKeyDid: `0x${await pubOf(seeds.opB)}`, recoveryContactKeys: keys, recoveryThreshold: prov.recoveryThreshold,
    recoveryContactSigners: await Promise.all([signer(seeds.g1), signer(seeds.g2)]),
  });
  if (!rot.ok) throw new Error("fixture rotation refused");
  const repo = openRepo({ backend: new MemoryBackend() });
  const board = await repo.create<LarDoc>(emptyLarDoc());
  await board.change((d) => writePersonaKelEvent(d, prov.inception));
  const live = liveFace({ group: GROUP, prefix: prov.inception.prefix, bootChain: [prov.inception], anchor: null, board: opts.board ? Promise.resolve(board) : null });
  await Promise.resolve(); await Promise.resolve();
  let woke = 0;
  live.watch(() => { woke++; });
  const rotate = () => board.change((d) => writePersonaKelEvent(d, rot.event));
  return { live, rotate, a: await pubOf(seeds.opA), b: await pubOf(seeds.opB), woke: () => woke };
}

describe("the worn face reads under the live lineage", () => {
  test("RED: a rotation that lands mid-run moves the grant to the new root and wakes the watcher; CONTROL: before it the founding root holds the grant", async () => {
    const i = await island({ board: true });
    expect(i.live.read()?.group).toBe(GROUP);
    expect(i.live.read()?.grant(i.a)).toBe(true);
    expect(i.live.read()?.grant(i.b)).toBe(false);
    const before = i.woke();
    await i.rotate();
    expect(i.woke()).toBeGreaterThan(before);
    expect(i.live.read()?.grant(i.a)).toBe(false);
    expect(i.live.read()?.grant(i.b)).toBe(true);
  });

  test("CONTROL: with no board named, the boot chain decides", async () => {
    const i = await island({ board: false });
    await i.rotate();
    expect(i.live.read()?.grant(i.a)).toBe(true);
    expect(i.live.read()?.grant(i.b)).toBe(false);
  });
});
