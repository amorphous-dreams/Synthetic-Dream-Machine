/**
 * wave-shore: HOW A ROAD'S WAVE REACHES THE HERM ISLAND (lar:///ha.ka.ba/memory/rulings/nalu-one-layer-surfaces-as-waves).
 *
 * A road's island publishes through a paced wave board onto one broadcast channel; the vessel's herm island, named by its
 * `floorJudge` grant, lands each wave as one replaceable system tiddler. The daemon's door carries nothing, so a wave moves
 * no change count outside the herm. A wave carries flow and no authority: one sent while no herm island listens fades,
 * and a mounting herm asks each shore for its latest once.
 */
import { hostPace, yieldToHost } from "@lararium/mesh/host-task";
import { standIslandPort, underRoad, waveBoard, type Wave, type WavePort } from "@lararium/mesh/nalu";
import { WAVE } from "./herm-eyes.js";
import type { IslandCap } from "./island-caps.js";

export const WAVE_CHANNEL = "lares:nalu-wave";
/** A busy road writes at this pace, never per item. */
const WAVE_WINDOW_MS = 2000;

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

/** The publishing side of one channel. `close` ends it; a wave still pacing then goes nowhere. */
export function islandWaveShore(channel: WaveChannel = openWaveChannel(), windowMs = WAVE_WINDOW_MS): { readonly port: WavePort; close(): void } {
  let open = true;
  const latest = new Map<string, Wave>();
  const board = waveBoard({
    sink: (wave) => { if (open) { latest.set(wave.road, wave); channel.postMessage(wave); } },
    yieldPort: yieldToHost,
    report: (error, road) => console.warn(`[wave] ${String(road)} not sent`, error),
    pacing: { pace: hostPace, windowMs },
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

/**
 * The landing side of one channel: every wave lands on `wiki`, and each shore hears one ask for its latest. The answers
 * arrive on later turns, so a board read in the mounting turn reads empty.
 */
export function landWaves(wiki: WaveWiki, channel: WaveChannel): () => void {
  channel.onmessage = ({ data }) => { if (!isAsk(data)) landWave(wiki, data as Wave); };
  channel.unref?.();
  channel.postMessage(WAVE_ASK);
  return () => { channel.onmessage = null; channel.close(); };
}

/**
 * The vessel's herm grant picks the side. The herm island lands waves and asks once for the latest; every other island
 * stands its own port. The herm stands none: a wave of its own landing would move the road that reports it.
 */
export function hasWaveShore(open: () => WaveChannel = openWaveChannel): IslandCap {
  return {
    name: "wave-shore",
    onEa(ctx) {
      if (!ctx.floorJudge) {
        const shore = islandWaveShore(open());
        const leave = standIslandPort(underRoad(shore.port, () => ctx.recipe?.wikiSlug ?? ctx.wikiUri));
        return () => { leave(); shore.close(); };
      }
      if (!ctx.tw5?.ready) return;
      const wiki = (ctx.tw5.$tw as { wiki?: WaveWiki }).wiki;
      if (!wiki) return;
      return landWaves(wiki, open());
    },
  };
}
