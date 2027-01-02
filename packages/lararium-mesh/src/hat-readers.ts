/**
 * hat-readers — EACH LIT HAT READS ITS OWN RECORDS at the gates, and boots its own islands with its own approvals.
 *
 * Several faces stand lit at once, and one of them holds the seat. A gate that read the seated hat alone would meet a second
 * device of another lit face as a stranger, and an island of that face would load what the seated face approved. So:
 *
 *   · `hatGateReaders` gathers every lit hat's join records and root holdings, and keeps what a gate learned of a withdrawal in
 *     the book of the hat whose face key the scope names;
 *   · `hatPromoteWiring` stands one hat's promote wiring over that hat's own board, stores and layers;
 *   · `hatPromotes` holds those wirings by group and answers each island by the hat its id names (`<key-id>@<slug>`). A wiki every face
 *     shares, the herm first, names none: it boots what any lit face's person approved, and holds back what any of them set aside.
 *
 * The node and the browser load this one module, and hand in their stores. DAM: no clock, no IO of its own.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import type { FaceScope } from "./face-proof-subjects.js";
import type { GateWithdrawalMemory } from "./face-gate.js";
import type { LitHat, LitHats } from "./lit-hat.js";
import type { PromoteFace } from "./promote-board.js";
import { promoteWiring } from "./promote-wiring.js";
import { WARD_WITNESS_CLOSED } from "./ward-cosign-gate.js";
import { hatOfWikiId, hatSlugOf, hatWikiId, isPlaceWiki } from "./wiki-recipe.js";

/** Every hat lit and proved, the seated one first. A hat named by custody alone answers no gate. */
export function provedHats(hats: Pick<LitHats, "all" | "worn">): readonly LitHat[] {
  const seated = hats.worn();
  return hats.all().filter((hat) => hat.proof !== null || hat.session !== null).sort((a, b) => Number(b === seated) - Number(a === seated));
}

export interface HatGateReaders<R, H> {
  readonly records:      () => Promise<readonly R[]>;
  readonly rootHoldings: () => Promise<readonly H[]>;
}

/** What the gates' rings read, over every lit hat. */
export function hatGateReaders<R, H>(ports: {
  readonly hats: Pick<LitHats, "all" | "worn">;
  readonly record: (hat: LitHat) => Promise<R | null>;
  readonly holdings: (hats: readonly LitHat[]) => Promise<readonly H[]>;
}): HatGateReaders<R, H> {
  return {
    records: async () => (await Promise.all(provedHats(ports.hats).map((hat) => ports.record(hat)))).flatMap((record) => (record === null ? [] : [record])),
    rootHoldings: async () => { const lit = provedHats(ports.hats); return lit.length === 0 ? [] : ports.holdings(lit); },
  };
}

/**
 * The gates' withdrawal memory, each scope in its own hat's book. `ownerOf` names the group a scope's face key speaks for; a scope no
 * lit hat owns rests with the seated hat, and where none stands with the book `floor` names.
 */
export function hatWithdrawals(ports: {
  readonly hats: Pick<LitHats, "of" | "worn">;
  readonly ownerOf: (scope: FaceScope) => Promise<string | null>;
  readonly book: (ordinal: number) => GateWithdrawalMemory;
  readonly floor: number;
}): GateWithdrawalMemory {
  const bookFor = async (scope: FaceScope): Promise<GateWithdrawalMemory> => {
    const owner = await ports.ownerOf(scope);
    return ports.book((owner === null ? null : ports.hats.of(owner))?.ordinal ?? ports.hats.worn()?.ordinal ?? ports.floor);
  };
  return {
    read: async (scope) => (await bookFor(scope)).read(scope),
    keep: async (memory) => { await (await bookFor(memory.scope)).keep(memory); },
  };
}

type WiringOptions = Parameters<typeof promoteWiring>[0];
export type HatPromoteWiring = ReturnType<typeof promoteWiring>;

export interface HatPromoteOptions extends Pick<WiringOptions, "repo" | "group" | "boardUrl" | "stores" | "atom" | "epoch" | "cas" | "wikiItems" | "onArrive"> {
  /** The key-id the hat's own islands wear; null for the seated hat, whose islands wear bare slugs. */
  readonly hearth: string | null;
  /** The face's grant as its key log stands now; null where no log reads. */
  readonly grant: () => ((signer: string) => boolean) | null;
  /** The devices the face's own signed log names. */
  readonly devices: ReadonlySet<string>;
  /** The face's co-sign witness, read afresh at each read of the board; a read that throws lowers nothing. */
  readonly ward: () => Promise<PromoteFace["ward"]>;
  /** Bring one island of this vessel up again, by its whole id. */
  readonly restart: WiringOptions["restart"];
  readonly log?: Pick<Console, "info" | "warn">;
}

