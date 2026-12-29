/**
 * far-writes — A PAGE WRITTEN AT AN ADDRESS GOES TO THE WIKI THE ADDRESS NAMES.
 *
 * Such a page rests in the page's memory (`wiki-view.ts`), which leaves with the tab, and the face's own save road passes it by (`neverPersists`). While its wiki stands beside the face, that wiki's
 * own port carries the write. This listener holds the other three cases: a wiki not yet opened opens and takes the page along; the face's own
 * wiki, spelled out, takes it under its plain title; an address no wiki answers says so, and the words wait in the page.
 *
 * DAM: no clock, no road of its own; one listener on the face's store, removed by `close`.
 */
import { isFarPage, placeOfAddress, wikiStateTitle } from "./beside-scope.js";
import { localFilter } from "./record-port-projection.js";
import { asItsWikiSays, type ViewedWiki, type ViewTw } from "./wiki-view.js";

interface Opened { readonly wiki: { enqueueTiddlerEvent(title: string): void }; readonly status: "opening" | "open" | "shut"; readonly why: string }
export interface FarWritesOptions {
  /** The word the face's own wiki answers to. */
  readonly here: string;
  /** The wiki standing beside the face under this word, or null. */
  standing(word: string): Opened | null;
  /** Open one beside the face; null where the page cannot. */
  open(word: string): Opened | null;
}

/** The alert that says why a page written at an address waits. */
export const farAlertTitle = (address: string): string => `$:/temp/lares/alert/far/${address}`;

export function sendFarWrites<W extends ViewedWiki>(tw: ViewTw<W>, options: FarWritesOptions): { waiting(): string[]; close(): void } {
  const face = tw.wiki, waits = new Map<string, string>();
  const say = (address: string, why: string): void => {
    face.addTiddler(new tw.Tiddler({ title: farAlertTitle(address), tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(),
      text: `<$text text="${address.replace(/"/g, "&quot;")}"/> waits in this page alone: ${why} Give it another name to keep it here.` }));
  };
  const settled = (address: string): void => { waits.delete(address); if (face.tiddlerExists(farAlertTitle(address))) face.deleteTiddler(farAlertTitle(address)); };
  const follow = (address: string, word: string, { status, why }: Opened): void => {
    if (status === "open") settled(address);
    else { waits.set(address, word); if (status === "shut") say(address, `the wiki ''${word}'' did not open (${why}).`); }
  };

  const onChange = (changes: Record<string, unknown>): void => {
    for (const address of Object.keys(changes)) {
      if (!isFarPage(address)) continue;
      const written = face.getTiddler(address);
      if (written === undefined) { settled(address); continue; }
      const place = placeOfAddress(address);
      if (place === null || place.title === "") { waits.set(address, ""); say(address, "it names no page this page can reach."); continue; }
      if (place.word === options.here) {
        if (face.tiddlerExists(place.title)) { waits.set(address, ""); say(address, "a page of that name already stands here."); continue; }
        face.addTiddler(new tw.Tiddler(asItsWikiSays(place.word, written.fields)));
        face.deleteTiddler(address);
        continue;
      }
      // A story list, a question or an alert of that wiki belongs to this page and waits for nobody.
      if (localFilter(place.title)) continue;
      const beside = options.standing(place.word);
      if (beside !== null) { if (beside.status === "shut") follow(address, place.word, beside); continue; }
      const opened = options.open(place.word);
      if (opened === null) { waits.set(address, ""); say(address, `no wiki ''${place.word}'' opens from here.`); continue; }
      // The page landed before that wiki's store had a listener: its store says the change once more.
      opened.wiki.enqueueTiddlerEvent(place.title);
      follow(address, place.word, opened);
    }
    for (const [address, word] of [...waits]) {
      if (word === "" || !Object.hasOwn(changes, wikiStateTitle(word))) continue;
      const beside = options.standing(word);
      if (beside !== null) follow(address, word, beside);
    }
  };
  face.addEventListener("change", onChange);
  return { waiting: () => [...waits.keys()], close: () => face.removeEventListener("change", onChange) };
}
