/**
 * draft-fork — A DRAFT HEARS WHEN ITS PAGE MOVED, AND CATCHES UP WHEN A PERSON SAYS SO
 * (lar:///ha.ka.ba/memory/rulings/a-draft-remembers-which-page-it-left). TiddlyWiki copies a page whole into a draft, and that stays all a
 * draft holds. The page it left rests beside it in the CRDT record (`meta.fork`), and here the two meet: what the page said then, what it
 * says now, and the draft. Automerge weaves them in a document of one tiddler (`oneMerge`); the answer writes nothing until somebody accepts.
 *
 * A FORK POINT NEVER GUESSES. A draft takes one only while its words say what the page says, or what another draft of the page with a fork
 * point says (a copied or renamed draft). Any other draft stands without, and answers so.
 *
 * CANON KEEPS NO HISTORY IN THE WIKI. A draft of a floor page takes the page's words along in its fork point, so the merge needs no former
 * floor, on this device or another.
 *
 * ANOTHER WIKI'S PAGE rests in this wiki's memory at its address, in no layer here. Its draft takes the page's words along the same way, and
 * the page reads as gone only where its wiki stands open without it.
 *
 * DAM: no clock. What it keeps in memory: a fork point on its way to the store, and each reading of a floor page a preview drew.
 */
