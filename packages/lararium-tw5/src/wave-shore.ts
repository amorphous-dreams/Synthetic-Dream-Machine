/**
 * wave-shore: HOW A ROAD'S WAVE REACHES THE HERM ISLAND (lar:///ha.ka.ba/memory/rulings/nalu-one-layer-surfaces-as-waves).
 *
 * A road's island publishes through a coalescing wave board onto one broadcast channel; the vessel's herm island, named by its
 * `floorJudge` grant, lands each wave as one replaceable system tiddler. The daemon's door carries nothing, so a wave moves
 * no change count outside the herm. A wave carries flow and no authority: one sent while no herm island listens fades,
 * and a mounting herm asks each shore for its latest once.
 */
import { hearChanges } from "./leave-the-walk.js";
import { yieldToHost } from "@lararium/mesh/host-task";
import { standIslandPort, underRoad, waveBoard, type Wave, type WavePort } from "@lararium/mesh/nalu";
import { WAVE } from "./kilo.js";
import type { IslandCap } from "./island-caps.js";
import { KILO_POINTER } from "./kilo-place.js";
import { forgeTrunk, landingWordOf, trunkFactTitle, isBenchSlot, sameSeat, seatOfFields, type ForgeRepo } from "@lararium/mesh/config-defaults";
import { HOUSE_FACT, TRUNK_FACTS, trunkOf } from "./raise/raise-proposal.ts";
import { CREST, READYING, crestDoors, gateDoors, talosFeed, talosPass, talosWakes, talosWikiOf, type CrestDoors, type TalosTw5Wiki, type TalosWiki } from "./talos-pass.js";
import { GitNalu } from "./talos-gates.js";
import { crestLands } from "./talos-burn.js";
import { RUN, SIDE, ciPass } from "./talos-ci.js";
import { SIDE_WORD, isCloudSlot, sidePass } from "./talos-side.js";

export const WAVE_CHANNEL = "lares:nalu-wave";

export interface WaveChannel {
  postMessage(message: unknown): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  close(): void;
  unref?(): void;
}

export const openWaveChannel = (): WaveChannel => {
  const channel = new BroadcastChannel(WAVE_CHANNEL) as unknown as WaveChannel;
  channel.unref?.();
  return channel;
};

/** What a herm island posts once as it mounts: every shore answers with its roads' latest waves. */
export const WAVE_ASK = { ask: "latest-waves" } as const;
const isAsk = (data: unknown): boolean => (data as { ask?: unknown } | null)?.ask === WAVE_ASK.ask;

/** The publishing side of one channel: a busy road sends its newest wave once per host task, never per item. `close`
 *  ends it; a wave still owed then goes nowhere. */
export function islandWaveShore(channel: WaveChannel = openWaveChannel()): { readonly port: WavePort; close(): void } {
  let open = true;
  const latest = new Map<string, Wave>();
  const board = waveBoard({
    sink: (wave) => { if (open) { latest.set(wave.road, wave); channel.postMessage(wave); } },
    yieldPort: yieldToHost,
    report: (error, road) => console.warn(`[wave] ${String(road)} not sent`, error),
    start: "host-task",
  });
  channel.onmessage = ({ data }) => { if (open && isAsk(data)) for (const wave of latest.values()) channel.postMessage(wave); };
  // listening can hold a Node thread open, so the channel is unref'd again after it
  channel.unref?.();
  return { port: board, close: () => { open = false; channel.onmessage = null; channel.close(); } };
}

export interface WaveWiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
}

const COUNTS = ["depth", "reserve", "drops", "drained"] as const;

/** Replace the road's one record. A wave that changes nothing writes nothing. */
export function landWave(wiki: WaveWiki, wave: Wave): void {
  const title = `${WAVE}${wave.road}`;
  const fields: Record<string, string> = { title, road: wave.road, family: wave.family };
  for (const key of COUNTS) fields[key] = String(wave[key]);
  const was = wiki.getTiddler(title)?.fields;
  if (was && Object.entries(fields).every(([key, value]) => was[key] === value)) return;
  wiki.addTiddler(fields);
}

export interface RunWiki extends WaveWiki {
  deleteTiddler(title: string): void;
  filterTiddlers(filter: string): string[];
  addEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
  removeEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
}

/**
 * The herm's side of one channel: every wave lands on `wiki`, and each shore hears one ask for its latest. The answers
 * arrive on later turns, so a board read in the mounting turn reads empty. Run facts never cross here: the forge readies
 * each in the forge wiki, where Talos reads it (land.hand.reads-one).
 */
