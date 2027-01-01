/**
 * a-card-signs-for-a-name — a house that JOINED a face holds no root, so the face's own card signs there for its public name, one act at a time.
 *
 * Each scene stands a sealed anchor and no root on disk, as a join leaves it. The CONTROL runs the same act with no card.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import type { Repo } from "@automerge/automerge-repo";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { hex } from "@lararium/mesh/crypto";
import { materializeSharedLarDoc, personaKelBoardDocUrl, whoBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { readHandleAnnounces } from "@lararium/mesh/handle-announce";
import { mintPersonaInception } from "@lararium/mesh/persona-kel";
import { landPersonaKelEvents } from "@lararium/mesh/persona-kel-board";
import { nodeHandleActs, nodeNameSigner } from "../src/commands/handle.js";
import { keepFaceAnchorOfGroup } from "../src/face-anchor-store.js";
import { ensureFaceCustodyOfGroup } from "../src/face-route.js";
import { persistIdentityAnchors } from "../src/identity-anchors.js";
import { nodeNexusIsland } from "../src/nexus-standing.js";
import { generateOrLoadVesselIdentity, loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { wardCardCredential, wardCardOf } from "../src/ward-credential.js";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";

const ROOT = new Uint8Array(32).fill(0x31), GROUP = "GROUP-OF-A-JOINED-FACE";
const cardOf = (root: Uint8Array) => wardCardCredential({ rootSeed: hex(root), circleSeed: "2b".repeat(32) })!;
let seat: SeatedScratchCustody, repo: Repo, prefix: string;

beforeEach(async () => {
  seat = await seatScratchCustody("card-name");
  await generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });
  repo = openRepo({ backend: new MemoryBackend() });
  const did = `0x${hex(await ed.getPublicKeyAsync(ROOT))}`, inception = mintPersonaInception(did, "31".repeat(32));
  prefix = inception.prefix;
  await ensureFaceCustodyOfGroup(GROUP);
  await persistIdentityAnchors({ personaGroupId: GROUP, meshCabalDocIdHex: "ab".repeat(32) }, 0);
  await keepFaceAnchorOfGroup(mintFaceAnchor({ personaGroup: GROUP, personaKelPrefix: prefix, personaRootDid: did, edge: { handleIndex: 0 }, leaseEpoch: 0 }));
  const island = nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey() });
  await landPersonaKelEvents(await materializeSharedLarDoc(repo, personaKelBoardDocUrl(island), "board:persona-kel"), [inception]);
});
afterEach(async () => { await repo.shutdown(); await seat.drop(); });
const shown = async () => readHandleAnnounces((await materializeSharedLarDoc(repo, whoBoardDocUrl(nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey() })), "board:who-face")).doc()!);

describe("a house that joined a face", () => {
  test("RED says the card signs here, and names which face's", async () => {
    expect(await nodeNameSigner(0)).toEqual({ held: false, prefix });
  });

  test("RED publishes, takes down and puts back by the card, each under the one name, and keeps none of it", async () => {
    const first = cardOf(ROOT), published = await (await nodeHandleActs({ repo, handleIndex: 0, ward: first })).publish("Walking Guru");
    expect(published.glamour).toBe("Walking Guru");
    expect(wardCardOf(first), "the card's keys left with the act").toBeNull();
    expect(await (await nodeHandleActs({ repo, handleIndex: 0, ward: cardOf(ROOT) })).takeDown()).toBe(true);
    expect(await (await nodeHandleActs({ repo, handleIndex: 0, ward: cardOf(ROOT) })).putBack()).toBe(true);
    expect(new Set((await shown()).map((card) => card.nym))).toEqual(new Set([published.nym]));
    expect(await nodeNameSigner(0), "no root came to rest here").toEqual({ held: false, prefix });
  });

  test("RED another face's card signs nothing here; CONTROL: no card, no act", async () => {
    const other = cardOf(new Uint8Array(32).fill(0x32));
    await expect((await nodeHandleActs({ repo, handleIndex: 0, ward: other })).publish("Borrowed")).rejects.toThrow(/card-another-face/);
    expect(wardCardOf(other)).toBeNull();
    await expect((await nodeHandleActs({ repo, handleIndex: 0 })).publish("Nobody")).rejects.toThrow(/never holds the root seed/);
    expect(await shown()).toEqual([]);
  });
});
