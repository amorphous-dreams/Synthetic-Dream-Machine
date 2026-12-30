/**
 * far-writes — A PAGE WRITTEN AT AN ADDRESS GOES TO THE WIKI THE ADDRESS NAMES.
 *
 * Such a page rests in the page's memory (`wiki-view.ts`), which leaves with the tab, and the face's own save road passes it by (`neverPersists`).
 * This listener sends the whole tiddler by the put or delete card (`@lararium/mesh/crossing/call`), the call any terminal speaks. The far
 * wiki lands it at the reading the hand began from and merges there. The face's own wiki, spelled out, takes the page under its plain title.
 *
 * IRIS-SPRITE'S DOMAIN (lar:///ha.ka.ba/shrine/sprite/iris): messages passed between causal islands, or to and from the whole causal
 * island of the Lararium.
 *
 * ONE SAVE OF A PAGE FLIES AT A TIME. What the hand types meanwhile leaves as the next one, standing on the save before it by that save's
 * own word. A copy that arrives from the far wiki reads as no hand's edit: it says what `arrived` says.
 *
 * WORDS THAT DO NOT LAND REST AS A DRAFT, TiddlyWiki's own, in the face's own wiki beside an alert that says why. A refusal ends the
 * save: the page shows what stands over there, and the person's words stay in the draft until they save or drop it. An answer gone
 * astray, or a wiki that shut, leaves the save waiting in this page's memory: it goes again under its own word as its wiki opens or at the
 * hand's next edit, and the draft leaves once the words landed, where nobody touched it since. The channel itself rests in no document.
 *
 * EACH WIKI RENAMES ITS OWN PAGES (lar:///ha.ka.ba/course/one-channel-between-wikis). TiddlyWiki's save and its rename both name the pair, so the
 * page hears it there. Words the hand changed land first, under the name they began from; then the far wiki gets its rename card, turns
 * every link it holds, takes the sections along and leaves a forwarder. The links of this face's own pages turn once that landed. A rename
 * turned down leaves the page at its first name with the hand's words in it.
 *
 * NO WIKI RENAMES A PAGE INTO ANOTHER WIKI, NOR ONTO A STANDING ONE. There the new page gets saved; the first one's delete, and every link to it, waits until that landed.
 *
 * DAM: no clock; one listener on the face's store and two on TiddlyWiki's hooks, all removed by `close`.
 */
import { landed, leaveCall, renameCall, saveCall, type Began, type CrossingAnswer, type CrossingCall, type CrossingDoor } from "@lararium/mesh/crossing/call";
import { clashDraftTitle, unseenDraftTitle } from "@lararium/mesh/draft-title";
import { rootAddressOf } from "@lararium/mesh/family";
import { STAMP_FIELDS } from "@lararium/mesh/field-form";
import { oneMerge } from "@lararium/mesh/one-merge";
import { addressIn, isFarPage, placeOfAddress, wikiStateTitle } from "./beside-scope.js";
import { hearChanges } from "./leave-the-walk.js";
import type { DraftAnswers } from "./draft-fork.js";
import { retitled } from "./ingest-gate.js";
import { leftDraftAlert, leftDraftAlertTitle } from "./left-draft.js";
import { holdsOwnCopies } from "./own-copy.js";
import { localFilter } from "./record-port-projection.js";
import { relinkCaught, type CaughtTiddler, type RelinkingWiki } from "./relink-caught.js";
import { asItsWikiSays, atItsAddress, type ViewedWiki, type ViewTw } from "./wiki-view.js";

type Fields = Readonly<Record<string, string>>;
type Loose = Readonly<Record<string, unknown>>;
interface Said { readonly fields: Loose }
type Hear = (next: Said, was?: Said) => Said;
/** A press on Edit, as TiddlyWiki's navigator hears it. */
interface Press { readonly param?: string; readonly tiddlerTitle?: string; readonly widget?: { readonly wiki?: unknown } }
/** The parts of a page's `$tw` that name a rename and the wikis beside it. */
interface Hooked { readonly hooks?: { addHook(name: string, hear: Hear | ((press: Press) => Press | false)): void; removeHook(name: string, hear: Hear | ((press: Press) => Press | false)): void }; readonly lares?: { readonly wikis?: { list(): ReadonlyArray<{ readonly word: string; readonly wiki: ViewedWiki }> } } }
interface Opened { readonly status: "opening" | "open" | "shut"; readonly why: string }
interface Arrived { readonly fields: Fields; readonly heads: readonly string[] }
export interface FarWritesOptions {
  /** The word the face's own wiki answers to. */
  readonly here: string;
  /** The wiki standing beside the face under this word, or null. */
  standing(word: string): Opened | null;
  /** Open one beside the face; null where the page cannot. */
  open(word: string): Opened | null;
  /** The far wiki's copy as it last arrived here, in that wiki's own words, and the heads it stood at; null where none arrived or none stands.
   *  Each arrival answers a value of its own, and the same value until the next. */
  arrived(address: string): Arrived | null;
  /** The house's own door for a call. */
  readonly door: CrossingDoor;
  /** A word no other save bears. */
  readonly mint: () => string;
}

