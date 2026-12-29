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
 * THE KEEPER admits: the founding face's own home holds the register, seats the card's circle there, and writes which circle stands
 * behind which contracted key. From then on one act trues the seats, whoever asks and however often: every admitted member's circle
 * reads each book on the register that this home keeps, whoever a registration names writes in it, and a member whose admit ended
 * loses both.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/nexus-seats
 */
import { readFileSync } from "node:fs";
import type { Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { realmDocUrl, type RealmBagRegistration } from "@lararium/mesh/realm-bag";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { NOWHERE_ABROAD, facesAbroad, sayWayAbroad, type FaceAbroad } from "@lararium/mesh/face-abroad";
import { landOn } from "@lararium/mesh/land-on";
import { landRealmMember, realmMembersFromDoc } from "@lararium/mesh/realm-members";
import { bareId } from "@lararium/keyhive/bare-id";
import { hearNewsAbroad, seatSiblingsAbroad, standSeatAbroad, type AbroadPorts } from "@lararium/keyhive/face-abroad-seats";
import { NexusSeatWaits, admitGuest, nexusAdmissionText, nexusCardText, readNexusAdmission, readNexusCard, seatMembers, type KeeperHome, type HomeAbroad } from "@lararium/keyhive/nexus-home";
import { faceLitOn, homesOf } from "@lararium/keyhive/repo-homes";
import { readAdmitBundleText, readKeptAdmitBundle, takeAdmitBundle } from "./admit-bundle.js";
import { CarriedCharterError, charterHomeFor, importCarriedCharter, primaryNexusAid, readConsent, readConsentText, writeConsent, type CarriageConsent } from "./carried-set.js";
import { faceOfGroup } from "./dial-presentation.js";
import { faceDevicesRecord } from "./face-devices-record.js";
import { faceKeyOf, nexusHomeOn, standFaceOn } from "./face-keeper.js";
import { listAnchoredPersonas, loadIdentityAnchors } from "./identity-anchors.js";
import { hearthCustodyGroup } from "./kahu-realm.js";
import { nexusCharterDocPath } from "./nexus-doc.js";
import { heldNexusLeaves } from "./nexus-leaf.js";
import { loadPersonaGroupRootVerifyingKey } from "./node-vessel-identity.js";
import { answerPassesAbroad, holdPassAbroad } from "./pass-abroad.js";
import type { WardCredential } from "./ward-credential.js";

/** The contract-in a person carries: the signature, then the card of the home that waits at the Nexus. */
export const contractInText = (sig: string, card: string | null): string => card === null ? sig : `${sig}.${card}`;
export function readContractIn(text: string): { readonly sig: string; readonly card: string | null } {
  const [sig = "", card = null] = text.trim().split(".", 2);
  return { sig: sig.toLowerCase(), card };
}

export interface FaceWays { all(): ReadonlyMap<string, FaceAbroad>; at(nexus: string): AbroadPorts }
/** The ways a lit face's record names, each with the ports its seats act through. `device` names this device's key in the face. */
export async function faceWays(repo: Repo, group: string, device: string): Promise<FaceWays> {
  const handle = await faceDevicesRecord(repo, group), all = (): ReadonlyMap<string, FaceAbroad> => facesAbroad(handle.doc());
  const say = async (write: (draft: LarDoc) => void): Promise<void> => { await landOn(handle, write); await repo.flush([handle.documentId]); };
  return { all, at: (nexus) => ({
    nexus, device, record: { read: () => all().get(nexus) ?? NOWHERE_ABROAD, say },
    mine: async () => new Set((await homesOf(repo).hives.face(device)?.hive.seats(group))?.keys()),
    stand: (circle) => nexusHomeOn(repo, group, { nexus, circle }),
  }) };
}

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
  const said = consent === null ? null : readConsentText(consent), kept = readKeptAdmitBundle(sealHome, nexus), text = kept && JSON.stringify(kept);
  if (!said || !(await heldNexusLeaves(nexus)).some(({ verifyingKey }) => verifyingKey === said.nym)) return;
  if (readConsent(sealHome, nexus) === null) writeConsent(sealHome, nexus, said);
  if (admit !== null && admit !== text) await takeAdmitBundle({ sealHome, raw: admit });
  else if (admit === null && text && kept.admit.nym.toLowerCase() === said.nym) await record.say((draft) => { sayWayAbroad(draft, nexus, { admit: text }); });
}

