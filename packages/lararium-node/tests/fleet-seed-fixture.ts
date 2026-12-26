/**
 * fleet-seed-fixture — stand a fleet the way a founding stands it, in the current store: the root's persona KEL on the
 * island board, the anchors that name its prefix and device edge, and the signed empty genesis frontier on the fleet's
 * board. A suite whose subject raises, folds or widens on a fleet board calls this after its custody, root and atom
 * stand; a fleet without it reads `unknown` by law.
 */
import { fixtureWard } from "./custody-seat-fixture.js";
import type { Repo } from "@automerge/automerge-repo";
import { buildDeviceDelegation } from "@lararium/mesh/device-delegation";
import { recoveryContactRegistrationCard } from "@lararium/mesh/recovery-registration";
import { landFleetGenesis } from "@lararium/mesh/fleet-frontier";
import { fleetEdgeBoardDocUrl, materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { personaLineageFromKel } from "@lararium/mesh/persona-act-board";
import { provisionThresholdRecoveryAtFounding } from "@lararium/mesh/recovery-keel-core";
import { writePersonaKelEvent } from "@lararium/mesh/persona-kel-board";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { type HandLineage } from "@lararium/mesh/hand-lineage";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { loadPersonaGroupRootSeed, loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { loadIdentityAnchors, persistIdentityAnchors } from "../src/identity-anchors.js";
import { keepFaceAnchorOfGroup } from "../src/face-anchor-store.js";
import { nodeNexusIsland } from "../src/nexus-standing.js";
import { larDataDir } from "../src/vessel-paths.js";
import { restingRepo } from "./resting-repo.js";
import { atomSeedOf } from "./atom-fixture.js";

export async function seedFleet(handleIndex = 0, opts: { genesis?: boolean; repo?: Repo } = {}): Promise<{ root: string; lineage: HandLineage; prefix: string }> {
  const rootSeed = await loadPersonaGroupRootSeed(handleIndex, fixtureWard());
  const root = await ed25519VerifyingKeyFromSeed(rootSeed);
  const recoveryContactKeys = await Promise.all([1, 2, 3].map((n) => ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n))));
  const prov = provisionThresholdRecoveryAtFounding({
    foundingOpKeyDid: `0x${root}`,
    recoveryContacts: recoveryContactKeys.map((k, i) => recoveryContactRegistrationCard((["mine", "contact-a", "contact-b"] as const)[i]!, k, null)),
    recoveryThreshold: 2,
  });
  const lineage = personaLineageFromKel([prov.inception])!;
  const island = nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey() });
  const prior = await loadIdentityAnchors(handleIndex);
  if (!prior) throw new Error("seedFleet: stand the face's atom and anchors first (seedFaceAtom)");
  const deviceEdge = await buildDeviceDelegation({ personaRootSeed: rootSeed, atomSeed: await atomSeedOf(handleIndex),
    hearthTrueName: "fixture-hearth", boundEpoch: 0 });
  await persistIdentityAnchors({ ...prior, signerDid: deviceEdge.personaRootDid, personaKelPrefix: prov.inception.prefix, deviceEdge }, handleIndex);
  await keepFaceAnchorOfGroup(mintFaceAnchor({ personaGroup: prior.personaGroupId, personaKelPrefix: prov.inception.prefix,
    personaRootDid: deviceEdge.personaRootDid, edge: deviceEdge, leaseEpoch: 0 }));
  const repo = opts.repo ?? await restingRepo(larDataDir());
  try {
    const kelBoard = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(island), "board:persona-kel");
    kelBoard.change((d) => writePersonaKelEvent(d, prov.inception));
    if (opts.genesis !== false) {
      const board = await materializeSharedLarDoc(repo, fleetEdgeBoardDocUrl(root), "board:edge-kapae");
      const draft = { tiddlers: {} } as unknown as LarDoc;
      await landFleetGenesis(draft, root, lineage, { key: root, sign: ed25519SignerFromSeed(rootSeed) });
      board.change((d) => { Object.assign(d.tiddlers, draft.tiddlers); });
    }
    await repo.flush();
  } finally { if (!opts.repo) await (repo as Awaited<ReturnType<typeof restingRepo>>).rest(); }
  return { root, lineage, prefix: prov.inception.prefix };
}