export function landWaves(wiki: WaveWiki, channel: WaveChannel): () => void {
  channel.onmessage = ({ data }) => { if (typeof (data as { road?: unknown } | null)?.road === "string") landWave(wiki, data as Wave); };
  channel.unref?.();
  channel.postMessage(WAVE_ASK);
  return () => { channel.onmessage = null; channel.close(); };
}
/** No hand answers without a wiki, so its door refuses by name. */
const unhanded = (): Promise<never> => Promise.reject(new Error("talos: no hand answers yet"));
/**
 * The gates read no clock. With crest doors, each ready crest lands as one msg the land hand answers
 * (talos-pass.ts, the crest road); without them, the offer refuses by name and each head rests held on its ref. With the wiki, the
 * gates' own doors stand over it (talos-pass.ts `gateDoors`): heads the trunk holds read landed, heads sharing a file crest in
 * sequence, the contained and bounced verdicts land in the arm's stream, and the raise lands the familiar's hand act. ONE GATE
 * PER SEAT AND LINE: the gates land one (forge, repo) on one trunk, so they target the trunk the wiki's entry names for that seat, read at each use
 * (with no wiki, no entry stands and the read refuses, `TrunkUnnamed`), and a finished crest owes the house a raise only where
 * the house fact names this seat as the repo the house builds from.
 */
export const talosGates = (at: ForgeRepo, crests?: Pick<CrestDoors, "offer">, wiki?: TalosWiki): GitNalu => new GitNalu({
  forge: at.forge, repo: at.repo, ...(at.line ? { line: at.line } : {}), branch: wiki ? () => trunkOf(wiki, at) : () => forgeTrunk(undefined, at),
  doors: { ...(wiki ? gateDoors(wiki) : { raise: unhanded, verdict: () => {} }), offer: crests ? (votum) => crests.offer(votum) : unhanded, ...(wiki ? { trunkHead: () => wiki.get(trunkFactTitle(at))?.["head"] } : {}) },
  yieldPort: yieldToHost,
  raises: () => wiki !== undefined && sameSeat(seatOfFields(wiki.get(HOUSE_FACT)), at),
});

/**
 * Talos hears the forge wiki: each seat's bench branch keeps one bench slot there, in the stream child its branch names (the forge readies it:
 * tools/talos-land.mjs `benchReadies`, `pushedReadies`; the glass sets it aside), and each change to one, or to a seat's readying record, judges again, so the record
 * the wiki holds stands as the whole evidence. A landed crest burns its heads' ready slots in the same wiki (talos-burn.ts). Talos's gates stand here, on the host side (the wiki VM
 * holds no AbortController), and queue each ready head with its seat's gates: `gatesFor(at)` stands one per (forge, repo) the
 * first time a head names it, and the leave disposes every one. It hears each CI run the CI hand laid (talos-ci.ts) too: one
 * hearing per wiki answers on it, so no two islands write one run. Beside it the streams' asks for a side run gather and get their answers (talos-side.ts).
 */
