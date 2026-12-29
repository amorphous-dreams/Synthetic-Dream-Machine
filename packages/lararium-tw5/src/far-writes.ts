/**
 * far-writes — A PAGE WRITTEN AT AN ADDRESS GOES TO THE WIKI THE ADDRESS NAMES.
 *
 * Such a page rests in the page's memory (`wiki-view.ts`), which leaves with the tab, and the face's own save road passes it by (`neverPersists`).
 * This listener sends it by the put or delete card (`@lararium/mesh/crossing/call`), the call any terminal speaks. The far wiki lands the
 * save at the reading the hand began from and merges there. The face's own wiki, spelled out, takes the page under its plain title.
 *
 * IRIS-SPRITE'S DOMAIN (lar:///ha.ka.ba/shrine/sprite/iris): messages passed between causal islands, or to and from the whole causal
 * island of the Lararium.
 *
 * ONE SAVE OF A PAGE FLIES AT A TIME. What the hand types meanwhile leaves as the next one, standing on the save before it by that save's
 * own word. A copy that arrives from the far wiki reads as no hand's edit: it says what `arrived` says.
 *
 * WHAT COULD NOT LAND WAITS as a msg in the face's own wiki (`@lararium/mesh/crossing/waiting`), so it outlives the tab. It goes again as
 * its wiki opens, as the page boots, at the hand's next edit, or when a person asks (`again`); a refusal goes again at a person's word or
 * edit alone. A save that lands leaves no msg.
 *
 * TWO DEVICES OF ONE FACE BOTH HOLD THE MSG. Each sending names the save's own word, so the second meets the first wherever the far wiki's
 * documents have met; two that send before those meet each land the words. Nothing here closes that gap.
 *
 * DAM: no clock; one listener on the face's store, removed by `close`.
 */
import { landed, leaveCall, saveCall, wordsOf, type Began, type CrossingAnswer, type CrossingCall, type CrossingDoor } from "@lararium/mesh/crossing/call";
import { isWaiting, UNSENT, waitingMsg, waitingOf, waitingTitle, type WaitsFor } from "@lararium/mesh/crossing/waiting";
import { isFarPage, placeOfAddress, wikiStateTitle } from "./beside-scope.js";
import { localFilter } from "./record-port-projection.js";
import { asItsWikiSays, type ViewedWiki, type ViewTw } from "./wiki-view.js";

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
  /** Words typed before the page ever read the far wiki, where a page stands there: they open as a draft beside it. */
  unseen(address: string, fields: Fields): void;
  /** A word no other save bears. */
  readonly mint: () => string;
}

/** The alert that says why a page written at an address waits. */
export const farAlertTitle = (address: string): string => `$:/temp/lares/alert/far/${address}`;

/** One far page's saves. `began`: the hand's last save that landed and has not come back yet, null where it took the page away. `seen`: the arrived copy its last edit stood over. `queue`: the calls that wait, with the fields the last of them says. */
interface Road { readonly word: string; began?: Began | null; seen?: Arrived | null; queue: CrossingCall[]; says?: Fields | null; code?: string; flies: boolean; moved: boolean }

