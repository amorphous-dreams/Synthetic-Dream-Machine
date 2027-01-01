/**
 * a-steward-reads-the-names-book — whoever keeps a shared book here, their seal reads against the key history this house saw: the
 * proof a follow rests in the names book of each face lit here, and the boards this house holds.
 *   N1 the second face followed Ben, and its book answers for him / a name nobody followed answers nothing.
 *   N2 a face that rests locked answers nothing / its book opens with it and answers again.
 *   N3 a board this house holds answers with no follow at all.
 *   N4 a book that will not open throws, so no seal counts on the strength of a book nobody could read.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { afterEach, beforeEach, expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { hex } from "@lararium/mesh/crypto";
import { whoBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { writeHandleAnnounce } from "@lararium/mesh/handle-announce";
import { signHandleCard, type HandleCard } from "@lararium/mesh/handle-card";
import { mintHandleInception } from "@lararium/mesh/handle-kel";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { landFaceAddressSecret } from "../src/fleet-join-custody.js";
import { persistIdentityAnchors } from "../src/identity-anchors.js";
import { nodeNamesReading } from "../src/node-steward-vault.js";
import { landTestRoot } from "./support/test-face-root.js";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";

const GROUP = "a7".repeat(32), NEXUS = "5e".repeat(32), SECRET = new Uint8Array(32).fill(9);
const bookUrl = (): string => wikiLayers(SECRET.slice(), "daemon").personal;
let seat: SeatedScratchCustody, ben: HandleCard;

beforeEach(async () => {
  seat = await seatScratchCustody("names-reading");
  await landTestRoot(0);
  await landTestRoot(1);
  await persistIdentityAnchors({ personaGroupId: GROUP, meshCabalDocIdHex: "cd".repeat(16) }, 1);
  await landFaceAddressSecret(GROUP, SECRET.slice());
  const seed = new Uint8Array(32).fill(3), did = `0x${hex(await ed.getPublicKeyAsync(seed))}`;
  const chain = [mintHandleInception(did, did, "ab".repeat(32), `hkeynext-${"cd".repeat(32)}`)];
  ben = await signHandleCard({ nym: chain[0]!.prefix, chain, glamour: "Kiln", parents: [], standing: null, fleetProof: null }, (b) => ed.signAsync(b, seed).then(hex));
});
afterEach(async () => { await seat.drop(); });

const holding = (card: HandleCard): LarDoc => { const doc = emptyLarDoc(); writeHandleAnnounce(doc, card); return doc; };
const reading = (docs: Readonly<Record<string, LarDoc>>) => nodeNamesReading({ nexus: NEXUS, read: async (url) => docs[url] ?? null }).heldChain!;

test("N1 · N2 the book of each face lit here answers for the people it follows", async () => {
  const held = reading({ [bookUrl()]: holding(ben) });
  expect(await held(ben.nym)).toEqual(ben.chain);
  expect(await held(`handle-${"0".repeat(64)}`)).toBeNull();
  const second = (await seat.holder.faceStanding({ ordinal: 1 }))!.custodyId;
  await seat.holder.lockFace(second);
  expect(await held(ben.nym)).toBeNull();
  await seat.holder.unlockFace({ custodyId: second }, [{ kind: "passphrase", passphrase: "fixture-custody-passphrase" }]);
  expect(await held(ben.nym)).toEqual(ben.chain);
});

test("N3 a board this house holds answers with no follow", async () => {
  expect(await reading({ [whoBoardDocUrl(NEXUS)]: holding(ben) })(ben.nym)).toEqual(ben.chain);
});

test("N4 a book that will not open throws", async () => {
  await expect(nodeNamesReading({ nexus: NEXUS, read: async (url) => { if (url === bookUrl()) throw new Error("shut"); return null; } }).heldChain!(ben.nym)).rejects.toThrow("shut");
});
