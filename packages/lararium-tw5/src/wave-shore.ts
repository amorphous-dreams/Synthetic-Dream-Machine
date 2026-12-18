/**
 * wave-shore: HOW A ROAD'S WAVE REACHES THE HERM ISLAND (lar:///ha.ka.ba/memory/rulings/nalu-one-layer-surfaces-as-waves).
 *
 * A road's island publishes through a coalescing wave board onto one broadcast channel; the vessel's herm island, named by its
 * `floorJudge` grant, lands each wave as one replaceable system tiddler. The daemon's door carries nothing, so a wave moves
 * no change count outside the herm. A wave carries flow and no authority: one sent while no herm island listens fades,
 * and a mounting herm asks each shore for its latest once.
 */
import { yieldToHost } from "@lararium/mesh/host-task";
import { standIslandPort, underRoad, waveBoard, type Wave, type WavePort } from "@lararium/mesh/nalu";
import { WAVE } from "./kilo.js";
import type { IslandCap } from "./island-caps.js";
import { KILO_POINTER } from "./kilo-place.js";
import { forgeTrunk, sameSeat, seatOfFields, type ForgeRepo } from "@lararium/mesh/config-defaults";
import { HOUSE_FACT, trunkOf } from "./vulcan-pass.js";
import { CREST, RUN, RUN_FIELDS, crestDoors, gateDoors, talosFeed, talosPass, talosWakes, talosWikiOf, type CrestDoors, type TalosTw5Wiki, type TalosWiki } from "./talos-pass.js";
import { GitNalu } from "./talos-gates.js";
import { crestLands, sameSha, type RunBurn } from "./talos-burn.js";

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

/** What a forge wiki posts once as it mounts: every herm side answers with its roll and the run facts it holds. */
export const RUN_ASK = { ask: "latest-runs" } as const;
/** One bench's run fact on the channel; no `fields` says the fact left. */
interface RunMessage { readonly run: string; readonly fields?: Record<string, string> }
/** Every run title the herm holds; a copy the roll leaves out has no evidence. */
interface RunRoll { readonly roll: readonly string[] }
/** A landed head's run fact crossing back as a cause (talos-burn.ts): the herm drops it while it still names `rev`. */
const isBurn = (data: unknown): data is RunBurn =>
  typeof (data as { burn?: unknown } | null)?.burn === "string" && (data as RunBurn).burn.startsWith(RUN) && typeof (data as RunBurn).rev === "string";

export interface RunWiki extends WaveWiki {
  deleteTiddler(title: string): void;
  filterTiddlers(filter: string): string[];
  addEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
  removeEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
}

const runOf = (wiki: WaveWiki, title: string): RunMessage => {
  const held = wiki.getTiddler(title)?.fields;
  if (!held) return { run: title };
  return { run: title, fields: Object.fromEntries(RUN_FIELDS.flatMap((key) => (typeof held[key] === "string" ? [[key, held[key]]] : []))) };
};

/**
 * The herm's side of one channel: every wave lands on `wiki`, and each shore hears one ask for its latest. The answers
 * arrive on later turns, so a board read in the mounting turn reads empty. The roll and its run facts go out at mount and
 * on each ask, and a fact that moves goes out alone; this side never lands one, so two herm sides never echo each other.
 */
export function landWaves(wiki: RunWiki, channel: WaveChannel): () => void {
  let open = true;
  const send = (title: string): void => { if (open) channel.postMessage(runOf(wiki, title)); };
  const hear = (changes: Record<string, unknown>): void => { for (const title of Object.keys(changes)) if (title.startsWith(RUN)) send(title); };
  const tell = (): void => {
    const roll = wiki.filterTiddlers(`[prefix[${RUN}]]`);
    channel.postMessage({ roll } satisfies RunRoll);
    roll.forEach(send);
  };
  wiki.addEventListener("change", hear);
  channel.onmessage = ({ data }) => {
    if ((data as { ask?: unknown } | null)?.ask === RUN_ASK.ask) tell();
    else if (isBurn(data)) { if (sameSha(wiki.getTiddler(data.burn)?.fields["rev"] as string | undefined, data.rev)) wiki.deleteTiddler(data.burn); }
    else if (typeof (data as { road?: unknown } | null)?.road === "string") landWave(wiki, data as Wave);
  };
  channel.unref?.();
  channel.postMessage(WAVE_ASK);
  tell();
  return () => { open = false; wiki.removeEventListener("change", hear); channel.onmessage = null; channel.close(); };
}

/** No hand answers without a wiki, so its door refuses by name. */
const unhanded = (): Promise<never> => Promise.reject(new Error("talos: no hand answers yet"));
/**
 * The gates read no clock. With crest doors, each ready crest and each whole-tier sweep lands as one msg the land hand answers
 * (talos-pass.ts, the crest road); without them, the offer refuses by name and each head rests held on its ref. With the wiki, the
 * gates' own doors stand over it (talos-pass.ts `gateDoors`): heads the trunk holds read landed, heads sharing a file crest in
 * sequence, the contained and bounced verdicts land in the arm's stream, and the raise lands the familiar's hand act. ONE GATE
 * PER SEAT: the gates land one (forge, repo), so they target the trunk the wiki's entry names for that seat, read at each use
 * (with no wiki, no entry stands and the read refuses, `TrunkUnnamed`), and a finished crest owes the house a raise only where
 * the house fact names this seat as the repo the house builds from.
 */