export function hearRuns(wiki: RunWiki, gatesFor: (at: ForgeRepo) => GitNalu, crests?: Pick<CrestDoors, "hear">): () => void {
  const view = talosWikiOf(wiki as unknown as TalosTw5Wiki);
  const seats = new Map<string, GitNalu>();
  const gates = (at: ForgeRepo): GitNalu => {
    const key = landingWordOf(at);
    return seats.get(key) ?? seats.set(key, gatesFor(at)).get(key)!;
  };
  const judge = (): void => { talosPass(view); talosFeed(view, gates); };
  const side = (): void => sidePass(view, seatOfFields(view.get(HOUSE_FACT)));
  // The crest titles this hearing holds, kept true by each change event and by the burn's own writes, so a landing pass never
  // scans the whole wiki for the crest prefix (TW5's `prefix` walks every title).
  const crestTitles = new Set<string>(crests ? view.titles(CREST) : []);
  const burnView: TalosWiki = {
    ...view,
    put(fields) { view.put(fields); const t = fields["title"]; if (t?.startsWith(CREST)) crestTitles.add(t); },
    remove(title) { view.remove(title); crestTitles.delete(title); },
    titles(prefix) { return prefix === CREST ? [...crestTitles].sort() : view.titles(prefix); },
  };
  // The land hand's answer moves its crest record; the flight waiting on it reads the answer, and then a landing exhales:
  // the crest's arms' residue burns at this kairos (talos-burn.ts), dry until Talos's kulana reads `burn: live`.
  const hear = (changes: Record<string, unknown>): void => {
    const titles = Object.keys(changes);
    const moved = crests ? titles.filter((t) => t.startsWith(CREST)) : [];
    if (moved.length) {
      for (const t of moved) { if (wiki.getTiddler(t)) crestTitles.add(t); else crestTitles.delete(t); }
      crests?.hear(moved);
      crestLands(burnView, moved);
    }
    for (const [key, gate] of seats) {
      if (titles.includes(`${TRUNK_FACTS}${key}`)) gate.trunkMoved();
    }
    if (titles.some((t) => t.startsWith(RUN))) ciPass(view);
    // a stream's ask, the side run's own record, a told word, or the seat the house builds from
    if (titles.some((t) => t === SIDE || t === HOUSE_FACT || t.startsWith(SIDE_WORD) || isCloudSlot(t))) side();
    // a bench slot moving judges again (a head set aside withdraws from its gates), as a seat's readying record resting does
    if (titles.some((t) => isBenchSlot(t) || t.startsWith(READYING))) judge();
  };
  const leave = hearChanges(wiki, hear);
  judge();
  ciPass(view);
  side();
  return () => { leave(); for (const g of seats.values()) g.dispose(); };   // `hearRunsWhileNamed` ends it from inside a change
}

/** The roots a forge hand lays in the memory of the engine the doors answer from: a seat's trunk, and its readying walk. */
const HANDS_SPEAK = [TRUNK_FACTS, READYING] as const;

/**
 * The talos pass wakes by the wiki's own kilo pointer, never its slug (lar:///ha.ka.ba/memory/rulings/talos-ears-folds-into-kilo):
 * while the pointer names the `talos` pass and the forge's hands speak here, the wiki hears the run facts it holds, fed to one gate per (forge, repo) the run
 * facts name; the pointer dropping the pass closes them. Each ready crest lands as a msg the land hand answers (the crest road).
 * Answers the leave.
 *
 * ONE HEARING PER WIKI: the hands' `$:/state` facts (the trunk, the readying walk, the house) rest in the memory of the one engine the
 * doors answer from and cross to no other, so they name the engine that hears. The forge lays its readying walk at every sweep, so
 * the gates stand after a restart by the forge alone, whether or not the host's raise hand has laid a trunk fact. The same wiki
 * standing in another vessel, or open in a browser, holds the pointer and neither fact, and stands no second set of gates to ask
 * every head again.
 */
export function hearRunsWhileNamed(wiki: RunWiki): () => void {
  const view = talosWikiOf(wiki as unknown as TalosTw5Wiki);
  let leave: (() => void) | null = null;
  const check = (): void => {
    const wakes = talosWakes(view) && HANDS_SPEAK.some((root) => view.titles(root).length > 0);
    if (wakes && leave === null) {
      const crests = crestDoors(view);
      leave = hearRuns(wiki, (at) => talosGates(at, crests, view), crests);
    }
    else if (!wakes && leave !== null) { leave(); leave = null; }
  };
  const hear = (changes: Record<string, unknown>): void => { if (Object.keys(changes).some((t) => t === KILO_POINTER || HANDS_SPEAK.some((root) => t.startsWith(root)))) check(); };
  const leaveCheck = hearChanges(wiki, hear);
  check();
  return () => { leaveCheck(); leave?.(); leave = null; };
}

/**
 * The vessel's herm grant picks the side. The herm island lands waves and asks once for the latest; every other island
 * stands its own port, and hears its wiki's runs (`hearRunsWhileNamed`). The herm stands none: a wave of its own landing would move the
 * road that reports it.
 */
export function hasWaveShore(open: () => WaveChannel = openWaveChannel): IslandCap {
  return {
    name: "wave-shore",
    onEa(ctx) {
      const wiki = ctx.tw5?.ready ? (ctx.tw5.$tw as { wiki?: RunWiki }).wiki : undefined;
      if (!ctx.floorJudge) {
        const shore = islandWaveShore(open());
        const leave = standIslandPort(underRoad(shore.port, () => ctx.recipe?.wikiSlug ?? ctx.wikiUri));
        const unhear = wiki ? hearRunsWhileNamed(wiki) : () => {};
        return () => { unhear(); leave(); shore.close(); };
      }
      if (!wiki) return;
      return landWaves(wiki, open());
    },
  };
}
