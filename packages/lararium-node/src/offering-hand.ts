/**
 * offering-hand — THE VESSEL'S HAND ON THE OFFERING ROAD (lar:///ha.ka.ba/memory/state/git-cas-owed, step 5: the fold rides the VM
 * engines). Kilo's `offering` pass hears and asks; this hand acts.
 *
 *   ARRIVE    `arrive` offers one body into its receiving realm's git (`offerBody`, on disk before it answers) and books ONE
 *             `offered` record for the herm (`@lararium/mesh/offering-records`). Every arrival writer the vessel wires calls it,
 *             naming its `origin`: the shore's write-through (`shore`), and each later writer by its own word.
 *   KAIROS    `kairos` books the realm's kairos fact (a bag's `freeze`, the realm's `keep`) with how many bodies the realm holds
 *             on offer, so a keep reaches held offerings even when nothing new arrived. A wave's crest needs no fact here: the
 *             herm already holds the wave records the pass reads.
 *   FOLD      `fold` answers the pass's ask for one realm: `foldOfferings` cuts ONE commit over every body on offer, the hand lays
 *             `answer` on the realm's fold msg and removes each offered record whose body the fold now carries (or a bag took, or
 *             returned). A record whose ref arrived after the fold stays for the next.
 *   RECOVER   `recover`, the stand's read and nothing more: each realm's offerings that no fold carries yet and whose record the
 *             herm lacks take a record again (`origin: recovered`), so an offer whose record a crash dropped still meets the next
 *             kairos. The stand folds nothing itself.
 *
 * The records land through the herm's write door (`hermPut`, the daemon's `tiddler-put` naming the herm's recipe) in arrival
 * order, one chain; a landing the door refuses keeps the record owed until the next bind or landing. No clock paces any of it.
 */
