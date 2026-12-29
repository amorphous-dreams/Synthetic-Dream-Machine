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
 * A DELETE WAITS FOR THE PAGES MADE BESIDE IT. TiddlyWiki renames by one turn that makes the new page and deletes the one before, so a delete
 * goes only once every page made in its turn landed. Where one gets turned down, the deleted page shows again and nothing leaves over there.
 *
 * DAM: no clock; one listener on the face's store, removed by `close`.
 */
import { landed, leaveCall, saveCall, type Began, type CrossingAnswer, type CrossingCall, type CrossingDoor } from "@lararium/mesh/crossing/call";
import { STAMP_FIELDS } from "@lararium/mesh/field-form";
import { isFarPage, placeOfAddress, wikiStateTitle } from "./beside-scope.js";
import type { DraftAnswers } from "./draft-fork.js";
import { holdsOwnCopies } from "./own-copy.js";
import { localFilter } from "./record-port-projection.js";
import { asItsWikiSays, atItsAddress, type ViewedWiki, type ViewTw } from "./wiki-view.js";

type Fields = Readonly<Record<string, string>>;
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
/** One far page's save. `flight`: the call sent and not yet answered. `began`: the save that landed last and has not come back yet, null for a delete. `seen`: the arrived copy the last edit stood over. `after`: the pages made in the same turn as this delete, not landed yet. */
interface Road { readonly word: string; hand: Hand | null; moved: boolean; flies: boolean; flight?: { readonly call: CrossingCall; readonly hand: Hand | null }; began?: Began | null; seen?: Arrived | null; after?: Set<string>; draft?: { readonly title: string; readonly says: string } }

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

  const untouched = ({ title, says }: { title: string; says: string }): boolean => { const held = face.getTiddler(title); return held !== undefined && JSON.stringify(strings(held.fields)) === says; };
  /** The draft leaves where nobody touched it since it opened. */
  const undraft = (road: Road): void => { if (road.draft && untouched(road.draft)) face.deleteTiddler(road.draft.title); delete road.draft; };
  /** The hand's words stand as a draft of the far page, and the alert says why. */
  const draft = (address: string, road: Road, why: string): void => {
    undraft(road);
    if (road.hand !== null) {
      const title = face.generateDraftTitle(address);
      if (road.seen) (face as { draftAnswers?: DraftAnswers }).draftAnswers?.began(title, held(address, road.word, road.seen.fields));
      put({ ...road.hand.page, title, "draft.of": address, "draft.title": address });
      road.draft = { title, says: JSON.stringify(strings(face.getTiddler(title)!.fields)) };
    }
    say(address, `${why}${road.hand === null ? "" : " Your words rest in a draft."}`);
  };
  /** The page shows what stands over there. */
  const back = (address: string, word: string): void => {
    const stands = options.arrived(address);
    if (stands !== null) put(held(address, word, stands.fields)); else drop(address);
  };
  /** A save that ended without landing: the draft holds the words, and a page deleted beside it stays. */
  const ends = (address: string, road: Road, why: string): void => {
    draft(address, road, why);
    roads.delete(address);
    back(address, road.word);
    for (const [left, leave] of [...roads]) if (leave.after?.has(address)) { roads.delete(left); drop(farAlertTitle(left)); back(left, leave.word); }
  };
  /** A page landed: the deletes that waited for it alone go now. */
  const lets = (address: string): void => {
    for (const [left, leave] of [...roads]) {
      if (!leave.after?.delete(address) || leave.after.size > 0) continue;
      delete leave.after;
      if (options.standing(leave.word)?.status === "open") void send(left, leave);
    }
  };

  /** The call the hand's page asks for now; null where it says what the last one said. */
  const next = (address: string, road: Road, before: Hand | null | undefined): CrossingCall | null => {
    const began: Began | null = road.began !== undefined ? road.began : options.arrived(address);
    if (road.hand === null) return began === null ? null : leaveCall(address, began, undefined, options.mint());
    if (before && same(before.words, road.hand.words)) return null;
    return saveCall({ address, once: options.mint(), fields: road.hand.words, ...(began === null ? {} : { began }) });
  };
  /** Iris-Sprite's domain: send this page's saves, one after the other, until none waits or one does not land. */
  const send = async (address: string, road: Road): Promise<void> => {
    if (road.flies || road.after || closed) return;
    road.flies = true;
    let last: Hand | null | undefined;
    try {
      while (!closed) {
        if (road.flight === undefined) {
          const call = road.moved ? next(address, road, last) : null;
          road.moved = false;
          if (call === null) break;
          road.flight = { call, hand: road.hand };
        }
        const { call, hand } = road.flight;
        let answer: CrossingAnswer;
        try { answer = await options.door(call.word, call.params); }
        catch (fault) { if (!closed) draft(address, road, `no answer came from its wiki ''${road.word}'' (${fault instanceof Error ? fault.message : String(fault)}). It goes again as that wiki opens.`); return; }
        if (closed) return;
        delete road.flight;
        if (!landed(answer)) { ends(address, road, turned(road.word, answer)); const line = hand === null ? stays(address, road.word, answer) : null; if (line !== null) say(address, line, "far-stays"); return; }
        last = hand;
        road.began = hand === null ? null : { after: call.params["once"]! };
      }
      undraft(road);
      drop(farAlertTitle(address));
      if (road.began === undefined) roads.delete(address);
      lets(address);
    } finally { road.flies = false; }
  };

  /** A hand moved the page at `address`; a delete waits for the pages `made` in its turn. */
  const moves = (address: string, word: string, made?: ReadonlySet<string>): void => {
    let road = roads.get(address);
    if (road === undefined) roads.set(address, road = { word, hand: null, moved: false, flies: false });
    const opened = options.standing(word) ?? options.open(word);
    Object.assign(road, { hand: handAt(address, word), moved: true, seen: options.arrived(address) });
    if (made?.size) road.after = new Set(made); else delete road.after;
    if (road.draft) undraft(road);
    if (opened === null) ends(address, road, `no wiki ''${word}'' opens from here.`);
    else if (opened.status === "open") void send(address, road);
    else if (opened.status === "shut") draft(address, road, shut(word, opened));
  };

  const onChange = (changes: Record<string, unknown>): void => {
    const made = new Set<string>(), left: Array<readonly [address: string, word: string]> = [];
    for (const address of Object.keys(changes)) {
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
        if (road !== undefined && !road.flies && !road.moved && road.flight === undefined) roads.delete(address);
        continue;
      }
      if (hand === null) { left.push([address, place.word]); continue; }
      if (arrived === null && road === undefined) made.add(address);
      moves(address, place.word);
    }
    // A page made here that found no wiki to go to has ended by now, so what its turn deleted stays.
    for (const [address, word] of left) if ([...made].every((page) => roads.has(page))) moves(address, word, made); else back(address, word);
    // A wiki that opened, or shut, speaks for every page that waits on it.
    for (const [address, road] of [...roads]) {
      if (!Object.hasOwn(changes, wikiStateTitle(road.word)) || road.flies || !(road.moved || road.flight)) continue;
      const opened = options.standing(road.word);
      if (opened?.status === "shut") draft(address, road, shut(road.word, opened));
      // A person who dropped the draft let the words go.
      else if (opened?.status === "open") { if (road.draft && !face.tiddlerExists(road.draft.title)) { road.hand = null; delete road.draft; ends(address, road, "its draft left."); drop(farAlertTitle(address)); } else void send(address, road); }
    }
  };
  face.addEventListener("change", onChange);

  return {
    /** The far pages whose words have not landed. */
    waiting: (): string[] => [...roads].filter(([, road]) => road.flies || road.moved || road.flight !== undefined).map(([address]) => address),
    close: (): void => { closed = true; face.removeEventListener("change", onChange); },
  };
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
/** Why a wiki turned a save down, in its own words where it gave some. */
const turned = (word: string, said: CrossingAnswer): string => {
  if (said.status === "refused") return `the wiki ''${word}'' turned it down (${said.detail ?? said.reason}).`;
  const { decision, why, restWhy, restCode } = said.answer;
  if (decision === "exists") return `a page of that name already stands in ''${word}''.`;
  return `the wiki ''${word}'' turned it down (${String(why ?? restWhy ?? restCode ?? decision)}).`;
};
