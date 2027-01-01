/**
 * handle-acts — the acts a person takes on a public name of theirs: publish, rotate, burn, attest, and take its claim down or put it back.
 *
 * ONE RULE, EVERY VESSEL. A node, a tab and a phone each hand in their own ground (`HandleGround`): the WHO board, the
 * custody the root opens from, the sealed anchor, the store of own names. What an act does with them stands here alone.
 *
 * THE BOARD SAYS WHERE A NAME STANDS. Its settled card names the chain, the display name and the heads the next card links; the
 * local record only names which name to look for. A device that never published it derives the name from the root, so the
 * phone turns a key the lost laptop held.
 *
 * THE SEATED KEY CLIMBS WITH THE CHAIN. Each rotation seats the next rung (`seatedRung`), so an act signs under the rung the
 * chain reached, never under the first.
 *
 * THE OWNER COMES THROUGH THE DOOR (`readFaceOwner`): the selected face's sealed anchor over its verified persona chain. The
 * owner's head also proves the chain's later steps. A self-burn or an attestation of a name that never turned needs no owner,
 * so an unreachable persona board stops neither.
 *
 * THE ROOT SEED LEAVES EACH ACT ZEROED, whether the act lands, refuses or fails while it opens.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/handle-card · lar:///ha.ka.ba/lararium/mesh/identity-classes
 */
import type { DocHandle } from "@automerge/automerge-repo";
import * as ed25519 from "@noble/ed25519";
import type { LarDoc } from "./base-doc.js";
import { ownerKeysOfChain, readNameCards, type NameReading, type OwnersRead, type StandingName } from "./board-claims.js";
import { markClaim, readClaimMark } from "./claim-edge.js";
import { hex, hexToBytes } from "./crypto.js";
import { ed25519SignerFromSeed } from "./ed25519-door.js";
import { landEdgeKapae, writeEdgeKapae, type EdgeKapae } from "./edge-kapae.js";
import type { FaceAnchor } from "./face-anchor.js";
import { readFaceOwner, type FaceOwner } from "./face-reading.js";
import { readHandleAnnounces } from "./handle-announce.js";
import { signHandleCard, type HandleCard } from "./handle-card.js";
import { attestUnderHead, normalizeHandleClaim, type HandleAttestation, type HandleClaim, type HandleKelEvent, type OwnerHeadResolver } from "./handle-kel.js";
import { burnOwnHandle, headsThisCallerPresents, rotateOwnHandle, seatedRung } from "./handle-orchestration.js";
import { didFromVerifyingKey } from "./lar-did.js";
import { mintPersonaGlamour, publishPersonaGlamour, NAME_PLACE, NAME_RUNGS, PERSONA_GLAMOUR_CONTEXT, type OwnPublicHandleStore } from "./persona-glamour.js";
import { deriveVeiledUserKey } from "./persona-identity.js";
import type { PersonaKelEvent } from "./persona-kel.js";
import { announceToWhoFace } from "./who-face.js";

type Signer = (bytes: Uint8Array) => Promise<string>;

/** What a vessel hands in: the ground one act stands on, for one face. */
export interface HandleGround {
  readonly handleIndex: number;
  /** The Nexus whose board this ground names. */
  readonly nexus: string;
  /** The WHO board of the Nexus this name stands on. */
  readonly board: () => Promise<DocHandle<LarDoc>>;
  /** The vessel's own record of the names it published. */
  readonly names: () => Promise<OwnPublicHandleStore>;
  /** The persona's root seed, opened for this act; the act zeroes the bytes it gets. */
  readonly rootSeed: () => Promise<Uint8Array>;
  /** The selected face's sealed anchor. */
  readonly anchor: () => Promise<FaceAnchor | null>;
  /** The persona chain under a prefix, off the Nexus's persona board; null where none stands. */
  readonly ownerChain: (prefix: string) => Promise<readonly PersonaKelEvent[] | null>;
  /** A signer for a persona key that turned past the root, where this vessel holds one. */
  readonly opKeyCustody?: OpKeyCustody;
  /** Bring the written cards to rest, where the vessel owes that step. */
  readonly rest?: () => Promise<void>;
}

export type OpKeyCustody = (personaKelPrefix: string, headOpKeyDid: string) => Promise<Signer | null>;

/** The owning persona's hand: which member presents, under which key, and its signer. */
export interface OwnerHand {
  readonly ownerAuthMemberPrefix: string;
  readonly ownerAuthKeyDid:       string;
  readonly sign:                  Signer;
}

