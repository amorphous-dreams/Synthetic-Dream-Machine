/**
 * kahua-founding-pin — the face's founding pins its kahua stage: the root that signs the genesis log signs the stage's
 * `plane` act beside the intents plane act, in the same pass and under the same hand, so a face never stands without its
 * stage pinned and no later unlock owes a mint.
 *
 * SECURITY CLASS (signed founding acts). Red: the founded log pins the face's derived stage, once, and the stage doc stands
 * in the founder's repo. Controls: the log still folds whole (founded, no fork, the five planes, the founder atom as the
 * first admission), and a founding re-entered from its checkpoint lands the same bytes (one pin, never two).
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { homeOnRepo } from "./face-home-fixture.js";
import { memoryRepo } from "./memory-repo.js";
import { describe, expect, test } from "vitest";
import { groupSecretOpenerFromSeed } from "@lararium/mesh/persona-group-secret";
import { heldDocOf, personaLineageFromKel, personaActRecordsOfGroup } from "@lararium/mesh/persona-act-board";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { projectPersonaLog } from "@lararium/mesh/persona-act";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { KAHUA_PLANE, kahuaPlaneUrl, kahuaStageDocUrl } from "@lararium/mesh/kahua-stage";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { foundTheFace, foundThePlace, foundingHearthOf } from "../src/index.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { withMemorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const key = (seed: Uint8Array) => groupSecretOpenerFromSeed(seed).deviceKey;

async function founded() {
  const repo = memoryRepo();
  const vesselSeed = new Uint8Array(32).fill(71), signerSeed = new Uint8Array(32).fill(72), atomSeed = new Uint8Array(32).fill(73);
  const place = await withMemorySecretHome(await foundThePlace({ repo }), repo);
  const input = {
    vesselTag: testVesselTagDoor(1),
    lightHome: homeOnRepo(repo), repo, daemonHandle: place.daemonHandle, secretHandle: place.secretHandle, placeVerifyingKey: key(vesselSeed), vesselDisplayName: "founder",
    binding: { mode: "self-stood" as const, signerSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "hearth", nexusPubkey: key(vesselSeed), atomSeed,
  };
  const face = await foundTheFace(input);
  const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(key(vesselSeed)), "board:persona-kel");
  const lineage = personaLineageFromKel(personaKelChainForPrefix(board.doc(), face.personaKelPrefix)!)!;
  const persona = await repo.find<LarDoc>(face.personaUrl as never);
  const records = () => personaActRecordsOfGroup(persona.doc(), face.personaGroupId);
  const project = () => projectPersonaLog(records(), { group: face.personaGroupId, lineage, authorize: () => true });
  const kahuaActs = () => records().filter((r) => (r as { body: Record<string, unknown> }).body["act"] === "plane" && (r as { body: Record<string, unknown> }).body["plane"] === KAHUA_PLANE);
  return { repo, face, input, project, kahuaActs, atomKey: faceAtomKeyFromSeed(atomSeed, face.personaGroupId).key };
}

describe("the founding pins the face's kahua stage", () => {
  test("RED: the founded log pins the derived stage once, and the stage doc stands in the founder's repo", async () => {
    const f = await founded();
    const group = f.face.personaGroupId;
    expect(kahuaPlaneUrl(f.project(), group)).toBe(kahuaStageDocUrl(group));
    expect(f.kahuaActs()).toHaveLength(1);
    expect(heldDocOf(f.repo, kahuaStageDocUrl(group))).toBeDefined();
  });

  test("CONTROL: the log folds whole under the root, the founder's atom stands as the first admission, and a re-entered founding pins nothing twice", async () => {
    const f = await founded();
    const projection = f.project();
    expect(projection.founded).toBe(true);
    expect(projection.fork).toBeNull();
    for (const plane of ["persona", "identities", "circles", "sessions", "intents"]) expect(projection.planes[plane]).toBeTruthy();
    expect(foundingHearthOf(projection)).toBe(f.atomKey);
    const head = projection.head, pins = f.kahuaActs().length;
    await foundTheFace(f.input);
    expect(f.kahuaActs()).toHaveLength(pins);
    expect(f.project().head).toEqual(head);
  });
});
