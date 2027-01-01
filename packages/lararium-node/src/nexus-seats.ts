/**
 * nexus-seats: how a node vessel joins another person's Nexus and how a keeper seats whoever joins, over `nexus-home`.
 *
 * THE JOINER accepts carriage: the face's home at that Nexus stands and its card leaves beside the consent, in one text the person
 * hands over. Where the face went, its circle there and the keeper's answer rest in the face's own record (`face-abroad`), so each
 * later start stands the same home, and each other device of the face stands one too.
 *
 * THE JOINER'S OTHER DEVICES need no hand. Each opens its home there, says its card in that record and waits. Any device that sits in
 * the circle seats each device that still sits in the face's first circle, and says the news beside it. Two devices that each
 * accepted while apart founded a circle each: once they meet, both sit in both, and the first by name speaks for the face.
 *
 * THE KEEPER admits: where the joiner's key signed for the card's circle, its home at that Nexus holds a lock on the register, seats
 * that circle there, and writes the signed word that it stands behind that key. The hearth that founded a Nexus alone keeps it from the founding face's own home; each of
 * several founders keeps it from the home that same face holds at that Nexus.
 *
 * THE HEARTH THAT MADE A BOOK KEEPS ITS SEATS, whoever founded the Nexus. One act trues them, on every hearth alike and however
 * often: each admitted member's circle reads each book this home holds, whoever a registration names writes in it, and a member whose
 * admit ended loses both. So two founders never have to agree on one keeper, and neither has to stay awake for the other's books.
 *
 * A BOOK GOES TO THE HOME THAT SHOWS IT. Shared at a Nexus where the face keeps a second home, it leaves the first home for that one
 * and gets sealed there afresh, so nobody at that Nexus meets the first home's key.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/nexus-seats
 */