/**
 * The hand that acts on a name from above. A persona whose key never turned heads its chain with the root itself, so the root
 * seed signs. A persona whose key turned wants custody of that key; without it the hand refuses and guesses nothing.
 */
export async function ownerHandOf(opts: {
  readonly personaKelPrefix: string; readonly headOpKeyDid: string | null; readonly rootSeed: Uint8Array; readonly opKeyCustody?: OpKeyCustody;
}): Promise<{ readonly ok: true; readonly hand: OwnerHand } | { readonly ok: false; readonly reason: string }> {
  if (!opts.headOpKeyDid) return { ok: false, reason: "the persona's head key reads unreachable on this replica, so the owner stays unproven (fail-closed); a self-burn still closes the name" };
  const rootDid = `0x${hex(await ed25519.getPublicKeyAsync(opts.rootSeed))}`;
  if (opts.headOpKeyDid.toLowerCase() === rootDid.toLowerCase()) {
    return { ok: true, hand: { ownerAuthMemberPrefix: opts.personaKelPrefix, ownerAuthKeyDid: rootDid, sign: ed25519SignerFromSeed(opts.rootSeed) } };
  }
  const sign = await opts.opKeyCustody?.(opts.personaKelPrefix, opts.headOpKeyDid) ?? null;
  if (sign) return { ok: true, hand: { ownerAuthMemberPrefix: opts.personaKelPrefix, ownerAuthKeyDid: opts.headOpKeyDid, sign } };
  return { ok: false, reason: "the persona rotated its own key, and this vessel holds no custody of the current one; a self-burn still closes the name" };
}

async function readName(board: DocHandle<LarDoc>, nym: string, by: OwnersRead): Promise<NameReading> {
  const doc = board.doc() as LarDoc | undefined;
  return doc ? readNameCards(readHandleAnnounces(doc).filter((c) => c.nym === nym), by) : { reads: "unread", waits: true, why: "the WHO board reads as nothing yet" };
}

/** The claim a person read before they pressed. An act refuses where the name moved since, so nobody ends a word they never saw. */
export interface SeenClaim { readonly nym?: string; readonly word?: string }

export interface HandleActs {
  /** Show a name, or show a standing one under a new display name. Its chain stays, whatever keys it took since. */
  publish(glamour: string): Promise<HandleCard>;
  /** Seat a fresh key under the same name; the owning persona authorizes. */
  rotate(): Promise<HandleCard>;
  /** Close the name for good: by its own seated key, or from above by the owning persona. */
  burn(opts?: { readonly fromPersona?: boolean; readonly seen?: SeenClaim }): Promise<HandleCard>;
  /** Sign one structured claim under the name's current key. It writes nothing to the board. */
  attest(claim: HandleClaim): Promise<HandleAttestation>;
  /** Take the claim down on this board alone; the name lives on. False where it stood down already. */
  takeDown(seen?: SeenClaim): Promise<boolean>;
  /** Put a claim back that this name took down. False where it stood shown already. */
  putBack(seen?: SeenClaim): Promise<boolean>;
}

