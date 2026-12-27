/**
 * TWO FACES OVER ONE PLACE FOUND TWO CABALS (faces-plan P0; cabal-realm: no quorum forms across one human's own faces).
 *
 *   P0a  `foundThePlace` once, then `foundTheFace` h0 and h1 over the same daemon document and the same hearth: the daemon
 *        document holds none of the singular face pins, every record h0's landing left there reads byte-unchanged after h1
 *        lands, and the two faces' mesh-cabal documents differ. The sentinel's content seed keys on the hearth alone
 *        (`meshCabalSentinelUriFor`), so this reads whether the atom that generates each cabal names it apart.
 *   P0b  CONTROL: one face over one place founds one cabal, under the hearth's own sentinel seed.
 */
import { homeOnRepo } from "./face-home-fixture.js";
import { memoryRepo } from "./memory-repo.js";
import { describe, expect, test } from "vitest";
import { DAEMON_BAG_ID, MESH_CABAL_SENTINEL_URI, PERSONA_NAMESPACE } from "@lararium/mesh/lar-uris";
import { groupSecretOpenerFromSeed } from "@lararium/mesh/persona-group-secret";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { foundTheFace, foundThePlace, meshCabalSentinelUriFor } from "../src/ceremony-core.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

/** The singular face titles pin step 6 burned: no face landing writes any into the daemon document. */
const FACE_PINS = [`${PERSONA_NAMESPACE}/persona-group/group-id`, `${PERSONA_NAMESPACE}/binding/signer-did`, `${PERSONA_NAMESPACE}/binding/persona-kel-prefix`,
  `${PERSONA_NAMESPACE}/delegation/self`, `${PERSONA_NAMESPACE}/hearth/true-name`, `${DAEMON_BAG_ID}/sentinel/mesh-cabal/doc-id`, `${DAEMON_BAG_ID}/hearth/daemon-url`];
const key = (seed: Uint8Array): string => groupSecretOpenerFromSeed(seed).deviceKey;
const HEARTH = "aid-of-one-hearth";

async function place() {
  const repo = memoryRepo();
  const placeSeed = new Uint8Array(32).fill(91);
  const stood = await withMemorySecretHome(await foundThePlace({ repo }), repo);
  const face = (n: number) => foundTheFace({ lightHome: homeOnRepo(repo),
    vesselTag: testVesselTagDoor(n + 1), repo, daemonHandle: stood.daemonHandle, secretHandle: stood.secretHandle,
    placeVerifyingKey: key(placeSeed), vesselDisplayName: `face-${n}`,
    binding: { mode: "self-stood", signerSeed: new Uint8Array(32).fill(92 + 2 * n), recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: HEARTH, nexusPubkey: key(placeSeed),
    atomSeed: new Uint8Array(32).fill(93 + 2 * n),
  });
  const records = (): Record<string, string> =>
    Object.fromEntries(Object.entries((stood.daemonHandle.doc() as LarDoc | undefined)?.tiddlers ?? {}).map(([t, r]) => [t, JSON.stringify(r)]));
  return { repo, face, records };
}

describe("each face over one place founds a cabal of its own", () => {
  test("P0a two faces over one daemon document: no singular pin, h0's records unchanged, two cabals", async () => {
    const { repo, face, records } = await place();
    const h0 = await face(0);
    const afterH0 = records();
    const h1 = await face(1);
    const afterH1 = records();
    for (const pin of FACE_PINS) expect(Object.keys(afterH1), `${pin} stays unwritten`).not.toContain(pin);
    for (const [title, bytes] of Object.entries(afterH0)) expect(afterH1[title], `${title} reads as h0 left it`).toBe(bytes);
    expect(h0.personaGroupId).not.toBe(h1.personaGroupId);
    expect(h0.meshCabalDocIdHex).toMatch(/^0x[0-9a-f]+$/);
    expect(h1.meshCabalDocIdHex, "one hearth's two faces reach two cabals, so no quorum forms across them").not.toBe(h0.meshCabalDocIdHex);
    await repo.shutdown();
  });

  test("P0b CONTROL: one face founds one cabal under the hearth's own sentinel seed", async () => {
    const { repo, face } = await place();
    const h0 = await face(0);
    expect(meshCabalSentinelUriFor(HEARTH)).toBe(`${MESH_CABAL_SENTINEL_URI}/${HEARTH}`);
    expect(h0.meshCabalDocIdHex).toMatch(/^0x[0-9a-f]+$/);
    await repo.shutdown();
  });
});
