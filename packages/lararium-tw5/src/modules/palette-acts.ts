/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/palette-acts
type: application/javascript
module-type: startup
\*/
/**
 * palette-acts — THE SHELF'S COMMAND PALETTE LISTS THE HOUSE (lar:///ha.ka.ba/course/the-palette-lists-every-affordance).
 *
 * The palette stays the shelf plugin's widget (`$:/plugins/souk21/commandpalette`); this module adds to what it reads. At each
 * opening it reads its commands afresh, then, after the plugin's own and the house's command tiddlers, every affordance carrier
 * by its bearing and one line: this wiki's own, then those of each wiki open beside the face, and one line per such wiki. A word
 * in the search reaches the name first, then the carrier's terminal spelling and its own prose.
 *
 * CHOOSING AN ACT opens its card (`glass/act-call`): the words it takes, one example, and the answer of the call. A read that
 * needs no word runs at once through the call door; everything else waits for the person's press. An act whose skin hands it to
 * a terminal or a seat (`handler/host`, `handler/seat`) lists with the short word `terminal` or `seat`, the raw mark on the line's hover;
 * its card says where the act runs and offers the line to copy, since the page's door would only answer the bound plan.
 */
import { AFFORDANCE_TAG, proseOf, type HasLine } from "../affordance-lines.js";
import { linesOf, seatHintLines, spellsOf } from "../affordance-read.js";
import { besideDoor, fireCall, type CallFace } from "../call-fire.js";
import { argsRunning, runsOf, type ActRuns } from "../filters/act-line.js";
import { callReaderOf } from "./call.js";

export const name        = "lararium-palette-acts";
export const after       = ["startup"];
export const synchronous = true;

export const PALETTE_WIDGET = "$:/core/modules/widgets/commandpalettewidget.js";
const GLASS = "lar:///ha.ka.ba/lararium/tw5/ui";
export const ACT_CALL_PAGE = `${GLASS}/glass/act-call`;
const SWITCHER = `${GLASS}/wiki-switcher`;
/** The act chosen, the words typed for it, and its answer: this page's own, never sent. */
export const ACT_STATE = "$:/temp/lares/palette/act";
export const ACT_ARGS = "$:/temp/lares/palette/args";
export const ACT_RESULT = "$:/state/lares/call/palette";
/** The margin a selection rested in when the palette opened: its popup state and its page, for Note this. */
export const NOTED = "$:/temp/lares/palette/noted";

type ReaderWiki = Parameters<typeof callReaderOf>[0];
interface House {
  wiki: ReaderWiki & { addTiddler(fields: Record<string, unknown>): void; deleteTiddler(title: string): void };
  lares?: { call?: CallFace; wikis?: { list(): ReadonlyArray<{ word: string; status: string; wiki: ReaderWiki }> } };
  utils: { stringifyList(list: string[]): string };
}
interface Chooser { navigateTo(title: string): void }

/** One entry the palette lists: `name` as it reads, `words` the further text a search reaches. */
export interface PaletteAct {
  readonly name: string;
  readonly words: string;
  /** The raw skin word of an act the page cannot run (`handler/host`, `handler/seat`); `name` ends in its plain word. */
  readonly mark?: string;
  /** The carrier's address; absent on a wiki's own line. */
  readonly address?: string;
  /** The wiki beside the face that holds the carrier; blank for this wiki's own. */
  readonly door: string;
}

/** A name as the palette reads it back off the line it drew: one run of single spaces. */
const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();

const PLACE: Readonly<Record<ActRuns, string>> = { host: "terminal", seat: "seat" };

/** The wiki that holds one act: this engine's own, or the one beside the face that `door` names. */
const holderOf = (tw: House, door: string): ReaderWiki | undefined =>
  door === "" ? tw.wiki : tw.lares?.wikis?.list().find((w) => w.word === door)?.wiki;