/** One hat's promote wiring: its board under its own face, its restarts at its own islands, and each fault said under the island's name. */
export function hatPromoteWiring(o: HatPromoteOptions): HatPromoteWiring {
  const log = o.log ?? console, at = (slug: string): string => (o.hearth === null || isPlaceWiki(slug) ? slug : hatWikiId(o.hearth, slug));
  const why = (error: unknown): string => (error instanceof Error ? error.message : String(error));
  const grant = (signer: string): boolean => o.grant()?.(signer) ?? false;
  return promoteWiring({
    repo: o.repo, group: o.group, boardUrl: o.boardUrl, stores: o.stores, atom: o.atom, epoch: o.epoch, cas: o.cas, wikiItems: o.wikiItems,
    foldFace: () => ({ grant }),
    // THE BOARD READS UNDER THE CO-SIGN WITNESS: on a face of two devices, a lower stands only beside its spent co-sign; a fold
    // nobody can read lowers nothing, so the brake holds (seat-harness#/the-hand-store-slices).
    // An empty board weighs no co-sign, so a face that approved nothing opens none of its planes for one.
    boardFace: async (records) => {
      let ward: PromoteFace["ward"] = WARD_WITNESS_CLOSED;
      if (records.length > 0) try { ward = await o.ward(); } catch { /* the brake holds */ }
      return { group: o.group, grant, device: (key: string) => o.devices.has(key), ward };
    },
    restart: (slug, hit) => o.restart(at(slug), hit),
    ...(o.onArrive ? { onArrive: o.onArrive } : {}),
    onFault: (reason) => log.warn(`[promote] ${reason}`),
    onItemsFault: (slug, error) => log.warn(`[promote] ${at(slug)}: stage enumeration rejected: ${why(error)}`),
    onSwallowed: (slug, error) => log.warn(`[promote] ${at(slug)}: boot failed, no promoted code: ${why(error)}`),
    onPromoted: (slug, digests) => (digests.length === 0 ? log.info : log.warn)(`[promote] ${at(slug)}: boots with ${digests.length} promoted: ${digests.map((d) => d.slice(0, 12)).join(",")}`),
    onRestartFailed: (slug, error) => { log.warn(`[promote] restart of ${at(slug)} failed: ${why(error)}`); void o.onArrive?.().catch((e: unknown) => log.warn(`[promote] ${why(e)}`)); },
    onReport: (slug, r) => { if (r.orphans.length || r.updateWaits.length || r.voided.length) log.warn(`[promote] ${at(slug)}: orphans=${r.orphans.join(",")} updateWaits=${r.updateWaits.join(",")} voided=${r.voided.map((v) => v.digest).join(",")}`); },
  });
}

export interface HatPromotes {
  /** Seat a hat's wiring, or take it away (null). A wiring that gives way stops its watch. */
  stand(group: string, hearth: string | null, wiring: HatPromoteWiring | null): void;
  of(group: string): HatPromoteWiring | null;
  /** Follow the hat's board; each of its islands that booted before its wiring stood reads its approvals now. The answer stops the watch. */
  watch(group: string): () => void;
  leave(group: string): void;
  /** The digests an island boots with, by the hat its id names. An island whose hat stands no wiring yet boots with none, and the watch reads it again. */
  promotedFor(wikiId: string): Promise<readonly string[]>;
  /** The digests a hat set aside for an island, which its boot holds back among its own tiddlers. */
  asideFor(wikiId: string): Promise<readonly string[]>;
}

/** The promote wirings of the lit hats. */
export function hatPromotes(): HatPromotes {
  const held = new Map<string, { readonly hearth: string | null; readonly wiring: HatPromoteWiring; stop: (() => void) | null }>();
  const early = new Set<string>();
  const halt = (group: string): void => { const one = held.get(group); one?.stop?.(); if (one) one.stop = null; };
  const everybodys = (wikiId: string): boolean => hatOfWikiId(wikiId) === null && isPlaceWiki(wikiId);
  const wiringsAt = (wikiId: string): readonly HatPromoteWiring[] =>
    [...held.values()].filter((one) => everybodys(wikiId) || one.hearth === hatOfWikiId(wikiId)).map((one) => one.wiring);
  const gathered = async (wikiId: string, read: (wiring: HatPromoteWiring, slug: string) => Promise<readonly string[]>): Promise<readonly string[]> => {
    const slug = hatSlugOf(wikiId) ?? wikiId;
    return [...new Set((await Promise.all(wiringsAt(wikiId).map((wiring) => read(wiring, slug)))).flat())];
  };
  return {
    stand(group, hearth, wiring) {
      halt(group);
      if (wiring === null) held.delete(group); else held.set(group, { hearth, wiring, stop: null });
    },
    of: (group) => held.get(group)?.wiring ?? null,
    watch(group) {
      halt(group);
      const one = held.get(group);
      if (one === undefined) return () => {};
      const waited = [...early].filter((id) => everybodys(id) || hatOfWikiId(id) === one.hearth);
      // A shared wiki booted ahead of this face, so each face that lights reads its approvals for it; a hat's own islands leave with the hat.
      for (const id of waited) if (hatOfWikiId(id) !== null) early.delete(id);
      const stop = one.wiring.watch(waited.map((id) => hatSlugOf(id) ?? id));
      one.stop = stop;
      return () => { stop(); if (one.stop === stop) one.stop = null; };
    },
    leave(group) { halt(group); held.delete(group); },
    async promotedFor(wikiId) {
      if (hatOfWikiId(wikiId) === null || wiringsAt(wikiId).length === 0) early.add(wikiId);
      return gathered(wikiId, (wiring, slug) => wiring.boot.promotedFor(slug));
    },
    asideFor: (wikiId) => gathered(wikiId, (wiring, slug) => wiring.boot.asideFor(slug)),
  };
}
