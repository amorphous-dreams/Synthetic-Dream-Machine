/**
 * nexus-seats: how a node vessel joins another person's Nexus and how a keeper seats whoever joins, over `nexus-home`.
 *
 * THE JOINER accepts carriage: the face's home at that Nexus stands and its card leaves beside the consent, in one text the person
 * hands over. The circle's name rests in the kept consent, so each later start stands the same home. The keeper's answer rests in the
 * kept admit bundle, and each start says it again before the realm's register opens.
 *
 * THE KEEPER admits: the founding face's own home holds the register, seats the card's circle there, and writes which circle stands
 * behind which contracted key. From then on one act trues the seats, whoever asks and however often: every admitted member's circle
 * reads each book on the register that this home keeps, whoever a registration names writes in it, and a member whose admit ended
 * loses both.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/nexus-seats
 */
import type { Repo } from "@lararium/mesh/automerge-repo";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { realmDocUrl, type RealmBagRegistration } from "@lararium/mesh/realm-bag";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import { landRealmMember, realmMembersFromDoc } from "@lararium/mesh/realm-members";
import { bareId } from "@lararium/keyhive/bare-id";
import { NexusCircleUnknown, admitGuest, nexusAdmissionText, nexusCardText, readNexusAdmission, readNexusCard, seatMembers, type KeeperHome, type HomeAbroad } from "@lararium/keyhive/nexus-home";
import { homesOf } from "@lararium/keyhive/repo-homes";
import { readKeptAdmitBundle } from "./admit-bundle.js";
import { readConsent, readCarriedCharters } from "./carried-set.js";
import { nexusHomeOn, standFaceOn } from "./face-keeper.js";
import { loadIdentityAnchors } from "./identity-anchors.js";
import { hearthCustodyGroup } from "./kahu-realm.js";

/** The contract-in a person carries: the signature, then the card of the home that waits at the Nexus. */
export const contractInText = (sig: string, card: string | null): string => card === null ? sig : `${sig}.${card}`;
export function readContractIn(text: string): { readonly sig: string; readonly card: string | null } {
  const [sig = "", card = null] = text.trim().split(".", 2);
  return { sig: sig.toLowerCase(), card };
}

/** Stand the acting face's home at a Nexus and answer its circle and its card; null where that Nexus founded the face's own device. */
export async function nexusCardOf(repo: Repo, handleIndex: number, nexus: string, circle: string | null): Promise<{ readonly circle: string; readonly card: string } | null> {
  const anchors = await loadIdentityAnchors(handleIndex);
  if (!anchors || anchors.deviceEdge?.hearthTrueName === nexus) return null;
  const at = (held: string | null): Promise<HomeAbroad | null> => nexusHomeOn(repo, anchors.personaGroupId, { nexus, circle: held });
  // A device that lost its home's rest founds a new circle here, and the keeper seats that one.
  const home = await at(circle).catch((error: unknown) => { if (error instanceof NexusCircleUnknown) return at(null); throw error; });
  return home && { circle: home.circle, card: nexusCardText(await home.card()) };
}

const admitted = new WeakMap<HomeAbroad, string>();
/** Stand the home a face keeps at a Nexus it consented to, and say the keeper's answer to it. Null where the face keeps none there. */
async function standNexusHome(repo: Repo, sealHome: string, group: string, nexus: string): Promise<HomeAbroad | null> {
  const circle = readConsent(sealHome, nexus)?.circle;
  if (!circle) return null;
  // Another face of this vessel gave the consent: the worn one keeps no home there.
  const home = await nexusHomeOn(repo, group, { nexus, circle }).catch((error: unknown) => { if (error instanceof NexusCircleUnknown) return null; throw error; });
  const seat = home && readKeptAdmitBundle(sealHome, nexus)?.seat;
  if (home && seat && admitted.get(home) !== seat) {
    const read = readNexusAdmission(seat);
    if (read) { await home.admitted(realmDocUrl(nexus), read); admitted.set(home, seat); }
  }
  return home;
}

/** Stand every home a face keeps at another person's Nexus, by that Nexus's name; `fault` hears of one that does not stand. */
export async function standHomesAbroad(repo: Repo, sealHome: string, group: string, fault: (nexus: string, error: unknown) => void): Promise<ReadonlyMap<string, HomeAbroad>> {
  const out = new Map<string, HomeAbroad>();
  for (const charter of readCarriedCharters(sealHome).values()) {
    const nexus = nexusAidOf(charter), home = nexus && await standNexusHome(repo, sealHome, group, nexus).catch((error: unknown) => { fault(nexus, error); return null; });
    if (nexus && home) out.set(nexus, home);
  }
  return out;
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
  for (const [nym, circle] of members) (keys.has(nym) ? here : gone).push(circle);
  const kept = booksForMembers(books).map(({ docUrl, keptBy }) => ({ url: docUrl, writers: new Set(keptBy.flatMap((name) => members.get(name.toLowerCase()) ?? [])) }));
  return await seatMembers(keeper, register, kept, here, gone);
}

/** Name each book of another person's realm to the home that waits for it there, before anybody opens it. */
export async function booksBeginAbroad(repo: Repo, home: HomeAbroad, books: Iterable<RealmBagRegistration>): Promise<void> {
  const { hives } = homesOf(repo);
  for (const { docUrl } of booksForMembers(books)) { const id = documentIdOfUrl(docUrl); if (id) await hives.begins(id, home.key); }
}
