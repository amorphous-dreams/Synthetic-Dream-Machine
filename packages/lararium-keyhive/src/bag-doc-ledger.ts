import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { hex } from "@lararium/mesh/crypto";
import { mutableLarRecord } from "@lararium/mesh/base-doc";
import { type LarTiddlerStore, type ChangeOrigin } from "@lararium/mesh/tiddler-store";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import type { CapabilityProvider } from "./capability-provider.js";

export interface BagDocLedger {
  get(bag: string): Promise<string | null>;
  put(bag: string, docId: string): Promise<void>;
  /** Drop a bag's record (`lares wiki retire`): the face's next mint of that bag registers a fresh Document. True where one stood. */
  drop?(bag: string): Promise<boolean>;
}

/**
 * What a durable registration did: each bag whose recorded Document this stand held no hand in, so a fresh Document took its
 * place (`remintBag`). Content sealed under the Document that left stays unreadable to this face. `commit` puts the entries a held
 * registration kept back (an ordinary one put each as it registered, so its commit moves nothing).
 */
/** `held` names each bag whose ledger entry a `hold` registration keeps back until `commit`; `waiting`, each whose fleet has yet to seat this vessel. */
export interface DurableRegistration { readonly reminted: readonly string[]; readonly waiting?: readonly string[]; readonly held?: readonly string[]; commit(): Promise<void> }

/**
 * Register each bag on the provider, adopting the Document the ledger records where this stand holds a hand in it. `hold` (a
 * recard's stale pass) keeps every entry back: the Documents it mints ride a card whose secret only the Archive after it holds, so
 * the caller commits the entries once that Archive rests, and a recard refused `archive-unrested` leaves the ledger as it stood.
 *
 * `group` names the PersonaGroup whose plane carries the ledger. THE GROUP HOLDS THE BAG, and each vessel of its fleet reads one
 * Document for it: every Document registered here grants to the group, so a vessel seated later opens it. A vessel that holds no
 * hand yet in the Document the fleet shares WAITS for its seat (`waiting`) and leaves the ledger as it stands: a fresh Document
 * written there would take the bag from every other vessel. A group with one seat has nobody else to seat it, so its bag re-mints;
 * a recard, the operator's own act, re-mints too.
 */
export async function registerBagsDurably({ provider, bags, ledger, group, hold = false }: {
  provider: CapabilityProvider;
  bags: readonly string[];
  ledger: BagDocLedger;
  group?: string;
  hold?: boolean;
}): Promise<DurableRegistration> {
  const reminted: string[] = [], waiting: string[] = [];
  const held: Array<readonly [string, string]> = [];
  const seated = group !== undefined && await provider.knowsAgent(group);
  const alone = group === undefined || (seated && (await provider.groupMembers(group).catch(() => [])).length <= 1);
  const grant = async (bag: string): Promise<void> => {
    if (group === undefined || !seated || (await provider.verify({ bagUrl: bag, presenter: group, access: "admin" })).ok) return;
    await provider.delegate({ bagUrl: bag, audience: group, access: "admin" });
  };
  for (const bag of bags) {
    const recorded = await ledger.get(bag);
    if (recorded) provider.adoptBag(bag, recorded);
    if (!recorded || !(await provider.holdsHand(bag))) {
      if (recorded && !alone && !hold) {
        waiting.push(bag);
        console.warn(`[keyhive] ${bag}: this vessel holds no hand yet in the Document its fleet shares (${recorded.slice(0, 12)}…); it waits for its seat, and the fleet's ledger stands`);
        continue;
      }
      const { docId } = recorded ? await provider.remintBag(bag) : await provider.registerBag(bag);
      // THE GRANT LANDS BEFORE THE ENTRY: a stand that dies between them leaves no entry naming a Document the group never held.
      await grant(bag);
      if (hold) held.push([bag, docId]); else await ledger.put(bag, docId);
      if (recorded) {
        reminted.push(bag);
        console.warn(`[keyhive] ${bag}: this face holds no hand in the Document its ledger names (${recorded.slice(0, 12)}…), so a fresh one takes its place; words sealed under the old one stay unreadable to it`);
      }
    } else await grant(bag);
  }
  return { reminted, waiting, held: held.map(([bag]) => bag), commit: async () => { for (const [bag, docId] of held.splice(0)) await ledger.put(bag, docId); } };
}

async function titleFor(bag: string, vessel: boolean, face?: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(bag));
  const prefix = vessel ? "lar:///ha.ka.ba/keyhive/bag-doc/vessel/" : "lar:///ha.ka.ba/keyhive/bag-doc/";
  const scope = face === undefined ? "" : `${hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(face)))).slice(0, 24)}/`;
  return `${prefix}${scope}${hex(new Uint8Array(digest))}`;
}

const origin: ChangeOrigin = { kind: "lares-verb", requestId: "bag-doc-ledger" };

export function daemonBagDocLedger(composite: CompositeStore, face?: string): BagDocLedger {
  return {
    async get(bag) {
      const record = await composite.get(await titleFor(bag, true, face));
      return record?.meta?.deleted ? null : record?.tiddler?.bag === bag ? record.tiddler.text ?? null : null;
    },
    async put(bag, docId) {
      await composite.put(mutableLarRecord(await titleFor(bag, true, face), { text: docId, bag }, "lares-keyhive"), origin, { bag: DAEMON_BAG_ID });
    },
  };
}

export function planeBagDocLedger(store: LarTiddlerStore): BagDocLedger {
  return {
    async get(bag) {
      const record = await store.get(await titleFor(bag, false));
      return record?.meta?.deleted ? null : record?.tiddler?.bag === bag ? record.tiddler.text ?? null : null;
    },
    async put(bag, docId) {
      await store.put(mutableLarRecord(await titleFor(bag, false), { text: docId, bag }, "lares-keyhive"), origin);
    },
    async drop(bag) {
      const title = await titleFor(bag, false);
      const record = await store.get(title);
      if (!record || record.meta?.deleted || record.tiddler?.bag !== bag) return false;
      await store.remove(title, origin);
      return true;
    },
  };
}
