/**
 * second-face-founds — every face founds as its OWN cryptographic individual, the founding face among them, and none
 * unseats another (pin step 6, lar:///ha.ka.ba/memory/rulings/2026-11-25-the-leans-collapse).
 *
 * Canon rules each PersonaGroup stands as its own individual; a human `#has` several. So every face founds a real
 * face — its own PersonaGroup + MeshCabal + planes + persona-KEL — and its mount entry travels in the founding's
 * RESULT for the shore to rest in that face's own anchors. No face writes a singular pin into the daemon doc, so
 * founding a second face leaves the first's records byte-unchanged and its continuity anchor unforked.
 *
 *   RED before the burn: no founding, h0's or h1's, writes a singular pin into the daemon doc
 *   a second face founds a DISTINCT individual and moves no byte of the daemon doc's standing records
 *   register-many — every face's plane entry registers it beside the others
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { describe, test, expect } from "vitest";
import { openRepo, type Repo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { foundThePlace, foundTheFace } from "@lararium/keyhive";
import * as ed25519 from "@noble/ed25519";
import { hex } from "@lararium/mesh/crypto";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { personaScopedBagIds } from "@lararium/mesh/persona-scope";
import { personaMembershipEntries, readPersonaPlanes, type PlaneEntry } from "@lararium/mesh/persona-planes";
import { DAEMON_BAG_ID, PERSONA_NAMESPACE } from "@lararium/mesh/lar-uris";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome, withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const VESSEL_SEED = new Uint8Array(32).fill(9);
// The two persona ROOTS — each face its own sovereign signing key (distinct from the vessel and each other).
const ROOT_H0 = new Uint8Array(32).fill(1);
const ROOT_H1 = new Uint8Array(32).fill(2);
const pubOf = async (s: Uint8Array): Promise<string> => hex(await ed25519.getPublicKeyAsync(s));

type DaemonHandle = Awaited<ReturnType<typeof foundThePlace>>["daemonHandle"];
/** The singular titles a founding once pinned for "the" mounted face; pin step 6 burned every one. */
const BURNED_PINS = [
  `${PERSONA_NAMESPACE}/persona-group/group-id`, `${DAEMON_BAG_ID}/sentinel/mesh-cabal/doc-id`, `${PERSONA_NAMESPACE}/binding/persona-kel-prefix`,
  `${PERSONA_NAMESPACE}/binding/signer-did`, `${PERSONA_NAMESPACE}/delegation/self`, `${PERSONA_NAMESPACE}/hearth/true-name`,
];
const daemonImage = (h: DaemonHandle): string => JSON.stringify((h.doc() as unknown as LarDoc).tiddlers);
const pinsStanding = (h: DaemonHandle): string[] => BURNED_PINS.filter((t) => (h.doc() as unknown as LarDoc).tiddlers[t] !== undefined);

/** One secret home per place: every face this storage-less Repo founds writes its secrets there. */
const secretHomes = new WeakMap<Repo, ReturnType<typeof memorySecretHome>>();
const secretOf = (repo: Repo): ReturnType<typeof memorySecretHome> => {
  let home = secretHomes.get(repo);
  if (!home) { home = memorySecretHome(repo); secretHomes.set(repo, home); }
  return home;
};

async function foundFace(
  repo: Repo, daemonHandle: DaemonHandle, signerSeed: Uint8Array,
): Promise<{ groupId: string; cabalId: string; prefix: string; edgeRoot: string; personaUrl: string; identitiesUrl: string; circlesUrl: string; sessionsUrl: string; intentsUrl: string }> {
  const verifyingKey = await pubOf(VESSEL_SEED);
  const face = await foundTheFace({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), repo,
    daemonHandle, ...await secretOf(repo),
    placeVerifyingKey: verifyingKey,
    vesselDisplayName:  "Multitude Shrine",
    binding:            { mode: "self-stood", signerSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) },
    hearthTrueName:     "",
    nexusPubkey:        verifyingKey,
  });
  return {
    groupId: face.personaGroupId, cabalId: face.meshCabalDocIdHex, prefix: face.personaKelPrefix, edgeRoot: face.founderEdge.personaRootDid,
    personaUrl: face.personaUrl, identitiesUrl: face.identitiesUrl, circlesUrl: face.circlesUrl, sessionsUrl: face.sessionsUrl, intentsUrl: face.intentsUrl,
  };
}

describe("every face founds its own entry, and none unseats another", () => {
  test("RED before the burn: no founding, the founding face's or an added face's, writes a singular pin into the daemon doc", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const place = await withMemorySecretHome(await foundThePlace({ repo }), repo);
    const h0 = await foundFace(repo, place.daemonHandle, ROOT_H0);
    expect(pinsStanding(place.daemonHandle), "h0 pins nothing singular").toEqual([]);
    // The mount entry rides the result, whole, for the shore to rest in h0's own anchors.
    expect(h0.groupId && h0.cabalId && h0.prefix && h0.edgeRoot).toBeTruthy();
    await foundFace(repo, place.daemonHandle, ROOT_H1);
    expect(pinsStanding(place.daemonHandle), "h1 pins nothing singular").toEqual([]);
    await repo.shutdown();
  });

  test("a second face founds a DISTINCT individual and moves no byte of the daemon doc's standing records", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const place = await withMemorySecretHome(await foundThePlace({ repo }), repo);
    const h0 = await foundFace(repo, place.daemonHandle, ROOT_H0);
    const before = JSON.parse(daemonImage(place.daemonHandle)) as Record<string, unknown>;

    const h1 = await foundFace(repo, place.daemonHandle, ROOT_H1);
    expect(h1.groupId, "each PersonaGroup is its OWN individual").not.toBe(h0.groupId);
    expect(h1.cabalId, "each face founds its OWN cabal").not.toBe(h0.cabalId);
    expect(h1.prefix.length, "the second face incepts a persona-KEL").toBeGreaterThan(0);
    expect(h1.prefix, "its continuity anchor is its own").not.toBe(h0.prefix);
    expect(h1.edgeRoot, "its edge binds its own root").not.toBe(h0.edgeRoot);

    // CONTROL — every record h0's founding left in the daemon doc stands byte-unchanged after h1's.
    const after = JSON.parse(daemonImage(place.daemonHandle)) as Record<string, unknown>;
    for (const [title, record] of Object.entries(before)) expect(JSON.stringify(after[title]), `${title} stands`).toBe(JSON.stringify(record));
    await repo.shutdown();
  });

  test("register-many — every face's plane entry registers it beside the others", () => {
    // The register-many entry the node adapter writes for each face, the founding face among them: the four plane urls +
    // the membership that names the group. Two faces' entries in one bootstrap resolve to BOTH — the boot lights one and
    // registers all, so the boot's own `readPersonaPlanes` is the contract this pins.
    const G0 = "a".repeat(64), G1 = "b".repeat(64);
    const planeEntries = (g: string): PlaneEntry[] => {
      const face = personaScopedBagIds(g);
      const url = `automerge:${g.slice(0, 8)}`;
      return [
        { title: face.identities, text: `${url}-id` },
        { title: face.circles,    text: `${url}-ci` },
        { title: face.sessions,   text: `${url}-se` },
        { title: face.intents,    text: `${url}-in` },
        ...personaMembershipEntries({ personaGroupId: g, url }),
      ];
    };
    const entries = [...planeEntries(G0), ...planeEntries(G1)];
    const family = readPersonaPlanes(entries);
    expect(family.map((p) => p.personaGroupId).sort()).toEqual([G0, G1].sort());
  });
});