import { canonicalJson, sha256HexSync } from "@lararium/mesh/crypto";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { clashDraftTitle } from "@lararium/mesh/draft-title";
import { STAMP_FIELDS } from "@lararium/mesh/field-form";
import { oneMerge, type OneMerge } from "@lararium/mesh/one-merge";
import { conflictWords, wordsOf } from "@lararium/mesh/parallel-drafts";
import type { ForkPoint, LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { isFarPage, placeOfAddress, wikiStateTitle } from "./beside-scope.js";

type Fields = Readonly<Record<string, unknown>>;
interface Tiddler { readonly fields: Fields; getFieldString(name: string): string }
interface Engine { readonly $tw: { readonly wiki: {
  getTiddler(title: string): Tiddler | undefined; addTiddler(tiddler: unknown): void; filterTiddlers(filter: string, widget?: unknown): string[]; allTitles(): string[];
}; readonly Tiddler: new (...fields: Fields[]) => Tiddler } }

/**
 * `still` the page says what it said, or nothing the draft lacks · `moved` its changes join the draft cleanly · `clash` one line or field moved in
 * both · `page-gone` the page left · `no-fork-point` nobody can say what changed · `copy` the other hand's words, kept beside a draft ·
 * `renamed` a pointer stands at the page's former name (`forward-to`), and its words never read as the page's: the draft follows first.
 */
export type DraftState = "still" | "moved" | "clash" | "page-gone" | "no-fork-point" | "copy" | "renamed";
export type DraftSide = "base" | "mine" | "theirs" | "merged";
export interface DraftAnswer {
  readonly state: DraftState;
  /** The fields the page moved and the draft has yet to hold. */
  readonly changed: readonly string[];
  /** The fields where both moved one line, or one short value. */
  readonly clashes: readonly string[];
  side(which: DraftSide, field: string): string;
  /** The page as this answer read it, for `accept` to hand back; empty where nothing waits. */
  readonly seen: string;
}
export interface DraftAnswers {
  of(title: string): DraftAnswer | undefined;
  accept(title: string, seen: string): boolean;
  /** The draft about to open at `title` began from another wiki's page `of`, as this wiki last showed it: null where it showed none. */
  began(title: string, of: string, page: Fields | null): void;
}

const NOT_WORDS = new Set([...STAMP_FIELDS, "title", "draft.of", "draft.title"]);
const words = (fields: Fields): Record<string, unknown> => Object.fromEntries(Object.entries(fields).filter(([name]) => !NOT_WORDS.has(name) && !name.startsWith("lar-conflict-")));
const spell = (fields: Fields): string => wordsOf(words(fields));
const hash = (fields: Fields): string => sha256HexSync(spell(fields));
const live = (record: LarTiddlerRecord | null | undefined): LarTiddlerRecord | null => record && record.meta?.deleted !== true ? record : null;
const pointer = (fields: Fields): boolean => typeof fields["forward-to"] === "string" && fields["forward-to"] !== "";
const target = (fields: Fields): string => typeof fields["draft.of"] === "string" ? fields["draft.of"] : "";
const sameFork = (a: ForkPoint | undefined, b: ForkPoint | undefined): boolean => canonicalJson(a ?? null) === canonicalJson(b ?? null);
/** A reading of the page: its layer and heads, or the hash of its words where the layer keeps none. */
interface Reading { readonly bag: string; readonly title: string; readonly heads: readonly string[]; readonly words?: string }
/** Touched where a draft's answer moved and no tiddler the page draws did: another device accepted, and the words already matched. */
export const DRAFT_MOVED_PREFIX = "$:/temp/lares/draft-moved/";

/** What one layer's store answers of its own past. */
interface Past { readNow?(title: string): { record: LarTiddlerRecord | null; heads?: readonly string[] }; headsNow?(): readonly string[] | null; holdsHeads?(heads: readonly string[]): boolean; getAt?(title: string, heads: readonly string[]): LarTiddlerRecord | null }

export class DraftForks implements DraftAnswers {
  /** Fork points on their way: `not` names the draft's former words, which a write already under way still carries. */
  private readonly leaving = new Map<string, { readonly fork: ForkPoint; readonly not?: string }>();
  private readonly read = new Map<string, { readonly by: readonly unknown[]; readonly answer: DraftAnswer }>();
  /** Per draft, the floor pages its previews drew, by the hash of their words. */
  private readonly drew = new Map<string, Map<string, Fields>>();

  constructor(private readonly tw5: Engine, private readonly layers: Pick<CompositeStore, "standsNow" | "storeForBag" | "defaultWritableBagId">,
    /** Where this wiki last heard `title`: its bag and that bag's heads. */
    private readonly heard: (title: string) => { readonly bag?: string; readonly heads?: readonly string[] } | undefined) {}

  private past(bag: string): Past { return (this.layers.storeForBag(bag) ?? {}) as Past; }
  private resting(title: string): ForkPoint | undefined { return live(this.layers.standsNow(title)?.record)?.meta?.fork; }
  private forkOf(title: string): ForkPoint | undefined { return this.leaving.get(title)?.fork ?? this.resting(title); }

  /** The fork point a draft's write carries, taken now where the draft holds none; undefined where none can be told, or the record holds it. */
  leaves(title: string, fields: Fields): ForkPoint | undefined {
    if (target(fields) === "" || fields["lar-conflict-fields"] !== undefined) return undefined;
    const waits = this.leaving.get(title);
    if (waits !== undefined) return waits.not !== undefined && waits.not === spell(fields) ? undefined : waits.fork;
    if (this.resting(title) !== undefined) return undefined;
    const fork = this.pageHolding(fields) ?? this.draftHolding(title, fields);
    if (fork !== undefined) this.leaving.set(title, { fork });
    return fork;
  }

  /** The store took this record of the draft: a fork point that rests stops waiting. A draft that left takes its own along. */
  rests(title: string, record: LarTiddlerRecord | null): void {
    // The draft that left may have a next one standing under its title already, whose own beginning still waits.
    if (live(record) === null && this.tw5.$tw.wiki.getTiddler(title) !== undefined) return;
    const waits = this.leaving.get(title);
    if (waits !== undefined && (live(record) === null || sameFork(record?.meta?.fork, waits.fork))) this.leaving.delete(title);
    if (live(record) === null) { this.read.delete(title); this.drew.delete(title); }
  }

  /** Another hand's write of a draft reached the store: where it moved the fork point alone, the page hears by a tiddler of its own. */
  hears(title: string, record: LarTiddlerRecord | null): void {
    const { wiki, Tiddler } = this.tw5.$tw, draft = wiki.getTiddler(title), fork = live(record)?.meta?.fork;
    if (draft && fork && target(draft.fields) !== "" && spell(record!.tiddler) === spell(draft.fields)) wiki.addTiddler(new Tiddler({ title: DRAFT_MOVED_PREFIX + title, text: sha256HexSync(canonicalJson(fork)) }));
  }

  /** The page a draft copies, as it stands: in this wiki's layers, or at another wiki's address in memory; null where none stands, undefined where nobody here can say. */
  private standing(of: string): { readonly record: LarTiddlerRecord; readonly bagId: string; readonly by?: unknown } | null | undefined {
    if (!isFarPage(of)) return this.layers.standsNow(of) as { record: LarTiddlerRecord; bagId: string } | null | undefined;
    const { wiki } = this.tw5.$tw, place = placeOfAddress(of), page = wiki.getTiddler(of);
    if (place === null) return null;
    if (page) return { record: { tiddler: page.fields } as unknown as LarTiddlerRecord, bagId: `lar://${place.word}/`, by: page };
    return wiki.getTiddler(wikiStateTitle(place.word))?.fields["status"] === "open" ? null : undefined;
  }

  began(title: string, of: string, page: Fields | null): void {
    const { "draft.of": _of, "draft.title": _title, ...says } = page ?? {};
    this.leaving.set(title, { fork: { bag: this.standing(of)?.bagId ?? of, title: of, heads: [], page: page === null ? null : words(says) } });
  }

  /** The page this draft copies, while the draft still says what it says: as it stands, or as this wiki last heard it. */
  private pageHolding(fields: Fields): ForkPoint | undefined {
    const title = target(fields), stands = this.standing(title);
    if (stands === undefined || (stands === null && isFarPage(title))) return undefined;
    if (live(stands?.record) === null) {
      // Nothing to copy: a new page's draft leaves the place where the page will stand. A page the engine alone holds has no history to name.
      const bag = this.tw5.$tw.wiki.getTiddler(title) ? null : this.layers.defaultWritableBagId(), heads = bag ? this.past(bag).headsNow?.() : null;
      return bag && heads ? { bag, title, heads: [...heads] } : undefined;
    }
    const { bagId: bag, record } = stands!, said = spell(fields), { heads } = this.past(bag).readNow?.(title) ?? {};
    if (spell(record.tiddler) === said) return heads ? { bag, title, heads: [...heads] } : { bag, title, heads: [], page: words(record.tiddler) };
    const heard = this.heard(title);
    if (!heard?.bag || !heard.heads) return undefined;
    const then = this.pageAt({ bag: heard.bag, title, heads: heard.heads });
    return then && spell(then) === said ? { bag: heard.bag, title, heads: [...heard.heads] } : undefined;
  }

  /** The fork point of another draft of the same page that says the same words: this one copies it, or takes its place under a new name. */
  private draftHolding(title: string, fields: Fields): ForkPoint | undefined {
    const said = spell(fields), of = target(fields), { wiki } = this.tw5.$tw;
    const others = new Set([...wiki.filterTiddlers("[all[tiddlers]has[draft.of]]"), ...this.gone()]);
    for (const other of others) {
      const fork = other === title ? undefined : this.forkOf(other);
      const held = fork && (wiki.getTiddler(other)?.fields ?? this.layers.standsNow(other)?.record.tiddler);
      if (held && target(held) === of && spell(held) === said) return fork;
    }
    return undefined;
  }
  /** The titles the wiki dropped whose record still rests. */
  gone: () => Iterable<string> = () => [];

  /** The page's fields at a fork point; null where no page stood there; undefined where the layer cannot say. A miss never reads as an empty page. */
  private pageAt(fork: ForkPoint): Fields | null | undefined {
    if (fork.page !== undefined) return fork.page;
    const past = this.past(fork.bag);
    if (fork.heads.length === 0 || past.holdsHeads?.(fork.heads) !== true || !past.getAt) return undefined;
    return live(past.getAt(fork.title, fork.heads))?.tiddler ?? null;
  }

  of(title: string): DraftAnswer | undefined {
    const draft = this.tw5.$tw.wiki.getTiddler(title), of = draft ? target(draft.fields) : "";
    if (!draft || of === "") return undefined;
    const stands = this.standing(of);
    if (stands === undefined) return undefined;
    const fork = this.forkOf(title), now = live(stands?.record), by = [draft, stands?.by ?? now, stands?.bagId, fork], held = this.read.get(title);
    if (held && held.by.every((one, at) => one === by[at])) return held.answer;
    const answer = this.answer(title, of, draft.fields, fork, now, stands?.bagId);
    this.read.set(title, { by, answer });
    return answer;
  }

  private answer(title: string, of: string, draft: Fields, fork: ForkPoint | undefined, now: LarTiddlerRecord | null, bag: string | undefined): DraftAnswer {
    const plain = (state: DraftState): DraftAnswer => ({ state, changed: [], clashes: [], seen: "", side: (which, field) => this.spelled(which === "mine" ? draft : which === "theirs" ? now?.tiddler ?? {} : {}, field) });
    if (draft["lar-conflict-fields"] !== undefined) return plain("copy");
    if (now !== null && pointer(now.tiddler) && !pointer(draft)) return plain("renamed");
    const base = fork && this.pageAt(fork);
    if (base === undefined) return plain(now !== null ? "no-fork-point" : fork ? "page-gone" : "still");
    if (now === null) return plain(base === null ? "still" : "page-gone");
    const [then, theirs, mine] = [words(base ?? {}), words(now.tiddler), words(draft)];
    const parts = (a: Fields, b: Fields, name: string): boolean => wordsOf(a, [name]) !== wordsOf(b, [name]);
    const changed = [...new Set([...Object.keys(then), ...Object.keys(theirs)])].filter((name) => parts(then, theirs, name) && parts(mine, theirs, name)).sort();
    if (changed.length === 0) return plain("still");
    const met = oneMerge(of, then, mine, theirs), heads = bag === undefined ? undefined : this.past(bag).readNow?.(of).heads;
    const seen: Reading = { bag: bag!, title: of, heads: [...heads ?? []], ...(heads ? {} : { words: hash(now.tiddler) }) };
    if (seen.words !== undefined) this.drew.set(title, (this.drew.get(title) ?? new Map<string, Fields>()).set(seen.words, now.tiddler));
    const sides: Record<DraftSide, Fields> = { base: then, mine, theirs, merged: met.ours };
    return { state: met.conflicts.length > 0 ? "clash" : "moved", changed, clashes: met.conflicts, seen: JSON.stringify(seen), side: (which, field) => this.spelled(sides[which], field) };
  }

  private spelled(fields: Fields, field: string): string { return new this.tw5.$tw.Tiddler(fields).getFieldString(field); }

  /**
   * THE DRAFT TAKES WHAT ITS READER SAW: the page as the preview read it (`seen`) joins the draft's words of this moment, and the fork point
   * moves there in the same write. Where both moved one line the draft keeps its own, and the other words stand beside it as a kept copy.
   * Answers false, and writes nothing, where the draft or either reading of the page cannot be found.
   */
  accept(title: string, seen: string): boolean {
    const { wiki, Tiddler } = this.tw5.$tw, draft = wiki.getTiddler(title), of = draft ? target(draft.fields) : "", from = this.forkOf(title);
    const to = asReading(seen), now = to && this.reading(title, to), base = from && this.pageAt(from);
    if (!draft || of === "" || !to || !now || base === undefined) return false;
    const met: OneMerge = oneMerge(of, words(base ?? {}), words(draft.fields), words(now));
    const standing = Object.fromEntries(Object.entries(draft.fields).filter(([name]) => NOT_WORDS.has(name)));
    const { title: _page, ...taken } = met.ours, before = spell(draft.fields), next = new Tiddler(taken, standing as Fields);
    const fork: ForkPoint = to.words === undefined ? { bag: to.bag, title: to.title, heads: to.heads } : { bag: to.bag, title: to.title, heads: [], page: words(now) };
    this.leaving.set(title, { fork, ...(spell(next.fields) === before ? {} : { not: before }) });
    wiki.addTiddler(next);
    if (met.conflicts.length > 0) {
      // The title names whose desk the copy rests on, the one who accepted; `modifier` keeps the hand that wrote the words.
      const who = String(wiki.getTiddler("$:/status/UserName")?.fields["text"] ?? "") || String(now["modifier"] ?? ""), digest = conflictWords(to.words === undefined ? to.heads : [to.words], met.merged, met.conflicts);
      const stamps = Object.fromEntries(Object.entries(now).filter(([name]) => STAMP_FIELDS.has(name)));
      wiki.addTiddler(new Tiddler(met.merged, stamps, { title: clashDraftTitle(of, who, digest), "draft.of": of, "draft.title": of,
        "lar-conflict-fields": met.conflicts.join(" "), "lar-conflict-words": digest }));
    }
    return true;
  }

  /** The page as a preview read it: at its heads, or by the words it drew. */
  private reading(draft: string, at: Reading): Fields | null {
    return at.words === undefined ? this.pageAt(at) ?? null : this.drew.get(draft)?.get(at.words) ?? null;
  }
}

function asReading(seen: string): Reading | undefined {
  try {
    const at = JSON.parse(seen) as Partial<Reading> | null;
    return at && typeof at.bag === "string" && typeof at.title === "string" && Array.isArray(at.heads) && at.heads.every((head) => typeof head === "string") && (at.words === undefined || typeof at.words === "string") ? at as Reading : undefined;
  } catch { return undefined; }
}

/** Seat the answers on the wiki its layers feed; the returned hand takes away these alone. */
export function seatDraftAnswers(wiki: object, answers: DraftAnswers): () => void {
  const seat = wiki as { draftAnswers?: DraftAnswers };
  seat.draftAnswers = answers;
  return () => { if (seat.draftAnswers === answers) delete seat.draftAnswers; };
}
