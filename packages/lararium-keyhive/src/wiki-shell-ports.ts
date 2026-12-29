/**
 * wiki-shell-ports — the shell `retire-wiki` reaches, for the face that asks (`lares wiki retire`).
 *
 * The tw5 reactor (`makeRetireWikiReactor`) runs every check, reads the owner off the face's own catalog, removes the face's
 * catalog entries last, and asks these ports for the rest. Each port acts for ONE face, over that face's own layers and its
 * own hive at the vessel:
 *
 *   · `shared` — the circles the face's hive seats on its own working layer beside the face's own, and the share entries naming
 *                the slug. A relay carries and reads nothing, so it reaches no shell.
 *   · `contents` / `clear` — the face's own working, draft and personal layers, the house's effect records counted apart from
 *                authored ones; a read that faults THROWS, never a zero. A layer another face shared never counts or clears.
 *   · `effects` / `carry` / `carryHome` — the record of leaving: the shell's effect records, verbatim, carried into one
 *                retirement record per slug (`retiredShellUri`) in the face's daemon wiki working layer and read back, before
 *                `clear` erases them; a home that holds no durable document, or a carry that does not read back whole, THROWS.
 *   · `released` — whoever composed over the shell's layers closes what it composed.
 *
 * DAM: a layer takes its drops only through mesh's `landRecords` door.
 * Meme: lar:///ha.ka.ba/lararium/keyhive/layer-standing
 */