export function sendFarWrites<W extends ViewedWiki>(tw: ViewTw<W>, options: FarWritesOptions) {
  const face = tw.wiki, roads = new Map<string, Road>();
  let closed = false;
  const put = (fields: Record<string, unknown>): void => face.addTiddler(new tw.Tiddler(fields));
  const drop = (title: string): void => { if (face.tiddlerExists(title)) face.deleteTiddler(title); };
  const say = (address: string, why: string): void => put({ title: farAlertTitle(address), tags: ["$:/tags/Alert"], component: "lararium", ...face.getModificationFields(),
    text: `<$text text="${address.replace(/"/g, "&quot;")}"/> waits here: ${why}` });
  const settled = (address: string): void => { roads.delete(address); drop(farAlertTitle(address)); drop(waitingTitle(address)); };
  const roadOf = (address: string, word: string): Road => { let road = roads.get(address); if (!road) roads.set(address, road = { word, queue: [], flies: false, moved: false }); return road; };
  /** The page as its own wiki says it, every field a string; null where the hand took it away. */
  const now = (address: string, word: string): Fields | null => {
    const held = face.getTiddler(address);
    return held === undefined ? null : (new tw.Tiddler(asItsWikiSays(word, held.fields)) as unknown as { getFieldStrings(): Record<string, string> }).getFieldStrings();
  };
  const waits = (address: string, road: Road, { code, words }: WaitsFor): void => {
    road.code = code;
    put(waitingMsg(address, road.word, road.queue, { code, ...(words === undefined ? {} : { words }) }));
    say(address, code === UNSENT ? `its wiki ''${road.word}'' has not answered. The words go again when it does.` : `the wiki ''${road.word}'' turned it down (${words ?? code}).`);
  };
  /** The next call the hand's words ask for, over what the queue already says; null where nothing moved. */
  const nextCall = (address: string, road: Road): CrossingCall | null => {
    const fields = now(address, road.word), last = road.queue.at(-1), once = options.mint();
    const began: Began | null = last !== undefined ? { fields: road.says ?? {}, after: last.params["once"]! } : road.began !== undefined ? road.began : options.arrived(address);
    if (fields !== null) return saveCall({ address, once, fields, ...(began === null || (last !== undefined && road.says === null) ? {} : { began }) });
    if (began === null || (last !== undefined && road.says === null)) return null;
    return leaveCall(address, "after" in began ? began : began.heads, undefined, once);
  };
  /** Iris-Sprite's domain: send this page's calls, one after the other, until each one landed or one waits. */
  const send = async (address: string, road: Road): Promise<void> => {
    if (road.flies || closed) return;
    road.flies = true;
    try {
      while (!closed) {
        if (road.moved) {
          road.moved = false;
          // A refused save moved nothing over there: the words as they read now go in its place.
          if (road.code !== undefined && road.code !== UNSENT) { road.queue = []; delete road.says; delete road.code; }
          // A call that never left gives way to the words as they read now; one that may have landed stays ahead of them.
          if (road.queue.length > 1) { road.queue.length = 1; const first = road.queue[0]!; road.says = saidBy.get(first) ?? null; }
          const call = nextCall(address, road);
          if (call !== null) { road.queue.push(call); road.says = now(address, road.word); saidBy.set(call, road.says); }
        }
        const call = road.queue[0];
        if (call === undefined) { if (road.began === undefined) settled(address); else { drop(farAlertTitle(address)); drop(waitingTitle(address)); } return; }
        let answer: CrossingAnswer;
        try { answer = await options.door(call.word, call.params); }
        catch (fault) { if (!closed) waits(address, road, { code: UNSENT, words: fault instanceof Error ? fault.message : String(fault) }); return; }
        if (landed(answer)) {
          road.queue.shift(); delete road.code;
          const says = saidBy.get(call);
          if (says !== undefined) road.began = says === null ? null : { fields: says, after: call.params["once"]! };
          continue;
        }
        if (answer.status === "answered" && answer.answer["decision"] === "exists") { settled(address); options.unseen(address, wordsOf(call)); return; }
        const refused = answer.status === "refused" ? { code: answer.reason, ...(answer.detail === undefined ? {} : { words: answer.detail }) }
          : { code: String(answer.answer["restCode"] ?? answer.answer["decision"] ?? UNSENT), ...(typeof answer.answer["restWhy"] === "string" ? { words: answer.answer["restWhy"] } : {}) };
        waits(address, road, refused);
        if (!road.moved) return;
      }
    } finally { road.flies = false; }
  };
  /** What the writer's page said as each call left. */
  const saidBy = new WeakMap<CrossingCall, Fields | null>();

  /** A hand moved the page at `address`. */
  const moves = (address: string, word: string): void => {
    const road = roadOf(address, word), opened = options.standing(word) ?? options.open(word);
    road.moved = true;
    road.seen = options.arrived(address);
    if (opened === null) { hold(address, road, `no wiki ''${word}'' opens from here.`); return; }
    if (opened.status === "open") { void send(address, road); return; }
    hold(address, road, opened.status === "shut" ? `the wiki ''${word}'' did not open (${opened.why}).` : null);
  };
  /** The wiki stands shut or still opens: the words wait in the face's own wiki, ahead of any answer. */
  const hold = (address: string, road: Road, why: string | null): void => {
    if (road.flies) return;
    road.moved = false;
    if (road.queue.length <= 1 && road.code === undefined) { road.queue = []; const call = nextCall(address, road); if (call === null) { settled(address); return; } road.queue = [call]; road.says = now(address, road.word); saidBy.set(call, road.says); }
    put(waitingMsg(address, road.word, road.queue, { code: road.code ?? UNSENT }));
    if (why !== null) say(address, why);
  };

  const onChange = (changes: Record<string, unknown>): void => {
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
      const arrived = options.arrived(address), road = roads.get(address), fields = now(address, place.word);
      // The far wiki's own copy, come in: whatever this hand saved before stands in it.
      if (arrived !== road?.seen && (arrived === null ? fields === null : fields !== null && saveCall({ address, fields, began: arrived }) === null)) {
        if (road !== undefined && !road.flies && road.queue.length === 0) settled(address);
        continue;
      }
      moves(address, place.word);
    }
    // A wiki that opened, or shut, speaks for every page that waits on it.
    for (const [address, road] of [...roads]) {
      if (!Object.hasOwn(changes, wikiStateTitle(road.word)) || road.flies || (road.code !== undefined && road.code !== UNSENT)) continue;
      const opened = options.standing(road.word);
      if (opened?.status === "open") { if (road.queue.length > 0) void send(address, road); }
      else if (opened?.status === "shut") hold(address, road, `the wiki ''${road.word}'' did not open (${opened.why}).`);
    }
  };
  face.addEventListener("change", onChange);

  // WHAT AN EARLIER PAGE LEFT WAITING goes again as its wiki opens; a refusal shows itself and waits for a person.
  for (const title of face.allTitles()) {
    if (!isWaiting(title)) continue;
    const held = waitingOf(face.getTiddler(title)?.fields);
    if (held === null || roads.has(held.address)) continue;
    const road = roadOf(held.address, held.place), refused = held.code !== UNSENT;
    road.queue = [...held.calls];
    if (refused) { road.code = held.code; say(held.address, `the wiki ''${held.place}'' turned it down (${held.code}).`); continue; }
    if ((options.standing(held.place) ?? options.open(held.place))?.status === "open") void send(held.address, road);
  }

  return {
    /** The far pages whose words have not landed. */
    waiting: (): string[] => [...roads].filter(([, road]) => road.flies || road.moved || road.queue.length > 0).map(([address]) => address),
    /** A person sends a waiting page's words once more, as they stood. */
    again: (address: string): void => { const road = roads.get(address); if (road !== undefined && !road.flies && road.queue.length > 0) { delete road.code; void send(address, road); } },
    /** A person lets a waiting page's words go. */
    letGo: (address: string): void => { const road = roads.get(address); if (road !== undefined && !road.flies) settled(address); },
    close: (): void => { closed = true; face.removeEventListener("change", onChange); },
  };
}
