/**
 * compact-pass: AGATHODAEMON READS THE LOAD BILL AND ASKS THE COMPACTION HAND (lar:///ha.ka.ba/shrine/sprite/agathodaemon
 * #/kulana), one of kilo's ports, waking where the wiki's kilo pointer names the `compact` pass (the herm's).
 *
 * A load pays for its document's whole history at its peak, and each engine settles at its heaviest single load, so a bag whose
 * history outgrows `COMPACT_LINE_OPS` lifts every engine that loads it. The vessel's boot meter lands one fact per heavy document
 * (`@lararium/mesh/load-bill`); this pass reads every fact, and for each bag over the line writes ONE proposal in the one msg shape
 * (lar:///ha.ka.ba/memory/rulings/one-msg-shape) aimed at the compaction hand. Compacting a live bag's history loses that history,
 * so the pass proposes and a hand answers, bag by bag: the operator grants each with `lares bag compact <bag>` and lays the
 * answer on the proposal, as Vulcan's raise stands answered. A daemon device slot (`wikis/daemon/<kind>`) cuts through its own
 * naming in the vessel state, under the face that owns it, so its proposal asks the hand whatever the bill's `sealed` reads. Any
 * other bag that rests sealed cannot ride the catalog road (it mints its document under no session): its proposal stands
 * refused by name (`bag-compact-sealed`) and asks no hand.
 *
 * No clock decides: a fact moving wakes the pass. One proposal per bag and bill head (`caused-by` names the document and its ops):
 * the same head never rewrites it, so a hand's answer stands on it; a heavier bill rewrites it whole and asks again. A proposal
 * whose bag left the line or the bill leaves with it. The pass writes its own kulana (`COMPACT_KULANA`) from what it computed:
 * the line, the bill it read, and each bag's standing.
 *
 * Records:
 *   `$:/state/lares/agathodaemon/load/<documentId>` the facts the vessel lays (`LOAD_BILL`).
 *   `lar:///ha.ka.ba/shrine/sprite/agathodaemon/compact/<bag key>` a proposal: `msg-to` (the bag), `msg-from` (this pass),
 *       `caused-by` (`<document>@<ops>`), `listenable` (`load-bill`), `subscribable` (`compact`), `place` (`host-seat`), `breath`
 *       (`ask`, or `refused` with `refused` naming why), `asked`, `bag`, `document`, `ops`, `changes`, `line`, `hand` (the act that
 *       grants it), `why`. The hand answers on it: `answer` (`compacted <new doc>` · `refused <why>` · `held <why>`). YIN: it
 *       leaves once its bag reads under the line or leaves the bill.
 *   `lar:///ha.ka.ba/shrine/sprite/agathodaemon/compact#/kulana` the pass's own kulana, overwritten whole where its text moved.
 */
import { LOAD_BILL } from "@lararium/mesh/load-bill";
import { KILO_POINTER, passesOf } from "./kilo-place.js";

export { LOAD_BILL } from "@lararium/mesh/load-bill";
/** The compaction road's refusals by name (`compaction-handlers.ts` throws them): the bag rests sealed; no catalog entry names it. */
export const COMPACT_SEALED = "bag-compact-sealed";
export const COMPACT_UNCATALOGUED = "bag-compact-uncatalogued";
/** A device slot's cut refusals: no seated face's vessel state names it here; the repo mints no id named ahead; the live
 *  document did not open to a cut. */
export const COMPACT_SLOT_UNNAMED = "bag-compact-slot-unnamed";
export const COMPACT_MINT_UNNAMED = "bag-compact-mint-unnamed";
export const COMPACT_CUT_FAILED = "bag-compact-cut-failed";
/** The pass word a kilo pointer names to wake the compaction pass. */
export const COMPACT_PASS = "compact";
/** The sprite whose pass this stands: the herm's, who keeps the house standing. */
export const AGATHODAEMON_SHRINE = "lar:///ha.ka.ba/shrine/sprite/agathodaemon";
/** The pass's root: each bag's proposal rests beneath it, and its kulana beside it. */
export const COMPACT_ROOT = `${AGATHODAEMON_SHRINE}/compact`;
export const COMPACT_PROPOSAL = `${COMPACT_ROOT}/`;
export const COMPACT_KULANA = `${COMPACT_ROOT}#/kulana`;
/** The pass's own address: every proposal names it `msg-from`. */
export const COMPACT_FROM = "lar:///ha.ka.ba/lararium/kilo/compact";
/** Where the compaction hand stands: the operator's CLI on the host. */
export const COMPACT_PLACE = "host-seat";

/**
 * THE COMPACTION LINE, in operations one load of the bag's document carries: past it, a load lifts an engine by ~124 MB
 * (~124 bytes per operation), and the pass asks the hand.
 */