import {
  buildRetiredShellRecord,
  carriedFields,
  holdsEvery,
  parseRetiredShellRecord,
  retiredShellUri,
  RetiredShellCarryRefusal,
  unionRetiredShell,
  type CarriedEffectRecord,
} from "@lararium/mesh/shell-leaving-record";
import { isHouseEffectRecordOf } from "@lararium/mesh/effect-record";
import { plainRecord, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { landRecords, storedRecord } from "@lararium/mesh/stored-record";
import { wikiBagUri, wikiSlotUri, defaultWritableSlot, DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { type LarDoc } from "@lararium/mesh/base-doc";
import type { WikiShellPorts } from "@lararium/tw5";
import type { HiveDoor } from "./hive-port.js";

/**
 * THE HOUSE'S OWN EFFECT RECORD IN ONE LAYER (`isHouseEffectRecordOf`): the entry reads back exactly as the effect recorder
 * writes it for one bag that layer's ledger may hold (its own slot bag, or the wiki's canon bag): its title under
 * `effectLedgerPrefix(<that bag>)` at its own event id, its `bag` field naming that very bag, no text, and no field beside the
 * effect-record schema. The shape alone proves nothing (every field is
 * writable), so the second wall stands on the write side: no hand's door writes a residency ledger
 * (`refuseEffectLedgerWrite`: the tiddler door, the meme door, the engine's cascade). An entry that fails any reading, or that
 * no stored-record reading parses, counts as authored.
 */
export function isHouseEffectRecord(bags: readonly string[], title: string, record: unknown): boolean {
  try {
    const fields = plainRecord(record as StoredLarRecord).tiddler as Record<string, unknown>;
    return bags.some((bag) => isHouseEffectRecordOf(bag, title, fields));
  } catch { return false; }
}

/**
 * The bags whose ledger a layer of `slug` may hold: the layer's own slot bag, and the wiki's canon bag (a gated ingest into
 * canon lands its residency entry beside the layer's records, `bags/<slug>/ledger/residency/*`, as the referee walk met it).
 */
export const ledgerBagsOf = (slug: string, kind: "working" | "draft" | "personal"): readonly string[] => [wikiSlotUri(slug, kind), wikiBagUri(slug)];

/** A layer's live records, split: the authored ones and the house's effect records for that layer's slot bag. */
export function liveRecordSplit(doc: LarDoc | undefined | null, bags: readonly string[]): { readonly authored: number; readonly effects: number } {
  let authored = 0, effects = 0;
  for (const [title, r] of Object.entries(doc?.tiddlers ?? {})) {
    if (storedDeleted(r as never)) continue;
    if (isHouseEffectRecord(bags, title, r)) effects++; else authored++;
  }
  return { authored, effects };
}

/** A layer document as the shell ports read and clear it. */
export interface ShellLayerDoc { doc(): LarDoc | undefined; change(fn: (d: LarDoc) => void): unknown }

export type ShellLayerKind = "working" | "draft" | "personal";

export interface WikiShellPortsArgs {
  /** The face's circle, which names it in the record of leaving and sits on each of its own layers. */
  readonly face: string;
  /** The face's own hive at the vessel, asked only where its own working layer rests here. */
  readonly hive: () => Promise<Pick<HiveDoor, "id" | "locks" | "seats">>;
  /** The address the face's private name computes for its own layer of a wiki, or null where its home on this device keeps none.
   *  A layer another face shared, or one the floor holds, never answers here. */
  readonly ownLayer: (slug: string, kind: ShellLayerKind) => Promise<string | null>;
  /** The document at such an address. A fault throws. */
  readonly open: (url: string) => Promise<ShellLayerDoc>;
  /** The share entries naming the slug (any kind), by their slug: the vessel state's `config/share` entries. */
  readonly shares: (slug: string) => Promise<readonly string[]>;
  /** Runs once the shell's layers emptied: a holder closes what it composed over them. */
  readonly released?: (slug: string) => Promise<void>;
}

const bare = (id: string): string => id.replace(/^0x/i, "").toLowerCase();

export function wikiShellPorts(args: WikiShellPortsArgs): WikiShellPorts {
  const layerOf = async (slug: string, kind: ShellLayerKind): Promise<ShellLayerDoc | null> => {
    const url = await args.ownLayer(slug, kind);
    return url === null ? null : args.open(url);
  };
  const layers = async (slug: string) => ({ working: await layerOf(slug, "working"), draft: await layerOf(slug, "draft"), personal: await layerOf(slug, "personal") });
  /** The layer the face's daemon wiki saves in, where the record of leaving rests. */
  const home = (): Promise<ShellLayerDoc | null> => layerOf(DAEMON_WIKI_SLUG, "working");
  const homeBag = defaultWritableSlot(DAEMON_WIKI_SLUG);
  return {
    shared: async (slug) => {
      const url = await args.ownLayer(slug, "working"), id = url === null ? null : documentIdOfUrl(url);
      const seats = new Set<string>();
      if (id !== null) {
        const hive = await args.hive(), own = new Set([hive.id, args.face].map(bare));
        for (const lock of await hive.locks(id)) for (const [who, power] of await hive.seats(lock)) if (power !== "relay" && !own.has(bare(who))) seats.add(who);
      }
      return { seats: [...seats].sort(), shares: [...(await args.shares(slug))] };
    },
    contents: async (slug) => {
      const l = await layers(slug);
      const w = liveRecordSplit(l.working?.doc(), ledgerBagsOf(slug, "working")), d = liveRecordSplit(l.draft?.doc(), ledgerBagsOf(slug, "draft")), p = liveRecordSplit(l.personal?.doc(), ledgerBagsOf(slug, "personal"));
      return { working: w.authored, draft: d.authored, personal: p.authored, effects: w.effects + d.effects + p.effects };
    },
    effects: async (slug) => {
      const l = await layers(slug);
      const out: CarriedEffectRecord[] = [];
      for (const [kind, layer] of [["working", l.working], ["draft", l.draft], ["personal", l.personal]] as const) {
        for (const [title, r] of Object.entries(layer?.doc()?.tiddlers ?? {})) {
          if (storedDeleted(r as never) || !isHouseEffectRecord(ledgerBagsOf(slug, kind), title, r)) continue;
          out.push({ layer: kind, title, fields: carriedFields(plainRecord(r as StoredLarRecord).tiddler as Record<string, unknown>) });
        }
      }
      return out;
    },
    carryHome: async (slug) => {
      return await home() ? { title: retiredShellUri(slug), bag: homeBag } : null;
    },
    carry: async (slug, records, outcome) => {
      const doc = await home();
      if (!doc) throw new RetiredShellCarryRefusal("retire-carry-unlanded", "the face's own daemon wiki working layer rests in no document here");
      const title = retiredShellUri(slug);
      const read = (): LarTiddlerRecord | null => { const r = doc.doc()?.tiddlers[title]; return r === undefined || storedDeleted(r as never) ? null : plainRecord(r as StoredLarRecord); };
      const standing = read();
      // A copy the house re-ingested off disk carries no writer's stamp; its body, read whole, stays in the union and takes the
      // stamp as the carry writes. An entry whose body does not parse whole refuses: the carry never writes over what it cannot read.
      const before = parseRetiredShellRecord(slug, standing) ?? parseRetiredShellRecord(slug, standing, { unstamped: true });
      if (standing && !before) throw new RetiredShellCarryRefusal("retire-carry-unlanded", `"${title}" stands and does not read as a retirement record of "${slug}"`);
      const next = unionRetiredShell(slug, before, records, { face: args.face, ...outcome });
      await landRecords(doc, { [title]: storedRecord(buildRetiredShellRecord(next)) });
      // THE READ-BACK: the carry stands only where every record reads back under the very fields carried.
      const landed = parseRetiredShellRecord(slug, read());
      if (!holdsEvery(landed, records) || (landed?.retires.length ?? 0) !== next.retires.length) {
        throw new RetiredShellCarryRefusal("retire-carry-unlanded", `"${title}" did not read back holding every carried record`);
      }
      return { title, bag: homeBag, records: records.length, added: next.records.length - (before?.records.length ?? 0) };
    },
    clear: async (slug, what) => {
      const l = await layers(slug);
      const carried = new Set(what.effects);
      for (const [kind, layer] of [["working", l.working], ["draft", l.draft], ["personal", l.personal]] as const) {
        const bags = ledgerBagsOf(slug, kind);
        const doomed = Object.entries(layer?.doc()?.tiddlers ?? {})
          .filter(([title, r]) => (isHouseEffectRecord(bags, title, r) ? carried.has(title) : what.authored))
          .map(([title]) => title);
        if (layer && doomed.length > 0) await landRecords(layer, {}, doomed);
      }
    },
    released: async (slug) => { await args.released?.(slug); },
  };
}