const admitted = new WeakMap<HomeAbroad, string>(), open = new WeakSet<HomeAbroad>();
/** Whether that Nexus's realm opens here: null where no keeper answered this home, false while a sibling's key still travels. */
export const opensAbroad = (home: HomeAbroad | undefined): boolean | null => home !== undefined && admitted.has(home) ? open.has(home) : null;

const waits = (error: unknown): null => { if (error instanceof NexusSeatWaits) return null; throw error; };
/**
 * True the face's homes at other people's Nexuses, as its record names them: each stands, seats the siblings that wait, and hears the
 * keeper's answer. It says only what differs, so any run may follow any other. `fault` hears of one
 * that does not stand, `opened` of each whose realm opens from now on.
 */
export async function standHomesAbroad(repo: Repo, sealHome: string, group: string, fault: (nexus: string, error: unknown) => void, opened: () => void): Promise<ReadonlyMap<string, HomeAbroad>> {
  const out = new Map<string, HomeAbroad>(), worn = await standFaceOn(repo, group);
  if (worn === null) return out;
  const ways = await faceWays(repo, group, worn.key), own = primaryNexusAid(sealHome), face = await faceOfGroup(group);
  for (const nexus of ways.all().keys()) {
    if (nexus === own) continue;
    try {
      const ports = ways.at(nexus);
      await keepWay(sealHome, face, group, ports);
      const home = await standSeatAbroad(ports).catch(waits);
      if (!home) continue;
      await hearNewsAbroad(ports, home.hive); await home.backend.news();
      await seatSiblingsAbroad(ports, home);
      const { admit } = ports.record.read(), seat = admit === null ? undefined : readAdmitBundleText(admit)?.seat, read = seat === undefined || admitted.get(home) === seat ? null : readNexusAdmission(seat);
      if (read) { if (!admitted.has(home)) void home.opens.then(() => { open.add(home); opened(); }); await home.admitted(realmDocUrl(nexus), read); admitted.set(home, seat!); }
      out.set(nexus, home);
    } catch (error) { fault(nexus, error); }
  }
  return out;
}

/** Answer every device of this face that waits for a pass, by the route a person's own act carries. Without one, a waiting ask refuses `ward-needs-fresh-unlock`. */
export async function passSiblings(repo: Repo, group: string, device: string, ward: WardCredential | undefined): Promise<number> {
  const face = await faceOfGroup(group), ways = await faceWays(repo, group, device);
  let answered = 0;
  if (face !== null) for (const nexus of ways.all().keys()) answered += await answerPassesAbroad(face, group, ways.at(nexus), ward);
  return answered;
}

/** Stand the acting face's home at a Nexus, say in its record where it goes, and answer the home's card; null where that Nexus founded the face's own device. */
export async function nexusCardOf(repo: Repo, sealHome: string, handleIndex: number, nexus: string, consent: CarriageConsent): Promise<string | null> {
  const anchors = await loadIdentityAnchors(handleIndex), charterHome = charterHomeFor(sealHome, nexus);
  if (!anchors || !charterHome || anchors.deviceEdge?.hearthTrueName === nexus) return null;
  const group = anchors.personaGroupId, worn = await standFaceOn(repo, group);
  if (!worn) return null;
  const ports = (await faceWays(repo, group, worn.key)).at(nexus), home = await standSeatAbroad(ports, { cardKey: anchors.circle?.key });
  if (!home) return null;
  const charter = readFileSync(nexusCharterDocPath(charterHome), "utf8");
  await ports.record.say((draft) => { sayWayAbroad(draft, nexus, { charter, consent: JSON.stringify(consent) }); });
  return nexusCardText(await home.card());
}