export const COMPACT_LINE_OPS = 1_000_000;
/**
 * THE SAME LINE IN ENGINE BYTES: a load that raised the engine's high water this far asks the hand whatever its operation
 * count reads, since an operation's cost varies with what its history held (a document of 882,825 operations raised an engine
 * by 3,023 MB).
 */
export const COMPACT_LINE_BYTES = COMPACT_LINE_OPS * 124;

/** The daemon wiki's device slot bags share this prefix (`@lararium/mesh/device-daemon-docs` `DAEMON_SLOT_PREFIX`, which a
 *  witness holds equal). Spelled here, since this pass rides in kilo's plugin and the mesh module reaches the engine. */
export const DEVICE_SLOT_PREFIX = "lar:///ha.ka.ba/wikis/daemon/";
/** Does `bag` name one of the daemon wiki's device slots, whose names rest in the vessel state? Pure. */
export const isDeviceSlotBag = (bag: string): boolean => bag.startsWith(DEVICE_SLOT_PREFIX) && bag.length > DEVICE_SLOT_PREFIX.length;

type Fields = Readonly<Record<string, string>>;

export interface CompactWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}

/** Whether the wiki's own kilo pointer wakes the compaction pass. */
export const compactWakes = (wiki: Pick<CompactWiki, "get">): boolean => passesOf(wiki.get(KILO_POINTER)).has(COMPACT_PASS);

/** A bag's key under the pass's root: a bag id's own name (`lar:///ha.ka.ba/bags/<name>`), and any other bag's path past the
 *  root with its segments joined by dots, so two wikis' slots of one kind (`wikis/<slug>/working`) never share a key. Pure. */
export const bagKeyOf = (bag: string): string => {
  const BAGS = "lar:///ha.ka.ba/bags/", ROOT = "lar:///ha.ka.ba/";
  const path = bag.startsWith(BAGS) ? bag.slice(BAGS.length) : bag.startsWith(ROOT) ? bag.slice(ROOT.length) : bag.slice(bag.lastIndexOf("/") + 1);
  return path.split("/").filter(Boolean).join(".").replace(/[^A-Za-z0-9._-]/g, "_");
};
export const compactProposalTitle = (bag: string): string => `${COMPACT_PROPOSAL}${bagKeyOf(bag)}`;

/** One bag's standing as the bill reads it: its heaviest document, and whether it rests sealed. */
export interface BagBill { readonly bag: string; readonly document: string; readonly ops: number; readonly changes: number; readonly sealed: boolean; readonly raised: number }

const count = (v: string | undefined): number => { const n = Number(v ?? ""); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0; };

/** Every bag the bill names, each by its heaviest document; documents no bag names stand apart. Pure. */
export function billOf(wiki: Pick<CompactWiki, "get" | "titles">): { bags: BagBill[]; unplaced: { document: string; ops: number }[] } {
  const byBag = new Map<string, BagBill>();
  const unplaced: { document: string; ops: number }[] = [];
  for (const title of wiki.titles(LOAD_BILL)) {
    const f = wiki.get(title);
    if (!f) continue;
    const document = (f["document"] ?? title.slice(LOAD_BILL.length)).trim(), bag = (f["bag"] ?? "").trim(), ops = count(f["ops"]);
    if (bag === "") { unplaced.push({ document, ops }); continue; }
    const was = byBag.get(bag);
    const sealed = f["sealed"] === "yes" || (was?.sealed ?? false);
    if (!was || ops > was.ops) byBag.set(bag, { bag, document, ops, changes: count(f["changes"]), sealed, raised: count(f["raised-bytes"]) });
    else if (sealed !== was.sealed) byBag.set(bag, { ...was, sealed });
  }
  const bags = [...byBag.values()].sort((a, b) => b.ops - a.ops || (a.bag < b.bag ? -1 : 1));
  unplaced.sort((a, b) => b.ops - a.ops || (a.document < b.document ? -1 : 1));
  return { bags, unplaced };
}

/** Does one bag's bill stand over the line, in operations or in the engine bytes its load raised? Pure. */
export const overLine = (bill: Pick<BagBill, "ops" | "raised">, line = COMPACT_LINE_OPS): boolean => bill.ops >= line || bill.raised >= line * 124;

/** Whether the bag's proposal refuses by name: a sealed bag the catalog road carries. A device slot cuts through its naming. Pure. */
export const refusesSealed = (bill: Pick<BagBill, "bag" | "sealed">): boolean => bill.sealed && !isDeviceSlotBag(bill.bag);