export const talosGates = (at: ForgeRepo, crests?: Pick<CrestDoors, "offer">, wiki?: TalosWiki): GitNalu => new GitNalu({
  forge: at.forge, repo: at.repo, branch: wiki ? () => trunkOf(wiki, at) : () => forgeTrunk(undefined, at),
  doors: { ...(wiki ? gateDoors(wiki) : { raise: unhanded, verdict: () => {} }), offer: crests ? (votum) => crests.offer(votum) : unhanded },
  yieldPort: yieldToHost,
  raises: () => wiki !== undefined && sameSeat(seatOfFields(wiki.get(HOUSE_FACT)), at),
});

/**
 * The forge wiki's side of the channel: each run fact lands as the one record under its own title, and a landed crest sends each
 * of its heads' run facts back as a burn cause (the herm's side drops a fact while it names the landed rev). A copy held ahead of
 * this channel's opening proves nothing, so it drops and every heard record reads again; the herm's answer restores what stands.
 * Talos's gates stand here, on the host side (the wiki VM holds no AbortController), and queue each ready head with its seat's
 * gates: `gatesFor(at)` stands one per (forge, repo) the first time a head names it, and the leave disposes every one.
 */
export function hearRuns(wiki: RunWiki, channel: WaveChannel, gatesFor: (at: ForgeRepo) => GitNalu, crests?: Pick<CrestDoors, "hear">): () => void {
  const held = (): string[] => wiki.filterTiddlers(`[prefix[${RUN}]]`);
  const view = talosWikiOf(wiki as unknown as TalosTw5Wiki);
  const seats = new Map<string, GitNalu>();
  const gates = (at: ForgeRepo): GitNalu => {
    const key = `${at.forge}/${at.repo}`;
    return seats.get(key) ?? seats.set(key, gatesFor(at)).get(key)!;
  };
  const judge = (): void => { talosPass(view); talosFeed(view, gates); };
  // The crest titles this ear holds, kept true by each change event and by the burn's own writes, so a landing pass never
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
  const answered = (changes: Record<string, unknown>): void => {
    const moved = Object.keys(changes).filter((t) => t.startsWith(CREST));
    if (moved.length === 0) return;
    for (const t of moved) { if (wiki.getTiddler(t)) crestTitles.add(t); else crestTitles.delete(t); }
    crests?.hear(moved);
    crestLands(burnView, moved, (cause) => channel.postMessage(cause));
  };
  if (crests) wiki.addEventListener("change", answered);
  for (const title of held()) wiki.deleteTiddler(title);
  judge();
  channel.onmessage = ({ data }) => {
    const { run, fields, roll } = (data ?? {}) as Partial<RunMessage & RunRoll>;
    if (roll) { for (const title of held()) if (!roll.includes(title)) wiki.deleteTiddler(title); return judge(); }
    if (typeof run !== "string" || !run.startsWith(RUN)) return;
    const was = wiki.getTiddler(run)?.fields;
    if (!fields) { if (was) wiki.deleteTiddler(run); return judge(); }
    if (was && RUN_FIELDS.every((key) => was[key] === fields[key])) return;
    wiki.addTiddler({ ...fields, title: run });
    judge();
  };
  channel.unref?.();
  channel.postMessage(RUN_ASK);
  return () => { if (crests) wiki.removeEventListener("change", answered); channel.onmessage = null; channel.close(); for (const g of seats.values()) g.dispose(); };
}

/**
 * The talos pass wakes by the wiki's own kilo pointer, never its slug (lar:///ha.ka.ba/memory/rulings/talos-ears-folds-into-kilo):
 * while the pointer names the `talos` pass the wiki hears runs over its own channel, fed to one gate per (forge, repo) the run
 * facts name; the pointer dropping the pass closes them. Each ready crest lands as a msg the land hand answers (the crest road).
 * Answers the leave.
 */
export function hearRunsWhileNamed(wiki: RunWiki, open: () => WaveChannel): () => void {
  const view = talosWikiOf(wiki as unknown as TalosTw5Wiki);
  let deaf: (() => void) | null = null;
  const check = (): void => {
    const wakes = talosWakes(view);
    if (wakes && deaf === null) {
      const crests = crestDoors(view);
      deaf = hearRuns(wiki, open(), (at) => talosGates(at, crests, view), crests);
    }
    else if (!wakes && deaf !== null) { deaf(); deaf = null; }
  };
  const hear = (changes: Record<string, unknown>): void => { if (KILO_POINTER in changes) check(); };
  wiki.addEventListener("change", hear);
  check();
  return () => { wiki.removeEventListener("change", hear); deaf?.(); deaf = null; };
}

/**
 * The vessel's herm grant picks the side. The herm island lands waves and asks once for the latest; every other island
 * stands its own port. The herm stands none: a wave of its own landing would move the road that reports it.
 */
export function hasWaveShore(open: () => WaveChannel = openWaveChannel): IslandCap {
  return {
    name: "wave-shore",
    onEa(ctx) {
      const wiki = ctx.tw5?.ready ? (ctx.tw5.$tw as { wiki?: RunWiki }).wiki : undefined;
      if (!ctx.floorJudge) {
        const shore = islandWaveShore(open());
        const leave = standIslandPort(underRoad(shore.port, () => ctx.recipe?.wikiSlug ?? ctx.wikiUri));
        const deaf = wiki ? hearRunsWhileNamed(wiki, open) : undefined;
        return () => { deaf?.(); leave(); shore.close(); };
      }
      if (!wiki) return;
      return landWaves(wiki, open());
    },
  };
}