/** The alert that says why a page written at an address did not land. */
export const farAlertTitle = (address: string): string => `$:/temp/lares/alert/far/${address}`;

/** A page as a hand left it: `page` as this wiki holds it, `words` as its own wiki says it; null where the hand took it away. */
interface Hand { readonly page: Record<string, unknown>; readonly words: Fields }
/** A far page's new name, still to land: the address it leaves, the ends its family's names add to that (blank for the page), and each member as the hand left it, under its first name. */
interface Rename { readonly from: string; readonly ends: readonly string[]; readonly pages: ReadonlyMap<string, Hand>; readonly hand: Hand | null }
/** One far page's save. `flight`: the call sent and not yet answered. `began`: the save that landed last and has not come back yet, null for a delete. `seen`: the arrived copy the last edit stood over. `after`: the saves that go before this one, not landed yet. `rename`: the names the page leaves, not landed yet. */
interface Road { readonly word: string; hand: Hand | null; moved: boolean; flies: boolean; flight?: { readonly call: CrossingCall; readonly hand: Hand | null }; began?: Began | null; seen?: Arrived | null; after?: Set<string>; uncalled?: true; rename?: Rename; draft?: { readonly title: string; says: string };
  /** The words that landed last, and the copy the far wiki had sent by then: until its next one comes, the page over there says these. */
  stood?: { readonly hand: Hand | null; readonly at: Arrived | null } }

/**
 * Whether what a field says now holds what a refused save said there: the hand went on from those words. An addition holds them whole. A
 * removal counts only where it stands nearer to them than to the page shown, since the hand edits what its editor showed.
 */