/** The proposal one bag over the line writes. Pure. */
export function compactProposalOf(bill: BagBill, line = COMPACT_LINE_OPS): Record<string, string> {
  const head = `${bill.document}@${bill.ops}`;
  const mb = (b: number): string => Math.round(b / 1048576).toLocaleString("en-US");
  const why = `${bill.bag} loads ${bill.ops.toLocaleString("en-US")} ops over ${bill.changes.toLocaleString("en-US")} changes`
    + (bill.ops >= line ? `, past the line of ${line.toLocaleString("en-US")}` : `, and its load raised the engine ${mb(bill.raised)} MB, past the line of ${mb(line * 124)} MB`);
  return {
    title: compactProposalTitle(bill.bag),
    "msg-to": bill.bag, "msg-from": COMPACT_FROM, "caused-by": head,
    listenable: "load-bill", subscribable: "compact", place: COMPACT_PLACE,
    ...(refusesSealed(bill)
      ? { breath: "refused", refused: COMPACT_SEALED, why: `${why}; it rests sealed, and the compaction road mints its document under no session` }
      : { breath: "ask", asked: head, hand: `lares bag compact ${bill.bag}`, why }),
    bag: bill.bag, document: bill.document, ops: String(bill.ops), changes: String(bill.changes), line: String(line),
    ...(bill.raised > 0 ? { "raised-bytes": String(bill.raised) } : {}),
  };
}

/** The pass's kulana as it computed it. Pure. */
export function compactKulanaOf(bags: readonly BagBill[], unplaced: readonly { document: string; ops: number }[], line = COMPACT_LINE_OPS): string {
  const n = (x: number): string => x.toLocaleString("en-US");
  const lines = [
    "!! Where the compaction pass stands",
    "",
    `* ''Line:'' ${n(line)} ops one load carries (\`COMPACT_LINE_OPS\`), or ~${n(Math.round(line * 124 / 1048576))} MB one load raised the engine (\`COMPACT_LINE_BYTES\`).`,
    `* ''Bill:'' ${n(bags.length)} bag${bags.length === 1 ? "" : "s"} and ${n(unplaced.length)} document${unplaced.length === 1 ? "" : "s"} no bag names, as the vessel's boot meter laid them.`,
    ...bags.map((b) => `* \`${b.bag}\`: ${n(b.ops)} ops over ${n(b.changes)} changes (${b.document.slice(0, 12)}…)${b.raised > 0 ? `, raised the engine ${n(Math.round(b.raised / 1048576))} MB` : ""} — ${!overLine(b, line) ? "under the line" : refusesSealed(b) ? `refused \`${COMPACT_SEALED}\`: it rests sealed` : isDeviceSlotBag(b.bag) ? "asks the hand to cut it through its naming in the vessel state" : "asks the hand to compact it"}`),
    ...unplaced.map((d) => `* ${d.document.slice(0, 12)}…: ${n(d.ops)} ops, no bag names it — no proposal`),
  ];
  return lines.join("\n");
}

/** The fields a proposal carries: the pass compares these alone, so a hand's `answer` never makes the pass rewrite it. */
const PROPOSAL_FIELDS = ["msg-to", "msg-from", "caused-by", "listenable", "subscribable", "place", "breath", "refused", "bag", "document", "line"] as const;

export interface CompactAnswer {
  /** Every proposal as it stands after the pass, heaviest bag first. */
  readonly proposals: Record<string, string>[];
  /** The titles this pass wrote (the rest stood already). */
  readonly wrote: string[];
  /** The proposals this pass removed: their bag read under the line or left the bill. */
  readonly removed: string[];
}

/**
 * One pass over the bill. Converges: a pass over a bill that has not moved writes nothing. A proposal for the same bill head
 * stands as written (its answer with it); a heavier head rewrites it whole.
 */
export function compactPass(wiki: CompactWiki, line = COMPACT_LINE_OPS): CompactAnswer {
  const { bags, unplaced } = billOf(wiki);
  const proposals: Record<string, string>[] = [], wrote: string[] = [], removed: string[] = [];
  const standing = new Set<string>();
  for (const bill of bags) {
    if (!overLine(bill, line)) continue;
    const want = compactProposalOf(bill, line);
    standing.add(want["title"]!);
    proposals.push(want);
    const was = wiki.get(want["title"]!);
    if (was === undefined || PROPOSAL_FIELDS.some((k) => (was[k] ?? "") !== (want[k] ?? ""))) { wiki.put(want); wrote.push(want["title"]!); }
  }
  for (const title of wiki.titles(COMPACT_PROPOSAL)) if (!standing.has(title)) { wiki.remove(title); removed.push(title); }
  const text = compactKulanaOf(bags, unplaced, line);
  if (wiki.get(COMPACT_KULANA)?.["text"] !== text) {
    wiki.put({ title: COMPACT_KULANA, text, type: "text/vnd.tiddlywiki", "msg-from": COMPACT_FROM });
    wrote.push(COMPACT_KULANA);
  }
  return { proposals, wrote, removed };
}
