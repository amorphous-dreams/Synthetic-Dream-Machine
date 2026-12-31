/**
 * veil-born-group — a face's circle and its cabal document seat the face's atom, never the vessel's own key.
 *
 * A seated key's public name rides every event the circle sends, in clear bytes. So the founding draws a random atom into local
 * custody and seats that one: whatever a carrier can read out of a circle's events names the face's atom and no machine.
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { describe, test, expect } from "vitest";
import type { AutomergeUrl } from "@automerge/automerge-repo";
import { runFoundingCeremony } from "@lararium/keyhive";
import { Hive, memoryRest } from "@lararium/keyhive/hive";
import { deviceHive } from "../../lararium-keyhive/tests/hive-fixture.js";
import * as ed25519 from "@noble/ed25519";
import { hex } from "@lararium/mesh/crypto";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { vesselDyads } from "@lararium/mesh/dyad";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const pubOf = async (seed: Uint8Array): Promise<string> => hex(await ed25519.getPublicKeyAsync(seed));
const FOUNDER_SEED = new Uint8Array(32).fill(7);

async function found() {
  const repo = openRepo({ backend: new MemoryBackend() });
  const verifyingKey = await pubOf(FOUNDER_SEED);
  const f = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), ...(await memorySecretHome(repo)), repo,
    placeVerifyingKey: verifyingKey,
    vesselDisplayName:  "The Strandbeest Shrine",
    binding: { mode: "self-stood", signerSeed: FOUNDER_SEED, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) },
    hearthTrueName:       "",
    nexusPubkey:          verifyingKey,
  });
  const handle = await repo.find(f.daemonUrl as AutomergeUrl);
  const secret = await repo.find(f.secretUrl as AutomergeUrl);
  return { repo, f, handle, doc: handle.doc() as unknown as LarDoc, secretDoc: secret.doc() as unknown as LarDoc };
}

describe("the atom-born group", () => {
  test("the daemon document carries no atom seed", async () => {
    const { f, doc } = await found();
    expect(f.atomSeed).toHaveLength(32);
    expect(JSON.stringify(doc)).not.toContain(hex(f.atomSeed));
  });

  test("★ the circle and the cabal seat the atom, never the vessel's key, and no event spells that key ★", async () => {
    const { f } = await found(), raw = await pubOf(FOUNDER_SEED), guest = await deviceHive(99);
    // The atom stands as a boot stands it: its seed, and the archive the founding handed out.
    const atom = await Hive.open({ seed: async () => f.atomSeed.slice(), rest: memoryRest(f.veilArchive) });
    expect(atom.id).toBe(faceAtomKeyFromSeed(f.atomSeed, f.personaGroupId).key);
    expect([...(await atom.seats(f.personaGroupId)).entries()].sort()).toEqual([[atom.id, "edit"], [f.circle!.key, "admin"]].sort());
    expect(await atom.power(f.meshCabalDocIdHex, atom.id), "the atom reaches the cabal document through its circle").toBe("edit");
    expect(await atom.power(f.meshCabalDocIdHex, raw).catch(() => null)).toBeNull();
    // It holds the invitation it needs after a restart, and what it sends names no machine.
    await guest.meet(await atom.card()); await atom.meet(await guest.card());
    await atom.seat(f.personaGroupId, guest.id, "edit");
    const events = await atom.eventsFor(guest.id), spelled = events.map((e) => Buffer.from(e).toString("hex")).join("|");
    await guest.hear(events);
    expect((await guest.seats(f.personaGroupId)).get(guest.id)).toBe("edit");
    expect(spelled.includes(atom.id), "CONTROL: a seated key's name stands in the bytes").toBe(true);
    expect(spelled.includes(raw)).toBe(false);
  });

  test("the founder's dyad names the atom", async () => {
    const { f, secretDoc } = await found();
    const dyads = vesselDyads(secretDoc);
    expect(dyads).toHaveLength(1);
    expect(dyads[0]!.ref.deviceDid.toLowerCase()).toBe(faceAtomKeyFromSeed(f.atomSeed, f.personaGroupId).did.toLowerCase());
  });
});