/** The acts over one face's ground. */
export function handleActs(ground: HandleGround): HandleActs {
  const h = ground.handleIndex;
  const refuse = (verb: string, why: string): never => { throw new Error(`[handle ${verb}] persona h${h}: ${why}`); };

  const readOwner = async (): ReturnType<typeof readFaceOwner> => {
    const anchor = await ground.anchor();
    return readFaceOwner(anchor ? await ground.ownerChain(anchor.personaKelPrefix) : null, anchor);
  };
  const headsOf = (owner: FaceOwner | null): OwnerHeadResolver | undefined =>
    owner ? headsThisCallerPresents({ memberPrefix: owner.personaKelPrefix, keyDid: owner.headOpKeyDid }) : undefined;

  /** What this vessel can weigh an owner's acts against: its own persona's head, and the keys that persona ever seated. */
  const readingBy = (owner: FaceOwner | null): OwnersRead => {
    const heads = headsOf(owner);
    return owner && heads ? { heads, owners: async (prefix) => prefix === owner.personaKelPrefix ? ownerKeysOfChain(await ground.ownerChain(prefix)) : null } : {};
  };

  const ownersIn = ({ owners }: OwnersRead): Pick<OwnersRead, "owners"> => owners ? { owners } : {};

  /** The key seated at the chain's rung; `holds` says whether the chain's head names it. */
  const seatedKey = async (seed: Uint8Array, base: number, chain: readonly HandleKelEvent[]): Promise<{ readonly sign: Signer; readonly holds: boolean }> => {
    const key = await deriveVeiledUserKey(seed, NAME_PLACE, seatedRung(chain, base));
    return { sign: ed25519SignerFromSeed(hexToBytes(key.signingKey)), holds: didFromVerifyingKey(key.verifyingKey).toLowerCase() === chain.at(-1)!.handleKeyDid.toLowerCase() };
  };
  const FOREIGN = "this root derives another key than the one the name seats, so nothing gets signed";

  const withSeed = async <T>(act: (seed: Uint8Array) => Promise<T>): Promise<T> => {
    const seed = await ground.rootSeed();
    try { return await act(seed); } finally { seed.fill(0); }
  };

  /**
   * THE FACE'S NAME ON THIS BOARD: the first of its ladders that holds no buried name. A burial ends one name for good, and the face claims
   * its next at the foot of the ladder after (`NAME_RUNGS` apart), however often the ended one turned its key. Two devices that count
   * those turns apart still claim one name.
   */
  const nameHere = async (seed: Uint8Array, board: DocHandle<LarDoc>, names: OwnPublicHandleStore, ownerPersonaKelPrefix: string, by: OwnersRead) => {
    const unlinked: OwnPublicHandleStore = { ...names, load: async () => null, save: (r) => names.save(r), list: () => names.list() };
    for (let base = PERSONA_GLAMOUR_CONTEXT, buried = false; ;) {
      const { record } = await mintPersonaGlamour({ seed, handleIndex: h, glamour: "-", contextIndex: base, store: unlinked, ownerPersonaKelPrefix });
      const found = await readName(board, record.nym, by);
      if (found.reads !== "buried") return { base, found, buried, store: unlinked };
      base += NAME_RUNGS; buried = true;
    }
  };

  /** Open the standing name for one act on it. */
  const onName = <T>(verb: string, act: (on: {
    readonly board: DocHandle<LarDoc>; readonly names: OwnPublicHandleStore; readonly seed: Uint8Array; readonly base: number; readonly name: StandingName;
    readonly by: OwnersRead; readonly ownerHand: () => Promise<OwnerHand>; readonly mine: () => Promise<Signer>;
  }) => Promise<T>, seen: SeenClaim = {}): Promise<T> => withSeed(async (seed) => {
    const [board, names, read] = [await ground.board(), await ground.names(), await readOwner()];
    const owner = read.ok ? read.owner : null;
    const record = await names.load(h), by = readingBy(owner);
    // The name this device wrote down answers first, so it still closes where the owner's history stays out of reach.
    const own = record ? { base: record.contextIndex, found: await readName(board, record.nym, by), buried: false } : null;
    const { base, found, buried } = own && own.found.reads !== "buried" ? own
      : owner ? await nameHere(seed, board, names, owner.personaKelPrefix, by)
      : { base: PERSONA_GLAMOUR_CONTEXT, found: { reads: "absent" } as const, buried: own !== null };
    if (found.reads === "absent") {
      return refuse(verb, buried ? "the name lies buried, and a burial stands for good; publishing claims a new one" : record ? "the WHO board holds no card of this name; publish it here first" : "no published face stands here; publish one first");
    }
    if (found.reads === "buried") return refuse(verb, "the name lies buried, and a burial stands for good");
    if (found.reads === "unread") return refuse(verb, `${found.why}${read.ok ? "" : `; ${read.reason}`}`);
    const { name } = found;
    if ((seen.nym !== undefined && seen.nym.toLowerCase() !== name.nym.toLowerCase()) || (seen.word !== undefined && seen.word !== name.glamour)) {
      return refuse(verb, `this name reads "${name.glamour}" now, and the press named ${seen.word === undefined ? "another claim" : `"${seen.word}"`}; nothing moved`);
    }
    return act({
      board, names, seed, base, name, by,
      ownerHand: async () => {
        if (!read.ok) return refuse(verb, read.reason);
        const hand = await ownerHandOf({ personaKelPrefix: read.owner.personaKelPrefix, headOpKeyDid: read.owner.headOpKeyDid, rootSeed: seed, ...(ground.opKeyCustody ? { opKeyCustody: ground.opKeyCustody } : {}) });
        return hand.ok ? hand.hand : refuse(verb, hand.reason);
      },
      mine: async () => { const key = await seatedKey(seed, base, name.chain); return key.holds ? key.sign : refuse(verb, FOREIGN); },
    });
  });

  const cardOver = (name: StandingName, chain: readonly HandleKelEvent[], sign: Signer): Promise<HandleCard> =>
    signHandleCard({ nym: name.nym, chain: [...chain], glamour: name.glamour, parents: [...name.heads], standing: null, fleetProof: null }, sign);
  const kept = async (names: OwnPublicHandleStore, base: number, card: HandleCard): Promise<HandleCard> => {
    await names.save({ handleIndex: h, contextIndex: base, nym: card.nym, glamour: card.glamour, heads: [card.actCid] });
    await ground.rest?.();
    return card;
  };

  const markOf = (on: { readonly board: DocHandle<LarDoc>; readonly name: StandingName }) =>
    readClaimMark(on.board.doc() as LarDoc | undefined, ground.nexus, on.name.nym, on.name.chain.at(-1)!.handleKeyDid);
  const mark = (verb: string, down: boolean, seen?: SeenClaim): Promise<boolean> => onName(verb, async (on) => {
    const stands = await markOf(on);
    if (stands.down === down) return false;
    const act = await markClaim({ nexus: ground.nexus, nym: on.name.nym, down, after: stands.heads, seatedKey: on.name.chain.at(-1)!.handleKeyDid, sign: await on.mine() });
    await landEdgeKapae(on.board, [act]);
    await ground.rest?.();
    return true;
  }, seen);

  return {
    publish: async (glamour) => {
      const read = await readOwner();
      if (!read.ok) return refuse("publish", read.reason);
      return withSeed(async (seed) => {
        const [board, names] = [await ground.board(), await ground.names()];
        const { base, found, store } = await nameHere(seed, board, names, read.owner.personaKelPrefix, readingBy(read.owner));
        // The board alone names the cards a new one links: a first card on this board links none, whatever another board holds.
        const first = { seed, handleIndex: h, glamour, contextIndex: base, ownerPersonaKelPrefix: read.owner.personaKelPrefix, store };
        if (found.reads === "absent") { const card = await publishPersonaGlamour({ ...first, board }); await ground.rest?.(); return card; }
        const name = found.reads === "standing" ? found.name : found.parted ?? refuse("publish", found.why);
        const key = await seatedKey(seed, base, name.chain);
        if (!key.holds) return refuse("publish", FOREIGN);
        const card = await cardOver({ ...name, glamour: (await mintPersonaGlamour(first)).record.glamour }, name.chain, key.sign);
        await announceToWhoFace(board, card);
        return kept(names, base, card);
      });
    },

    takeDown: (seen) => mark("take down", true, seen),
    putBack: (seen) => mark("put back", false, seen),

    rotate: () => onName("rotate", async (on) => {
      const hand = await on.ownerHand();
      // The fresh key raises a standing marker again, in the card's own write, so no reader sees the claim return.
      const { down } = await markOf(on);
      let carried: EdgeKapae | null = null;
      const turned = await rotateOwnHandle({
        board: on.board, nym: on.name.nym, expectedHeadCid: on.name.chain.at(-1)!.eventCid,
        seed: on.seed, handleIndex: h, contextBase: on.base,
        ownerAuthMemberPrefix: hand.ownerAuthMemberPrefix, ownerHeadOpKeyDid: hand.ownerAuthKeyDid, sign: hand.sign, ...ownersIn(on.by),
        buildCard: async (_event, chain, fresh) => {   // the fresh key certifies the renewed card
          if (down) carried = await markClaim({ nexus: ground.nexus, nym: on.name.nym, down: true, after: [], seatedKey: chain.at(-1)!.handleKeyDid, sign: fresh });
          return cardOver(on.name, chain, fresh);
        },
        alongside: (draft) => { if (carried) writeEdgeKapae(draft, carried); },
      });
      return turned.ok ? kept(on.names, on.base, turned.card) : refuse("rotate", turned.reason);
    }),

    burn: (opts = {}) => onName("burn", async (on) => {
      const hand = opts.fromPersona ? { ownerBurn: await on.ownerHand() } : { sign: await on.mine(), ...(on.by.heads ? { ownerHeadResolver: on.by.heads } : {}) };
      const buried = await burnOwnHandle({
        board: on.board, nym: on.name.nym, expectedHeadCid: on.name.chain.at(-1)!.eventCid, ...hand, ...ownersIn(on.by),
        // A reader refuses a buried chain ahead of the card's signature, so the seated key signs whoever buried the name.
        buildCard: async (_event, chain) => cardOver(on.name, chain, (await seatedKey(on.seed, on.base, on.name.chain)).sign),
      });
      return buried.ok ? kept(on.names, on.base, buried.card) : refuse("burn", buried.reason);
    }, opts.seen),

    attest: async (claim) => {
      if (!normalizeHandleClaim(claim)) return refuse("attest", "the claim does not read as a structured edge; name a known surface and its subject");
      return onName("attest", async (on) => attestUnderHead(on.name.chain, claim, await on.mine()));
    },
  };
}