import { join } from "node:path";
import { readdirSync } from "node:fs";
import { hermPut, type DaemonAsk } from "@lararium/mesh/load-bill";
import { HERM_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import {
  OFFERED, OFFERING_FOLD, kairosFact, offeredOf, offeredRecord, offeredTitle,
  type OfferingKairos, type OfferingOrigin,
} from "@lararium/mesh/offering-records";
import { RECEIVING_REALM, foldOfferings, listOfferings, offerBody, realmTakesOfferings, unfoldedOfferings, type FoldReading } from "./offering.js";

export interface OfferingHandPorts {
  /** The daemon island's verb door; every record verb names the herm's recipe. */
  readonly ask: DaemonAsk;
  /** The realms home (`realms/` under the house root), read at each act. */
  readonly realmsHome: () => string;
  readonly log?: (line: string) => void;
}

export interface Arrival {
  readonly origin: OfferingOrigin;
  /** The realm whose git takes the body; absent, the receiving realm (`RECEIVING_REALM`). */
  readonly realm?: string;
  /** The bag the body waits to join, where its arrival names one. */
  readonly bag?: string | null;
}

export interface OfferingHand {
  /** Offer one body on arrival: it rests in the realm's git before this answers, and its offered record lands through the door. */
  arrive(bytes: Uint8Array, at: Arrival): { readonly cid: string; readonly realm: string };
  /** Name a kairos of the realm's own (a freeze or a keep): its fact lands, naming the bodies on offer. */
  kairos(realm: string, kind: OfferingKairos, causedBy: string): Promise<void>;
  /** Answer the pass's fold ask for one realm. Null where the realm holds no git store. */
  fold(realm: string): Promise<FoldReading | null>;
  /** The stand's recovery read: lays a record for each unfolded offering the herm lacks. Answers the titles it laid. */
  recover(): Promise<string[]>;
  /** The herm door stands: every owed record lands through it. */
  bind(): Promise<void>;
  /** Waits for every landing booked so far to settle (landed or owed). */
  settled(): Promise<void>;
  /** The titles still owed to the herm. */
  owed(): string[];
}

/** Every title a herm prefix holds, page after page through the filter door; a door that answers no list reads none. */
async function titlesUnder(ask: DaemonAsk, prefix: string): Promise<string[]> {
  const titles: string[] = [];
  let after: string | null = null;
  do {
    const page = await ask("wiki-filter", { recipe: HERM_WIKI_SLUG, filter: `[prefix[${prefix}]]`, ...(after === null ? {} : { after }) }) as { titles?: unknown; next?: unknown } | null;
    if (Array.isArray(page?.titles)) titles.push(...page.titles.filter((t): t is string => typeof t === "string"));
    after = typeof page?.next === "string" ? page.next : null;
  } while (after !== null);
  return titles;
}

export function offeringHand(ports: OfferingHandPorts): OfferingHand {
  const put = hermPut(ports.ask, HERM_WIKI_SLUG);
  const owed = new Map<string, Record<string, string>>();
  let bound = false;
  let chain: Promise<void> = Promise.resolve();
  const flush = (): Promise<void> => {
    chain = chain.then(async () => {
      if (!bound) return;
      for (const [title, fields] of [...owed]) {
        try {
          await put({ verb: "tiddler-put", args: fields });
          if (owed.get(title) === fields) owed.delete(title);
        } catch (e) {
          ports.log?.(`[offerings] ${title} waits for the herm door: ${e instanceof Error ? e.message : String(e)}`);
          return;
        }
      }
    });
    return chain;
  };
  const book = (fields: Record<string, string> | null): void => { if (fields !== null) { owed.set(fields["title"]!, fields); void flush(); } };
  const realmRoot = (realm: string): string => join(ports.realmsHome(), realm);

  return {
    arrive(bytes, at) {
      const realm = at.realm ?? RECEIVING_REALM;
      const { cid } = offerBody(realmRoot(realm), bytes);
      book(offeredRecord({ realm, cid, size: bytes.byteLength, origin: at.origin, bag: at.bag ?? null }));
      return { cid, realm };
    },
    async kairos(realm, kind, causedBy) {
      const root = realmRoot(realm);
      if (!realmTakesOfferings(root)) return;
      book(kairosFact({ realm, kind, causedBy, onOffer: listOfferings(root).size }));
      await flush();
    },
    async fold(realm) {
      const root = realmRoot(realm);
      if (!realmTakesOfferings(root)) return null;
      const f = foldOfferings(root);
      const msgTitle = `${OFFERING_FOLD}${realm}`;
      const got = await ports.ask("tiddler-get", { recipe: HERM_WIKI_SLUG, title: msgTitle }) as { tiddler?: { fields?: Record<string, unknown> } | null } | null;
      const msg = Object.fromEntries(Object.entries(got?.tiddler?.fields ?? { title: msgTitle }).map(([k, v]) => [k, String(v)]));
      const answer = f.commit !== null ? `folded wave ${f.wave} ${f.commit.slice(0, 12)}` : `held nothing on offer at wave ${f.wave ?? 0}`;
      owed.set(msgTitle, { ...msg, title: msgTitle, breath: "rest", answer });
      await flush();
      // A record leaves once no unfolded offering names it: the fold carries its body, a bag took it, or it returned.
      const unfolded = unfoldedOfferings(root);
      for (const title of await titlesUnder(ports.ask, `${OFFERED}${realm}/`)) {
        const o = offeredOf(title);
        if (o === null || unfolded.has(o.cid)) continue;
        try { await ports.ask("tiddler-delete", { recipe: HERM_WIKI_SLUG, title }); } catch (e) { ports.log?.(`[offerings] ${title} stays: ${e instanceof Error ? e.message : String(e)}`); }
      }
      return f;
    },
    async recover() {
      let pets: string[];
      try { pets = readdirSync(ports.realmsHome()).sort(); } catch { return []; }
      const laid: string[] = [];
      for (const realm of pets) {
        const root = realmRoot(realm);
        if (!realmTakesOfferings(root)) continue;
        const unfolded = unfoldedOfferings(root);
        if (unfolded.size === 0) continue;
        const standing = new Set(await titlesUnder(ports.ask, `${OFFERED}${realm}/`));
        for (const cid of unfolded.keys()) {
          const title = offeredTitle(realm, cid);
          if (title === null || standing.has(title) || owed.has(title)) continue;
          // The size reads unknown here: the record names the body, and the git object carries its size.
          book(offeredRecord({ realm, cid, size: 0, origin: "recovered" }));
          laid.push(title);
        }
      }
      await flush();
      return laid;
    },
    bind() { bound = true; return flush(); },
    settled: () => chain,
    owed: () => [...owed.keys()],
  };
}