/** Say the admit this vessel just took in the record of the face it answers, so that face's other devices hear the keeper too. */
export async function sayAdmitAbroad(repo: Repo, sealHome: string, nexus: string): Promise<void> {
  const kept = readKeptAdmitBundle(sealHome, nexus);
  if (!kept) return;
  for (const index of await listAnchoredPersonas()) {
    const group = (await loadIdentityAnchors(index))?.personaGroupId, key = group && await faceKeyOf(group);
    if (!group || !key || !await faceLitOn(repo, key)) continue;
    const { record } = (await faceWays(repo, group, key)).at(nexus), { consent } = record.read();
    if (consent !== null && readConsentText(consent)?.nym === kept.admit.nym.toLowerCase()) await record.say((draft) => { sayWayAbroad(draft, nexus, { admit: JSON.stringify(kept) }); });
  }
}

/** The founding face's home as the keeper of this hearth's register; null where the face stands dark. */
async function keeperOf(repo: Repo): Promise<KeeperHome | null> {
  const group = await hearthCustodyGroup(), atom = group === null ? null : await standFaceOn(repo, group);
  if (!atom) return null;
  const homes = homesOf(repo), home = await homes.standing(atom.key);
  return home && { hive: home.hive, backend: home.backend, circle: bareId(group!), begins: (id) => homes.hives.begins(id, atom.key) };
}

/** Seat a joiner's circle on the register and answer what the admit bundle carries home. */
export async function seatJoiner(repo: Repo, nexus: string, nym: string, cardText: string): Promise<string> {
  const card = readNexusCard(cardText);
  if (!card) throw new Error("nexus-card-malformed: the card behind the contract-in does not read; ask for the whole text accept-carriage printed");
  const keeper = await keeperOf(repo);
  if (!keeper) throw new Error("hive-dark: the founding face stands dark, so nobody here can seat a member on the register");
  const register = realmDocUrl(nexus), doc = await materializeSharedLarDoc(repo, register, "realm");
  const admission = await admitGuest(keeper, register, card);
  await landRealmMember(doc, nexus, nym, card.circle);
  return nexusAdmissionText(admission);
}

/** The books a realm opens to whoever joins it. The house's own live canon stays with the Kahu: a member reads its published floor. */
export const booksForMembers = <T extends Pick<RealmBagRegistration, "bagUri">>(books: Iterable<T>): T[] => [...books].filter(({ bagUri }) => !isHouseCanonBag(bagUri));

/** True every member's seats on the books this hearth keeps: `admittedKeys` names whoever the members' board admits now. */
export async function trueMemberSeats(repo: Repo, nexus: string, books: Iterable<RealmBagRegistration>, admittedKeys: () => Promise<readonly string[]>): Promise<boolean> {
  const register = realmDocUrl(nexus), members = realmMembersFromDoc((await materializeSharedLarDoc(repo, register, "realm")).doc());
  if (members.size === 0) return false;
  const keeper = await keeperOf(repo);
  if (!keeper) return false;
  const keys = new Set(await admittedKeys()), here: string[] = [], gone: string[] = [];
  for (const [nym, circles] of members) (keys.has(nym) ? here : gone).push(...circles);
  const kept = booksForMembers(books).map(({ docUrl, keptBy }) => ({ url: docUrl, writers: new Set(keptBy.flatMap((name) => members.get(name.toLowerCase()) ?? [])) }));
  return await seatMembers(keeper, register, kept, here, gone);
}

/** Name each book of another person's realm to the home that waits for it there, before anybody opens it. */
export async function booksBeginAbroad(home: HomeAbroad, books: Iterable<RealmBagRegistration>): Promise<void> {
  for (const { docUrl } of booksForMembers(books)) if (documentIdOfUrl(docUrl)) await home.keeps(docUrl);
}