const wentOn = (refused: string, now: string, shown: string): boolean => {
  const apart = (a: string, b: string): { a: number; b: number } => {
    const most = Math.min(a.length, b.length);
    let head = 0, tail = 0;
    while (head < most && a[head] === b[head]) head++;
    while (tail < most - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
    return { a: a.length - head - tail, b: b.length - head - tail };
  };
  const from = apart(refused, now), over = apart(shown, now);
  return from.a === 0 || (from.b === 0 && from.a < Math.max(over.a, over.b));
};
const same = (a: Fields, b: Fields): boolean => {
  const names = (of: Fields): string[] => Object.keys(of).filter((name) => name !== "title" && name !== "bag" && name !== "revision" && !STAMP_FIELDS.has(name));
  return names(a).length === names(b).length && names(a).every((name) => a[name] === b[name]);
};

export function sendFarWrites<W extends ViewedWiki>(tw: ViewTw<W>, options: FarWritesOptions) {
  const face = tw.wiki, roads = new Map<string, Road>();
  let closed = false;
  const put = (fields: Record<string, unknown>): void => face.addTiddler(new tw.Tiddler(fields));
  const drop = (title: string): void => { if (face.tiddlerExists(title)) face.deleteTiddler(title); };
  const strings = (fields: Record<string, unknown>): Record<string, string> => (new tw.Tiddler(fields) as unknown as { getFieldStrings(): Record<string, string> }).getFieldStrings();
  /** An arrived copy as this wiki holds it. It comes as strings, and its lists must read as lists before their titles turn. */
  const held = (address: string, word: string, fields: Fields): Record<string, unknown> => ({ ...atItsAddress(word, new tw.Tiddler(fields).fields), title: address });
  const say = (address: string, why: string, kind: "far-write" | "far-stays" = "far-write"): void => put({ title: farAlertTitle(address), tags: ["$:/tags/Alert"], component: "lararium", "alert-kind": kind, ...face.getModificationFields(),
    text: kind === "far-stays" ? why : `<$text text="${quoted(address)}"/> did not land: ${why}` });
  const handAt = (address: string, word: string): Hand | null => {
    const held = face.getTiddler(address);
    return held === undefined ? null : { page: held.fields, words: strings(asItsWikiSays(word, held.fields)) };
  };

  /** The drafts this hand's deletes left in the wikis beside, and whether each came in yet: its line leaves once the draft did. */
  const left = new Map<string, boolean>();
  /** A delete landed over words this hand never read: a line names the draft that holds them over there. */
  const names = (address: string, { word }: Road, answer: CrossingAnswer): void => {
    const title = answer.status === "answered" ? (answer.answer["covered"] as { draftTitle?: unknown } | undefined)?.draftTitle : undefined;
    if (typeof title !== "string") return;
    const draft = addressIn(word, title);
    left.set(draft, options.arrived(draft) !== null);
    put({ ...leftDraftAlert({ page: address, draft }), ...face.getModificationFields() });
  };
  const untouched = ({ title, says }: { title: string; says: string }): boolean => { const held = face.getTiddler(title); return held !== undefined && JSON.stringify(strings(held.fields)) === says; };
  /** The draft leaves where nobody touched it since it was laid, or has it open. */
  const views = (): ReadonlyArray<{ readonly word: string; readonly wiki: ViewedWiki }> => (tw as unknown as Hooked).lares?.wikis?.list() ?? [];
  /** The renames TiddlyWiki named in this turn: the address a page leaves, and the one it takes. */
  const named = new Map<string, { readonly to: string; readonly by: "its wiki" | "a save" }>();
  /** The links that turn once the page saved at this address landed, each as TiddlyWiki asked for it. */
  const links = new Map<string, Array<() => void>>();
  /** TiddlyWiki renames `before` to what `next` says: hear which far page that means. */
  const hears = <T extends { readonly fields: Loose }>(next: T, before: { readonly fields: Loose } | undefined, from: string): T => {
    const to = String(next.fields["title"] ?? "").trim();
    if (before === undefined || from === "" || to === "" || from === to) return next;
    const title = String(before.fields["title"]), view = face.getTiddler(title) === before ? null : views().find(({ wiki }) => wiki.getTiddler(title) === before);
    if (view === undefined) return next;
    const [left, takes] = view === null ? [from, to] : [addressIn(view.word, from), addressIn(view.word, to)];
    const at = isFarPage(left) ? placeOfAddress(left) : null, goes = isFarPage(takes) ? placeOfAddress(takes) : null;
    if (at === null || goes === null || at.word === options.here || goes.word === options.here || goes.title === "" || !face.tiddlerExists(left)) return next;
    named.set(left, { to: takes, by: at.word === goes.word && !face.tiddlerExists(takes) && options.arrived(takes) === null ? "its wiki" : "a save" });
    return next;
  };
  const undraft = (road: Road): void => { if (road.draft && untouched(road.draft)) face.deleteTiddler(road.draft.title); delete road.draft; };
  /** What the page said before the words still on their way: a rename's own page, the words that landed and have not come back yet, or the copy the hand saw. */
  const beginning = (address: string, road: Road): Record<string, unknown> | null =>
    road.rename ? road.rename.hand?.page ?? null
    : road.stood && road.stood.at === road.seen ? road.stood.hand?.page ?? null
    : road.seen ? held(address, road.word, road.seen.fields) : null;
  const forks = (): DraftAnswers | undefined => (face as { draftAnswers?: DraftAnswers }).draftAnswers;
  /**
   * A SAVE KEEPS A COPY OF ITS WORDS until it lands: a draft in this wiki's own working layer, so they outlive the tab. Each copy wears a name
   * of its own, since two tabs may save one page. It belongs to the save, so TiddlyWiki's Edit passes over it (`modules/draft-labels`), and
   * a copy that left never says that the person let the words go.
   */
  const keeps = (address: string, road: Road): boolean => {
    // A rename that waits holds no words of its own: they landed under the first name, or wait there.
    if (road.hand === null || (road.rename?.hand && same(road.rename.hand.words, road.hand.words))) { undraft(road); return false; }
    const who = String(face.getTiddler("$:/status/UserName")?.fields["text"] ?? ""), copy = (digest: string): string => who === "" ? unseenDraftTitle(address, digest) : clashDraftTitle(address, who, digest);
    const title = road.draft && untouched(road.draft) ? road.draft.title : copy(options.mint().replace(/[^0-9a-f]/g, ""));
    forks()?.began(title, address, beginning(address, road));
    put({ ...road.hand.page, title, "draft.of": address, "draft.title": address });
    road.draft = { title, says: JSON.stringify(strings(face.getTiddler(title)!.fields)) };
    return true;
  };
  /** Links turn, in a waiting copy too, and that copy still reads as untouched. */
  /** How many saves landed from here in each page's family: a count, so a section turned away knows whether a caller landed since it left. */
  const landings = new Map<string, number>();
  /**
   * A NEW SECTION SAVED BEFORE THE PAGE THAT CALLS IT waits for that page. The far wiki takes a section only once its page's text calls it, and a
   * person presses the inner box first. The caller may stand as a section too, so any save of that family wakes it. True where it waits;
   * false where one landed since it left, so it goes again at once.
   */
  const waitsForItsPage = (address: string, road: Road, before: number): boolean => {
    if ((landings.get(rootAddressOf(address)) ?? 0) !== before) return false;
    road.uncalled = true;
    keeps(address, road);
    say(address, `<$text text="${quoted(address)}"/> waits for its page. Save the page that calls it, and it goes along. Your words rest in a draft until then.`, "far-stays");
    return true;
  };
  const turning = (turn: () => void): void => {
    const copies = [...roads.values()].flatMap(({ draft }) => draft && untouched(draft) ? [draft] : []);
    turn();
    for (const copy of copies) copy.says = JSON.stringify(strings(face.getTiddler(copy.title)!.fields));
  };
  /** The hand's words stand as a draft, and the alert says why. */
  const draft = (address: string, road: Road, why: string): void => say(address, `${why}${keeps(address, road) ? " Your words rest in a draft." : ""}`);
  /** The page shows what stands over there. */
  const back = (address: string, word: string): void => {
    const stands = options.arrived(address);
    if (stands !== null) put(held(address, word, stands.fields)); else drop(address);
  };
  /** The page and its sections stand at their first names again, with the words the hand gave them. */
  const unnames = (address: string, { word, rename }: Road & { rename: Rename }): void => {
    for (const end of rename.ends) {
      const page = rename.pages.get(rename.from + end);
      if (page) put(page.page); else back(rename.from + end, word);
      drop(address + end);
    }
  };
  /** The draft each refused page left last, the words it holds, and the far copy those words began from. */
  const refused = new Map<string, { title: string; says: string; at: Arrived | null }>();
  /**
   * ONE REFUSED PAGE KEEPS ONE DRAFT OF THE NEWEST WORDS. A focused editor keeps its text while the page beneath turns back, so the next key
   * brings the refused words along. They fold into the first draft where they hold all of it: a field gone on from, or one the page let go,
   * which the draft still says. Words that hold less, another beginning, or a draft a hand touched: each keeps a draft of its own.
   */
  const folds = (address: string, road: Road): void => {
    const now = road.draft, was = refused.get(address), at = road.seen ?? null;
    if (!now) return;
    refused.set(address, { ...now, at });
    if (was === undefined || was.title === now.title || was.at !== at || !untouched(was) || !untouched(now)) return;
    const [before, after] = [strings(face.getTiddler(was.title)!.fields), strings(face.getTiddler(now.title)!.fields)];
    const shown: Fields = { ...(at === null ? {} : strings(held(address, road.word, at.fields))), title: was.title, "draft.of": address, "draft.title": address };
    // The words the hand went on from stand inside the new ones already, so the first draft claims them no second time.
    const ours = Object.fromEntries(Object.entries(before).filter(([name, words]) => !wentOn(words, after[name] ?? "", shown[name] ?? "")));
    const { merged, conflicts } = oneMerge(was.title, shown, { ...shown, ...ours }, after);
    if (conflicts.length > 0) return;
    put({ ...merged, title: was.title });
    undraft(road);
    refused.set(address, { title: was.title, says: JSON.stringify(strings(face.getTiddler(was.title)!.fields)), at });
  };
  /** A save that ended without landing: the draft holds the words, and what waited for it stays as it stood. */
  const ends = (address: string, road: Road, why: string): void => {
    if (road.rename) {
      const { from, hand } = road.rename;
      if (road.hand !== null && hand !== null && !same(hand.words, road.hand.words)) draft(address, road, why); else undraft(road);
      drop(farAlertTitle(address)); roads.delete(address);
      unnames(address, road as Road & { rename: Rename });
      say(from, `<$text text="${quoted(from)}"/> keeps its name: ${why}${road.draft ? " What you wrote since rests in a draft." : ""}`, "far-stays");
      return;
    }
    draft(address, road, why);
    // A draft the hand opened meanwhile began at words that never landed: it begins at the page beneath them now, and the same words rest once.
    const own = face.findDraft(address), copy = road.draft && face.getTiddler(road.draft.title);
    if (own !== undefined && own !== road.draft?.title) {
      const { fields } = face.getTiddler(own)!;
      forks()?.began(own, address, beginning(address, road));
      put({ ...fields });
      if (copy && same(strings(fields), strings(copy.fields))) undraft(road);
    }
    folds(address, road);
    roads.delete(address); links.delete(address);
    back(address, road.word);
    for (const [left, waits] of [...roads]) {
      if (!waits.after?.has(address)) continue;
      roads.delete(left); drop(farAlertTitle(left));
      if (waits.rename) { unnames(left, waits as Road & { rename: Rename }); back(address, road.word); } else back(left, waits.word);
    }
  };
  /** The far wiki renamed its page: the links of the face's own pages follow, as its own Relink turns them. */
  const follows = (address: string, { from, ends: members }: Rename): void => {
    const wiki = face as unknown as RelinkingWiki;
    if (typeof wiki.relinkTiddler !== "function") return;
    // The page reads as standing under both names, so the pass turns links and carries no section: the far wiki carried those.
    const both = new Map([[from, new tw.Tiddler({ title: from }) as unknown as CaughtTiddler]]);
    turning(() => { for (const [title, turns] of relinkCaught<CaughtTiddler>(wiki, members.map((end) => [from + end, address + end] as const), both)) if (!isFarPage(title)) face.addTiddler(turns); });
  };
  /** A page landed: what waited for it alone goes now. */
  const lets = (address: string): void => {
    const turns = links.get(address) ?? [];
    links.delete(address);
    turning(() => { for (const turn of turns) turn(); });
    for (const [left, leave] of [...roads]) {
      if (leave.uncalled && left !== address && rootAddressOf(left) === rootAddressOf(address)) delete leave.uncalled;
      else if (!leave.after?.delete(address) || leave.after.size > 0) continue;
      else delete leave.after;
      if (options.standing(leave.word)?.status === "open") void send(left, leave);
    }
  };

  /** The call the hand's page asks for now; null where it says what the last one said. */
  const next = (address: string, road: Road, before: Hand | null | undefined): CrossingCall | null => {
    const began: Began | null = road.began !== undefined ? road.began : options.arrived(address);
    if (road.rename) return renameCall(road.rename.from, address, options.mint());
    if (road.hand === null) return began === null ? null : leaveCall(address, began, undefined, options.mint());
    if (before && same(before.words, road.hand.words)) return null;
    return saveCall({ address, once: options.mint(), fields: road.hand.words, ...(began === null ? {} : { began }) });
  };
  /** Iris-Sprite's domain: send this page's saves, one after the other, until none waits or one does not land. */
  const send = async (address: string, road: Road): Promise<void> => {
    if (road.flies || road.after || road.uncalled || closed) return;
    road.flies = true;
    let last: Hand | null | undefined;
    try {
      while (!closed) {
        if (road.flight === undefined) {
          const call = road.moved ? next(address, road, last) : null;
          road.moved = false;
          if (call === null) break;
          road.flight = { call, hand: road.rename ? road.rename.hand : road.hand };
        }
        const { call, hand } = road.flight, pageLanded = landings.get(rootAddressOf(address)) ?? 0;
        let answer: CrossingAnswer;
        try { answer = await options.door(call.word, call.params); }
        catch (fault) { if (!closed) draft(address, road, `no answer came from its wiki ''${road.word}'' (${fault instanceof Error ? fault.message : String(fault)}). It goes again as that wiki opens.`); return; }
        if (closed) return;
        delete road.flight;
        if (!landed(answer) && hand !== null && !road.rename && uncalled(answer)) {
          road.moved = true;
          if (waitsForItsPage(address, road, pageLanded)) return;
          last = undefined;
          continue;
        }
        if (!landed(answer)) { ends(address, road, turned(road.word, answer)); const line = hand === null ? stays(address, road.word, answer) : null; if (line !== null) say(address, line, "far-stays"); return; }
        if (hand !== null) landings.set(rootAddressOf(address), (landings.get(rootAddressOf(address)) ?? 0) + 1);
        if (road.rename) { const done = road.rename; delete road.rename; road.moved = true; road.stood = { hand: done.hand, at: options.arrived(address) }; drop(farAlertTitle(done.from)); follows(address, done); }
        if (hand === null) names(address, road, answer);
        last = hand;
        if (call.word !== "rename") road.stood = { hand, at: options.arrived(address) };
        road.began = hand === null ? null : { after: call.params["once"]! };
      }
      undraft(road);
      drop(farAlertTitle(address));
      if (road.began === undefined) roads.delete(address);
      lets(address);
    } finally { road.flies = false; }
  };

  /** A hand moved the page at `address`; what leaves its name, by a delete or for a forwarder, waits for the page saved in its place. */
  const moves = (address: string, word: string, first?: string): void => {
    let road = roads.get(address);
    if (road === undefined) roads.set(address, road = { word, hand: null, moved: false, flies: false });
    Object.assign(road, { hand: handAt(address, word), moved: true, seen: options.arrived(address) });
    if (first !== undefined) road.after = new Set([first]); else if (!road.rename) delete road.after;
    delete road.uncalled;
    leaves(address, road);
  };
  /** Send what waits at `address`, opening its wiki where that sleeps. */
  const leaves = (address: string, road: Road): void => {
    const opened = options.standing(road.word) ?? options.open(road.word);
    if (opened === null) ends(address, road, `no wiki ''${road.word}'' opens from here.`);
    else if (opened.status === "shut") draft(address, road, shut(road.word, opened));
    else {
      // The tab may close or fall before the answer comes, so the words keep a copy until then. The wait mark counts the save, and no alert
      // speaks. A draft open in that wiki saves at each key and rests there, so it keeps none here.
      if (road.hand?.page["draft.of"] === undefined) keeps(address, road);
      if (opened.status === "open") void send(address, road);
    }
  };
  /** The hand gave a far page a new name: its changed words go first, under the first name, then the far wiki renames its own page. */
  const renames = (from: string, to: string, word: string, moved: readonly string[]): void => {
    const pages = new Map<string, Hand>(), edited: string[] = [];
    const members = [...new Set(["", ...moved.map((address) => address.slice((address.startsWith(to) ? to : from).length))])];
    const [was, is] = [placeOfAddress(from)!.title, placeOfAddress(to)!.title];
    for (const end of members) {
      const held = face.getTiddler(to + end);
      if (held === undefined) continue;
      const fields = retitled({ ...asItsWikiSays(word, held.fields), title: is + end }, was + end);
      const page = { ...atItsAddress(word, fields), title: from + end }, hand: Hand = { page, words: strings(fields) };
      pages.set(from + end, hand);
      const stands = options.arrived(from + end), before = roads.get(from + end);
      if (before !== undefined ? before.hand === null || !same(hand.words, before.hand.words) : stands === null || !same(hand.words, stands.fields)) edited.push(from + end);
    }
    const waits = new Set([...edited, ...members.map((end) => from + end).filter((address) => { const road = roads.get(address); return road !== undefined && (road.flies || road.moved || road.flight !== undefined); })]);
    const hand = handAt(to, word), road: Road = { word, hand, moved: true, flies: false, rename: { from, ends: members, pages, hand }, ...(waits.size > 0 ? { after: waits } : {}) };
    roads.set(to, road);
    for (const address of edited) {
      const saves = roads.get(address) ?? { word, hand: null, moved: false, flies: false };
      roads.set(address, saves);
      Object.assign(saves, { hand: pages.get(address)!, moved: true, seen: options.arrived(address) });
      leaves(address, saves);
    }
    if (roads.get(to) === road) leaves(to, road);
  };

  const onChange = (changes: Record<string, unknown>): void => {
    for (const [draft, came] of [...left]) {
      if (options.arrived(draft) !== null) left.set(draft, true);
      else if (came) { left.delete(draft); drop(leftDraftAlertTitle(draft)); }
    }
    const gone: Array<readonly [address: string, word: string]> = [], pairs = [...named], held = new Set<string>();
    named.clear();
    // A page left its name where nothing stands there, or the forwarder a ticked rename lays (`widgets/rename-forwards.ts`).
    const gave = (from: string, to: string): boolean => { const stands = face.getTiddler(from); return stands === undefined || stands.fields["forward-to"] === to; };
    const turns = pairs.filter(([from, { to, by }]) => by === "its wiki" && gave(from, to) && face.getTiddler(to) !== undefined).map(([from, { to }]) => {
      const family = [...Object.keys(changes), ...face.allTitles()].filter((address) => [from, to].some((root) => address === root || address.startsWith(`${root}#/`)));
      for (const address of family) held.add(address);
      return () => renames(from, to, placeOfAddress(from)!.word, family);
    });
    const first = new Map(pairs.filter(([, { by }]) => by === "a save").filter(([from, { to }]) => gave(from, to)).map(([from, { to }]) => [from, to]));
    for (const address of Object.keys(changes)) {
      if (held.has(address)) continue;
      if (!isFarPage(address)) continue;
      const place = placeOfAddress(address), written = face.getTiddler(address);
      if (place === null || place.title === "") { if (written === undefined) drop(farAlertTitle(address)); else say(address, "it names no page this page can reach. Give it another name to keep it here."); continue; }
      if (place.word === options.here) {
        if (written === undefined) { drop(farAlertTitle(address)); continue; }
        if (face.tiddlerExists(place.title)) { say(address, "a page of that name already stands here. Give it another name to keep it here."); continue; }
        put(asItsWikiSays(place.word, written.fields));
        face.deleteTiddler(address);
        continue;
      }
      // A story list, a question or an alert of that wiki belongs to this page and waits for nobody.
      if (localFilter(place.title)) continue;
      const arrived = options.arrived(address), road = roads.get(address), hand = handAt(address, place.word);
      // The far wiki's own copy, come in: whatever this hand landed before stands in it.
      if (arrived !== road?.seen && (arrived === null ? hand === null : hand !== null && same(hand.words, arrived.fields))) {
        // A page that left this person's view leaves nothing for its line to speak of.
        if (hand === null && face.getTiddler(farAlertTitle(address))?.fields["alert-kind"] === "far-stays") drop(farAlertTitle(address));
        // An answer that got lost came as the page itself, so nothing waits on it.
        if (road?.flight && !road.flies && !road.rename && arrived !== null) { undraft(road); drop(farAlertTitle(address)); roads.delete(address); lets(address); }
        else if (road !== undefined && !road.flies && !road.moved && road.flight === undefined) roads.delete(address);
        continue;
      }
      // A page laid again as this hand last sent it says nothing new.
      if (hand !== null && road?.hand && !road.moved && !road.flies && road.flight === undefined && same(hand.words, road.hand.words)) continue;
      if (hand === null || first.has(address)) { gone.push([address, place.word]); continue; }
      moves(address, place.word);
    }
    for (const turn of turns) turn();
    // The page saved in its place may have found no wiki by now, so the first one stays.
    for (const [address, word] of gone) { const to = first.get(address); if (to === undefined || roads.has(to)) moves(address, word, to); else back(address, word); }
    // A wiki that opened, or shut, speaks for every page that waits on it.
    for (const [address, road] of [...roads]) {
      if (!Object.hasOwn(changes, wikiStateTitle(road.word)) || road.flies || !(road.moved || road.flight)) continue;
      const opened = options.standing(road.word);
      if (opened?.status === "shut") draft(address, road, shut(road.word, opened));
      else if (opened?.status === "open") void send(address, road);
    }
  };
  /** Whether a draft holds the words of a save still on its way (`modules/draft-labels`). */
  face.underWay = (title) => [...roads.values()].some(({ draft }) => draft?.title === title);
  const quiet = hearChanges(face as Parameters<typeof hearChanges<Record<string, unknown>>>[0], onChange);
  face.linksWait = (address, turn) => {
    const pair = named.get(address);
    if (pair?.by === "a save") links.set(pair.to, [...links.get(pair.to) ?? [], turn]);
    return pair !== undefined;
  };
  const own = face.relinkTiddler?.bind(face);
  if (own) face.relinkTiddler = (from, to, asked) => { const turn = (): void => own(from, to, asked); if (!face.linksWait!(from, turn)) turning(turn); };
  const { hooks } = tw as unknown as Hooked;
  const saves: Hear = (next, was) => hears(next, was, String(was?.fields["draft.of"] ?? "").trim()), renamesOne: Hear = (next, was) => hears(next, was, String(was?.fields["title"] ?? ""));
  /** Edit on a page whose words got refused opens the draft that holds them, in this face's own story. */
  const edits = (press: Press): Press | false => {
    const title = press.param ?? press.tiddlerTitle ?? "", view = views().find(({ wiki }) => wiki === press.widget?.wiki);
    const draft = refused.get(view === undefined ? title : addressIn(view.word, title))?.title;
    if (draft === undefined || !face.tiddlerExists(draft)) return press;
    new (tw as unknown as { Story: new (at: { wiki: unknown }) => { navigateTiddler(title: string): void } }).Story({ wiki: face }).navigateTiddler(draft);
    return false;
  };
  hooks?.addHook("th-editing-tiddler", edits); hooks?.addHook("th-saving-tiddler", saves); hooks?.addHook("th-renaming-tiddler", renamesOne);

  return {
    /** The far pages whose words have not landed. */
    waiting: (): string[] => [...roads].filter(([, road]) => road.flies || road.moved || road.flight !== undefined).map(([address]) => address),
    close: (): void => { closed = true; hooks?.removeHook("th-editing-tiddler", edits); hooks?.removeHook("th-saving-tiddler", saves); hooks?.removeHook("th-renaming-tiddler", renamesOne); quiet(); delete face.underWay; },
  };
}
/**
 * A WIKI THAT SENDS NOTHING ACROSS SAYS SO. An engine that seats no `sendFarWrites` (a worker's, where a reaction or a startup action may
 * write) keeps another wiki's page in memory alone, so a notice names the page, and leaves with it. No draft forms: an action that runs at
 * every start would lay one more each time.
 */
export function farPageStays(tw: { readonly wiki: unknown; readonly Tiddler: unknown }, address: string): void {
  const wiki = tw.wiki as ViewedWiki, Tiddler = tw.Tiddler as ViewTw["Tiddler"], place = placeOfAddress(address);
  if (wiki.linksWait !== undefined) return;
  const alert = farAlertTitle(address);
  if (!wiki.tiddlerExists(address)) { if (wiki.tiddlerExists(alert)) wiki.deleteTiddler(alert); return; }
  const page = `<$text text="${quoted(address)}"/>`, at = place === null ? "that wiki" : `''${place.word}''`;
  wiki.addTiddler(new Tiddler({ title: alert, tags: ["$:/tags/Alert"], component: "lararium", "alert-kind": "far-write", ...wiki.getModificationFields(),
    text: `${page} did not land: an action wrote it here, and this wiki sends no page to another one. It lasts until this wiki next starts. Write it in ${at} itself.` }));
}
const quoted = (address: string): string => address.replace(/"/g, "&quot;");
/**
 * The line for a page the far wiki kept after a hand deleted it, since that hand holds no copy there to take away; null for any other answer.
 * The door names the layer a hiding mark would land in (`hides-in`). In the person's own layer it hides the page from them alone, so the line
 * offers the press the wiki's own page offers (`own-copy.ts`); in a shared layer it would hide it from every reader, and no press stands.
 */
const stays = (address: string, word: string, said: CrossingAnswer): string | null => {
  if (said.status === "refused" || said.answer["refusal"] !== "delete-mode-needed") return null;
  const page = `<$text text="${quoted(address)}"/>`;
  return holdsOwnCopies(String(said.answer["hides-in"] ?? ""))
    ? `${page} still stands. Others share it in ''${word}'', and you may not take it away for everybody. <$button class="tc-btn-invisible tc-tiddlylink"><$action-call $word="delete" title="${quoted(address)}" way="kapae" family="true"/>Hide it from my view</$button>`
    : `${page} came with ''${word}'' or rests with others there, so it still stands. To change what everybody reads, edit it.`;
};
const shut = (word: string, { why }: Opened): string => `the wiki ''${word}'' did not open (${why}). It goes again as that wiki opens.`;
/** A wiki that turned a section away because no page there calls it yet. */
const uncalled = (said: CrossingAnswer): boolean => {
  const by = said.status === "refused" ? said.reason : String(said.answer["refusal"] ?? "");
  return by === "family-joins-by-text" || (said.status === "refused" && (said.detail ?? "").includes("family-joins-by-text:"));
};
/** Why a wiki turned a save down, in its own words where it gave some. */
const turned = (word: string, said: CrossingAnswer): string => {
  if (said.status === "refused") return `the wiki ''${word}'' turned it down (${said.detail ?? said.reason}).`;
  const { decision, refusal, why, restWhy, restCode } = said.answer;
  if (refusal === "rename-source-layer") return `others share it in ''${word}'', or it came with that wiki, so it takes no new name from you.`;
  if (decision === "exists" || refusal === "rename-target-stands") return `a page of that name already stands in ''${word}''.`;
  return `the wiki ''${word}'' turned it down (${String(why ?? restWhy ?? restCode ?? decision)}).`;
};