import { foundingPlaceOf, readFaceIndexSync } from "./face-index.js";
import { larIdentityDir } from "./vessel-paths.js";
import { readFileSync } from "node:fs";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { sayWayAbroad } from "@lararium/mesh/face-abroad";
import { admittedKeyOf } from "@lararium/mesh/nexus-key-line";
import { foundingRoster, nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import { realmDocUrl } from "@lararium/mesh/realm-bag";
import { landRealmMember } from "@lararium/mesh/realm-members";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { bareId } from "@lararium/keyhive/bare-id";
import { standSeatAbroad, type AbroadPorts } from "@lararium/keyhive/face-abroad-seats";
import { faceWays as waysOf, goAbroad, trueHomesAbroad, type FaceWays } from "@lararium/keyhive/face-ways";
import { admitGuest, nexusAdmissionText, type HomeAbroad, type KeeperHome } from "@lararium/keyhive/nexus-home";
import { UNSIGNED_CARD, cardOfKey, readConsentText, type CarriageConsent } from "@lararium/keyhive/nexus-papers";
import { faceLitOn, homesOf, homesStand } from "@lararium/keyhive/repo-homes";
import { readKeptAdmitBundle, takeAdmitBundle } from "./admit-bundle.js";
import { CarriedCharterError, charterHomeFor, importCarriedCharter, primaryNexusAid, readConsent, readKeyLine, writeConsent } from "./carried-set.js";
import { CustodyLocked } from "./custody-holder.js";
import { faceOfGroup } from "./dial-presentation.js";
import { faceKeyOf, nexusHomeOn, standFaceOn } from "./face-keeper.js";
import { listAnchoredPersonas, loadIdentityAnchors } from "./identity-anchors.js";
import { hearthCustodyGroup } from "./kahu-realm.js";
import { heldSeatSigners } from "./held-quorum.js";
import { nexusCharterDocPath, readNexusDoc } from "./nexus-doc.js";
import { heldNexusLeaves } from "./nexus-leaf.js";
import { loadPersonaGroupRootVerifyingKey } from "./node-vessel-identity.js";
import { answerPassesAbroad, holdPassAbroad } from "./pass-abroad.js";
import type { WardCredential } from "./ward-credential.js";

/**
 * Keep on this vessel what the face's record says of its way to a Nexus. A device that holds the consent's own key keeps the consent and
 * the admit; one that holds no root asks for a pass, and keeps the admit once it has one (`pass-abroad`).
 */
async function keepWay(sealHome: string, face: number | null, group: string, ports: AbroadPorts): Promise<void> {
  const { nexus, record } = ports, { charter, consent, admit } = record.read(), home = charterHomeFor(sealHome, nexus);
  if (charter !== null && (home === null || readFileSync(nexusCharterDocPath(home), "utf8") !== charter)) {
    try { importCarriedCharter(sealHome, charter); } catch (error) { if (home === null || !(error instanceof CarriedCharterError)) throw error; }   // the held one moved on past it
  }
  if (face !== null && await loadPersonaGroupRootVerifyingKey(face) === undefined) return await holdPassAbroad(sealHome, face, group, ports);
  const said = consent === null ? null : readConsentText(consent);
  if (!said || !(await heldNexusLeaves(nexus)).some(({ verifyingKey }) => verifyingKey === said.nym)) return;
  if (readConsent(sealHome, nexus) === null) writeConsent(sealHome, nexus, said);
  const kept = readKeptAdmitBundle(sealHome, nexus, said.nym), text = kept && JSON.stringify(kept);
  if (admit !== null && admit !== text) await takeAdmitBundle({ sealHome, raw: admit });
  else if (admit === null && text) await record.say((draft) => { sayWayAbroad(draft, nexus, { admit: text }); });
}

/** The ways of a face lit on this vessel (`@lararium/keyhive/face-ways`). */
export const faceWays = (repo: Repo, group: string, device: string): Promise<FaceWays> => waysOf(repo, { nexusHome: nexusHomeOn }, group, device);

/** True the worn face's homes at other people's Nexuses, keeping on this vessel's disk what each way brings. */
export async function standHomesAbroad(repo: Repo, sealHome: string, group: string, fault: (nexus: string, error: unknown) => void, opened: () => void): Promise<ReadonlyMap<string, HomeAbroad>> {
  const worn = await standFaceOn(repo, group);
  if (worn === null) return new Map();
  const face = await faceOfGroup(group);
  return await trueHomesAbroad({ ways: await faceWays(repo, group, worn.key), own: primaryNexusAid(sealHome), keep: (ports) => keepWay(sealHome, face, group, ports), fault, opened });
}

/** Answer every device of this face that waits for a pass, by the route a person's own act carries. Without one, a waiting ask refuses `ward-needs-fresh-unlock`. */
export async function passSiblings(repo: Repo, group: string, device: string, ward: WardCredential | undefined): Promise<number> {
  const face = await faceOfGroup(group), ways = await faceWays(repo, group, device);
  let answered = 0;
  if (face !== null) for (const nexus of ways.all().keys()) answered += await answerPassesAbroad(face, group, ways.at(nexus), ward);
  return answered;
}

/** Stand the acting face's home at a Nexus, say in its record where it goes, and answer the home's card; null where that Nexus founded the face's own device. */
export async function nexusCardOf(repo: Repo, sealHome: string, handleIndex: number, nexus: string, consent: CarriageConsent, signs: (circle: string) => Promise<string>): Promise<string | null> {
  const anchors = await loadIdentityAnchors(handleIndex), charterHome = charterHomeFor(sealHome, nexus);
  if (!anchors || !charterHome || anchors.deviceEdge?.hearthTrueName === nexus) return null;
  const group = anchors.personaGroupId, worn = await standFaceOn(repo, group);
  if (!worn) return null;
  return await goAbroad((await faceWays(repo, group, worn.key)).at(nexus), { charter: readFileSync(nexusCharterDocPath(charterHome), "utf8"), consent, signs, cardKey: anchors.circle?.key });
}

/** Say the admit this vessel just took in the record of the face it answers, so that face's other devices hear the keeper too. */
export async function sayAdmitAbroad(repo: Repo, sealHome: string, nexus: string): Promise<void> {
  for (const index of await listAnchoredPersonas()) {
    const group = (await loadIdentityAnchors(index))?.personaGroupId, key = group && await faceKeyOf(group);
    if (!group || !key || !await faceLitOn(repo, key)) continue;
    const { record } = (await faceWays(repo, group, key)).at(nexus), { consent } = record.read();
    const nym = consent === null ? undefined : readConsentText(consent)?.nym, kept = nym === undefined ? null : readKeptAdmitBundle(sealHome, nexus, nym);
    if (kept) await record.say((draft) => { sayWayAbroad(draft, nexus, { admit: JSON.stringify(kept) }); });
  }
}

/** The founding face's own home, which keeps the Nexus this hearth founded alone; null where the face stands dark. */
export async function foundingHome(repo: Repo): Promise<KeeperHome | null> {
  const group = await hearthCustodyGroup(), atom = group === null ? null : await standFaceOn(repo, group);
  if (!atom) return null;
  const homes = homesOf(repo), home = await homes.standing(atom.key);
  return home && { hive: home.hive, backend: home.backend, circle: bareId(group!), begins: (id) => homes.hives.begins(id, atom.key) };
}
/**
 * The keys one face of this vessel answers to at a Nexus, out of its own custody: each it holds there, the one the Nexus admitted before a
 * hand-over, and the one its consent names, which a device that holds no root reads in the face's record. A locked custody names what the
 * record says alone.
 */
export async function faceNames(repo: Repo, sealHome: string, nexus: string, group: string | null): Promise<readonly string[]> {
  if (group === null) return [];
  const unlessLocked = <T>(read: Promise<T>): Promise<T | null> => read.catch((fault: unknown) => { if (fault instanceof CustodyLocked) return null; throw fault; });
  const face = await unlessLocked(faceOfGroup(group)), key = await unlessLocked(faceKeyOf(group));
  const consent = key && (await faceWays(repo, group, key)).at(nexus).record.read().consent, consented = consent ? readConsentText(consent) : null;
  return [...new Set([...consented ? [consented.nym] : [], ...face === null ? [] : await unlessLocked(keysOfFace(sealHome, nexus, face)) ?? []])];
}
/** Each key a face holds at a Nexus, beside the one that Nexus admitted before the face handed its key on. */
export async function keysOfFace(sealHome: string, nexus: string, face: number): Promise<readonly string[]> {
  const carried = readKeyLine(sealHome, nexus), held = (await heldNexusLeaves(nexus)).flatMap((leaf) => { leaf.seed.fill(0); return leaf.handleIndex === face ? [leaf.verifyingKey.toLowerCase()] : []; });
  return [...new Set(held.flatMap((key) => [key, admittedKeyOf({ nexus, key, carried }) ?? key]))];
}
/**
 * The home this hearth keeps at a Nexus several hearths founded: its founding face's, as at the Nexus it founded alone. It goes there now,
 * unless somebody only looks (null). Another face that went there as a member keeps a home of its own, and no act of the founder's goes
 * through it: whoever reads at that gate could join the two faces. A founding face that stands dark may keep the boards, so a look refuses
 * `hive-dark`; an act lights it, and refuses where it stays locked.
 */
async function sharedHome(repo: Repo, nexus: string, looks = false): Promise<HomeAbroad | null> {
  const dark = (): never => { throw new VerbRefusal("hive-dark", "hive-dark: this hearth's founding face stands dark, and it keeps the boards the hearth holds at this Nexus, so they open to nobody here; unlock it (`lares wear`)"); };
  const anchors = await loadIdentityAnchors(foundingPlaceOf(readFaceIndexSync(larIdentityDir()))).catch((fault: unknown) => { if (fault instanceof CustodyLocked) return dark(); throw fault; });
  const group = anchors?.personaGroupId, key = group && await faceKeyOf(group);
  if (!group || !key) return null;
  if (!(looks ? await faceLitOn(repo, key) : await standFaceOn(repo, group))) dark();
  const ports = (await faceWays(repo, group, key)).at(nexus);
  if (ports.record.read().circles.size > 0) return await standSeatAbroad(ports);
  return looks ? null : await standSeatAbroad(ports, { cardKey: anchors.circle?.key });
}

/**
 * The Repo that keeps a Nexus's boards for this hearth's own quorum acts. A Nexus it founded alone keeps them at the place. At one several
 * hearths founded they rest in the home its founding face keeps there, whichever face stands worn, and that home stands BEFORE the first act: an
 * act laid on the place's copy would vanish from every read once the home stood. Whoever only `looks` stands no home, and a dark
 * founding face refuses a look and an act alike, since the place's empty copy would answer in their stead.
 */
export async function quorumBoards(repo: Repo, sealHome: string, charterHome: string, looks = false): Promise<Repo> {
  const doc = charterHome === sealHome ? null : readNexusDoc(charterHome), nexus = nexusAidOf(doc);
  if (nexus === null || !homesStand(repo) || heldSeatSigners(foundingRoster(doc)).length === 0) return repo;
  const home = await sharedHome(repo, nexus, looks);
  if (!home && !looks) throw new VerbRefusal("hive-dark", "hive-dark: this vessel keeps no founding face that can hold the boards at this Nexus; unlock it (`lares wear`)");
  return home?.repo ?? repo;
}

/** Seat a joiner's circle on the register and answer what the admit bundle carries home. */
export async function seatJoiner(repo: Repo, sealHome: string, nexus: string, nym: string, cardText: string): Promise<string> {
  const card = cardOfKey(cardText, nexus, nym);
  if (!card) throw new Error(UNSIGNED_CARD);
  const register = realmDocUrl(nexus), shared = nexus === primaryNexusAid(sealHome) ? null : await sharedHome(repo, nexus);
  await shared?.keepsRegister(register);
  const keeper = shared ?? (nexus === primaryNexusAid(sealHome) ? await foundingHome(repo) : null);
  if (!keeper) throw new Error("hive-dark: the founding face stands dark, so nobody here can seat a member on the register");
  const doc = await materializeSharedLarDoc(shared?.repo ?? repo, register, "realm");
  const admission = await admitGuest(keeper, register, card);
  await landRealmMember(doc, { nexus, nym, circle: card.circle }, card.sig);
  return nexusAdmissionText(admission);
}
