/**
 * offering-pass: KILO HEARS THE OFFERINGS AND ASKS THE FOLD AT KAIROS (lar:///ha.ka.ba/memory/state/git-cas-owed, step 5), one of
 * kilo's ports, waking where the wiki's kilo pointer names the `offering` pass (the herm's).
 *
 * A body arriving with no git head to carry it rests in its receiving realm's git under `refs/offered/<cid>`, and the vessel lays
 * one small `offered` record in the hot layer naming it (`@lararium/mesh/offering-records`). The fold that carries those bodies
 * into ONE commit runs at kairos, never per arrival and never on a clock. Three kairos reach this pass:
 *
 *   freeze   a bag froze its bodies into the realm's git (the vessel lays the realm's kairos fact, `kind: freeze`)
 *   keep     the realm's keep cut the trees it pushes (the vessel lays the kairos fact, `kind: keep`)
 *   crest    a wave settled: a wave record the herm already holds (`$:/state/lares/wave/<road>`) reading depth 0, named by the
 *            count it drained (`crest:<road>@<drained>`); a crest reaches every realm, since a road names no realm
 *
 * The pass keeps one fold msg per realm (`$:/state/lares/offering/fold/<realm>`, temp/state). It holds `heard`, the kairos keys
 * the pass read last. A realm's first reading lays that baseline at rest and asks nothing, so an arrival alone never folds. Once
 * a key moves, the pass asks the fold where the realm holds offered records, or where its keep or freeze names bodies still on
 * offer (`on-offer`), so held offerings ride their waves home; it rewrites the msg breathing `ask`, `cids` naming the records it
 * saw, and fires ONE `offering-fold` verse event the vessel's fold hand hears (`@lararium/node` `offering-hand.ts`). A key moving
 * with nothing to ask moves `heard` alone. The same keys never rewrite the msg, so the hand's `answer` stands on it.
 *
 * The pass touches no host, disk or clock: every fact arrives as a record a hand laid, and the fold itself stays the hand's.
 */
import { parseTitleList, stringifyList } from "@lararium/mesh/field-form";
import {
  OFFERED, OFFERING_FOLD, OFFERING_FOLD_EVENT, OFFERING_FROM, OFFERING_KAIROS, OFFERING_PASS, offeredOf,
} from "@lararium/mesh/offering-records";
import { KILO_POINTER, passesOf } from "./kilo-place.js";
import { WAVE } from "./kilo.js";

export { OFFERED, OFFERING_FOLD, OFFERING_KAIROS, OFFERING_PASS } from "@lararium/mesh/offering-records";

type Fields = Readonly<Record<string, string>>;

export interface OfferingWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}

/**
 * The verse event a fold ask fires: the vessel's fold hand hears `listenable` and reads the realm off `uri` or `args`. It names
 * the same word as its `verb`, since a daemon island forwards only a verb-carrying event to the vessel; no table runs that verb.
 */
export interface OfferingAsk {
  readonly uri: string;
  readonly listenable: typeof OFFERING_FOLD_EVENT;
  readonly verb: typeof OFFERING_FOLD_EVENT;
  readonly origin: "content";
  readonly args: { readonly realm: string };
}

/** Whether the wiki's own kilo pointer wakes the offering pass. */
export const offeringWakes = (wiki: Pick<OfferingWiki, "get">): boolean => passesOf(wiki.get(KILO_POINTER)).has(OFFERING_PASS);

/** Whether a changed title reaches the pass: an offered record, a kairos fact or a fold msg, or a wave record. */
export const offeringHears = (title: string): boolean =>
  title.startsWith(OFFERED) || title.startsWith(OFFERING_KAIROS) || title.startsWith(OFFERING_FOLD) || title.startsWith(WAVE);

/** The crest keys every wave record standing at depth 0 names, sorted. */
function crestKeys(wiki: OfferingWiki): string[] {
  return wiki.titles(WAVE).flatMap((t) => {
    const f = wiki.get(t);
    return f?.["depth"] === "0" ? [`crest:${f["road"] ?? t.slice(WAVE.length)}@${f["drained"] ?? "0"}`] : [];
  });
}

/**
 * ONE PASS: each realm holding offered records or a kairos fact reads its kairos keys; a realm read the first time lays its
 * baseline at rest; a moved key asks the fold where anything stands to fold, and fires one ask through `fire`. Idempotent.
 * Answers the realms it asked.
 */
export function offeringPass(wiki: OfferingWiki, fire?: (ask: OfferingAsk) => void): string[] {
  const offered = new Map<string, string[]>();
  for (const title of wiki.titles(OFFERED)) {
    const o = offeredOf(title);
    if (o !== null) offered.set(o.realm, [...(offered.get(o.realm) ?? []), o.cid]);
  }
  const facts = new Map<string, Fields>();
  for (const title of wiki.titles(OFFERING_KAIROS)) {
    const f = wiki.get(title);
    if (f !== undefined) facts.set(title.slice(OFFERING_KAIROS.length), f);
  }
  const crests = crestKeys(wiki);
  const asked: string[] = [];
  for (const realm of [...new Set([...offered.keys(), ...facts.keys()])].sort()) {
    const fact = facts.get(realm);
    const keys = [...(fact ? [`${fact["kind"] ?? "kairos"}:${fact["caused-by"] ?? ""}`] : []), ...crests].sort();
    const title = `${OFFERING_FOLD}${realm}`;
    const was = wiki.get(title);
    const heard = stringifyList(keys);
    if (was !== undefined && was["heard"] === heard) continue;
    const cids = [...(offered.get(realm) ?? [])].sort();
    const before = new Set(parseTitleList(was?.["heard"] ?? ""));
    const moved = keys.filter((k) => !before.has(k));
    const factMoved = fact !== undefined && moved.some((k) => !k.startsWith("crest:"));
    const asks = was !== undefined && moved.length > 0 && (cids.length > 0 || (factMoved && Number(fact["on-offer"]) > 0));
    if (!asks) { wiki.put({ ...(was ?? restOf(realm)), title, heard }); continue; }
    const { answer: _answered, ...kept } = was!;
    wiki.put({
      ...kept, title, realm, "msg-to": `lar:///ha.ka.ba/realms/${realm}`, "msg-from": OFFERING_FROM, "caused-by": moved.join(" "),
      listenable: "kairos", subscribable: "fold", place: "vessel", breath: "ask", heard, cids: cids.join(" "),
    });
    fire?.({ uri: title, listenable: OFFERING_FOLD_EVENT, verb: OFFERING_FOLD_EVENT, origin: "content", args: { realm } });
    asked.push(realm);
  }
  return asked;
}

/** A realm's first reading: the msg shape at rest, asking nothing. */
function restOf(realm: string): Record<string, string> {
  return {
    realm, "msg-to": `lar:///ha.ka.ba/realms/${realm}`, "msg-from": OFFERING_FROM, "caused-by": "", listenable: "kairos",
    subscribable: "fold", place: "vessel", breath: "rest", cids: "",
  };
}