function actsOf(wiki: ReaderWiki, door: string, seen: Set<string>): PaletteAct[] {
  const reader = callReaderOf(wiki), acts: PaletteAct[] = [];
  for (const address of wiki.filterTiddlers(`[all[shadows+tiddlers]tag[${AFFORDANCE_TAG}]!is[draft]sort[title]]`)) {
    if (address.includes("#/") || seen.has(address)) continue;
    seen.add(address);
    const role = String((wiki.getTiddler(address) as { fields?: Record<string, unknown> } | undefined)?.fields?.["role"] ?? "");
    const runs = runsOf(reader, address);
    acts.push({ address, door,
      name: oneLine([address.replace(/^lar:\/\/\//, ""), role, runs === null ? "" : PLACE[runs]].filter(Boolean).join(" · ")),
      words: oneLine([spellsOf(reader.textOf, address, "cli") ?? "", proseOf(reader.textOf(`${address}#/head`) ?? "").join(" ")].join(" ")),
      ...(runs === null ? {} : { mark: `handler/${runs}` }) });
  }
  return acts;
}

/** Every house act this page can name: this wiki's carriers, then each wiki beside the face and the carriers it alone holds. */
export function paletteActs(tw: House): PaletteAct[] {
  const seen = new Set<string>();
  const acts = actsOf(tw.wiki, "", seen);
  for (const beside of tw.lares?.wikis?.list() ?? []) {
    const open = beside.status === "open";
    acts.push({ door: beside.word, words: "", name: `wiki ${beside.word} · ${open ? "open beside this page" : `${beside.status}; its acts list once it lands`}` });
    if (open) acts.push(...actsOf(beside.wiki, beside.word, seen));
  }
  return acts;
}

/** The entries a search reaches, those whose name holds the words first. */
export function matchActions<T extends { name: string; words?: string }>(actions: readonly T[], terms: string): T[] {
  const want = terms.toLowerCase().trim();
  const inName = actions.filter((a) => a.name.toLowerCase().includes(want));
  return [...inName, ...actions.filter((a) => !inName.includes(a) && (a.words ?? "").toLowerCase().includes(want))];
}

/** Open one entry's card, and run it at once where it reads and asks for no word. */
export function chooseAct(tw: House, widget: Chooser, act: PaletteAct): void {
  const wiki = holderOf(tw, act.door);
  if (act.address === undefined || wiki === undefined) { widget.navigateTo(SWITCHER); return; }
  const reader = callReaderOf(wiki), address = act.address, textOf = reader.textOf;
  const runs = runsOf(reader, address);
  const args: HasLine[] = argsRunning(textOf, address, runs);
  const example = linesOf(textOf, address, "#/shows", "tw5").find((line) => line["entity"] === "example");
  const gates = seatHintLines(textOf, address).filter((line) => line.entity === "gate").map((line) => line.name);
  tw.wiki.deleteTiddler(ACT_ARGS);
  tw.wiki.deleteTiddler(ACT_RESULT);
  tw.wiki.addTiddler({ title: ACT_STATE, address, door: act.door,
    role: String((wiki.getTiddler(address) as { fields?: Record<string, unknown> } | undefined)?.fields?.["role"] ?? ""),
    mark: runs === null ? "" : `handler/${runs}`,
    runs: runs ?? "",
    spells: spellsOf(textOf, address, "cli") ?? "",
    example: String(example?.["sigil"] ?? ""), "example-role": String(example?.["role"] ?? ""),
    args: tw.utils.stringifyList(args.map((line) => line.name)),
    ...Object.fromEntries(args.flatMap((line) => [[`role.${line.name}`, line.role], [`needs.${line.name}`, line.params["needs"] ?? ""]])) });
  widget.navigateTo(ACT_CALL_PAGE);
  const reads = gates.length > 0 && gates.every((gate) => gate === "read");
  if (runs !== null || !reads || args.some((line) => line.params["needs"] !== undefined)) return;
  fireCall(tw.wiki as unknown as { addTiddler(fields: never): void },
    act.door === "" ? tw.lares?.call : besideDoor(tw.lares, act.door),
    { title: ACT_RESULT, word: address, params: {}, request: ACT_RESULT });
}

/** What this module reads and calls of the plugin's widget. */
interface PaletteProto {
  refreshCommands(this: Palette): void;
  openPalette(this: Palette, event: { param?: unknown }): void;
  actionProvider(this: Palette, terms: string): void;
  addResult?(this: Palette, result: { mark?: string }, id: number): void;
  larHouseActs?: boolean;
}
interface Palette extends PaletteProto, Chooser {
  actions: Array<{ name: string; words?: string; mark?: string; action?: () => void }>;
  triggers: unknown[];
  prefixes: unknown[];
  settings: { alwaysPassSelection?: unknown };
  currentResults: Array<{ title: string }>;
  currentSelection: number;
  hint: { innerText: string };
  showResults(results: unknown[]): void;
}

/** What the palette reads of the document's selection. */
interface Selected { anchorNode?: { parentElement?: { closest(selector: string): { id: string; closest(selector: string): { getAttribute(name: string): string | null } | null } | null } | null } | null }

/** Keep where the selected words rest before the palette takes the focus: the margin names its popup state, its body the page. */
function keepNoted(tw: House): void {
  tw.wiki.deleteTiddler(NOTED);
  const selection = (globalThis as { document?: { getSelection?(): Selected | null } }).document?.getSelection?.();
  const chunk = selection?.anchorNode?.parentElement?.closest('.lar-margin[data-selection-actions-title] .dynannotate-chunk[id^="lar-note:"]');
  const state = chunk?.closest(".lar-margin")?.getAttribute("data-lar-note-state");
  if (chunk && state) tw.wiki.addTiddler({ title: NOTED, state, of: chunk.id.slice("lar-note:".length), wiki: chunk.closest(".lar-margin")!.getAttribute("data-lar-note-wiki") ?? "" });
}

/** Seat the house in the palette widget's prototype, once. */
export function patchPalette(proto: PaletteProto, tw: House): void {
  if (proto.larHouseActs) return;
  proto.larHouseActs = true;
  const { refreshCommands, openPalette, actionProvider, addResult } = proto;
  if (addResult) {
    proto.addResult = function (result, id) {
      addResult.call(this, result, id);
      // The plugin finds a chosen command by the line's own words, so the mark rides the line's title and adds no child.
      const line = this.currentResults[this.currentResults.length - 1];
      if (result.mark && line) line.title = result.mark;
    };
  }
  proto.refreshCommands = function () {
    // The plugin appends to these two at every read of its commands.
    this.triggers = []; this.prefixes = [];
    refreshCommands.call(this);
    for (const act of paletteActs(tw)) {
      this.actions.push({ name: act.name, words: oneLine(`${act.words} ${act.mark ?? ""}`), action: () => chooseAct(tw, this, act),
        ...(act.mark === undefined ? {} : { mark: act.mark }) });
    }
  };
  proto.openPalette = function (event) {
    keepNoted(tw);
    this.refreshCommands();
    // Command mode searches commands alone: a selection resting in the page (the words a note waits on) stays out of the box.
    const pass = this.settings.alwaysPassSelection;
    if (String(event?.param ?? "").startsWith(">")) this.settings.alwaysPassSelection = false;
    try { openPalette.call(this, event); } finally { this.settings.alwaysPassSelection = pass; }
  };
  proto.actionProvider = function (terms) {
    if (terms.length === 0) { actionProvider.call(this, terms); return; }
    this.currentSelection = 0;
    this.hint.innerText = "Search commands";
    this.showResults(matchActions(this.actions, terms));
  };
}

declare const $tw: (House & { modules: { titles: Record<string, unknown>; execute(title: string): Record<string, unknown> } }) | undefined;

export function startup(): void {
  // Only a wiki that carries the shelf palette takes the house's entries.
  if (!$tw?.modules?.titles?.[PALETTE_WIDGET]) return;
  const widget = $tw.modules.execute(PALETTE_WIDGET)["commandpalettewidget"] as { prototype: PaletteProto };
  patchPalette(widget.prototype, $tw);
}
