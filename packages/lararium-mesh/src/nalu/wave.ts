/**
 * The WAVE: one replaceable status per road, written through a coalesce seat. A newer state supersedes an older one, and an
 * unchanged state writes nothing. The sink is an output port; where the wave rests belongs to its composer.
 */

import { CoalesceSeat, type Pacing } from "./coalesce.js";
import type { NaluFamily, ReportPort, YieldPort } from "./ports.js";

export interface Wave {
  readonly road: string;
  readonly family: NaluFamily;
  /** items or keys the seat still owes */
  readonly depth: number;
  /** items resting outside the hot pool */
  readonly reserve: number;
  /** intermediates folded away (coalesce) or items lost with no reserve (accumulate) */
  readonly drops: number;
  /** runs or items drained since the seat stood */
  readonly drained: number;
}

/** The output port a seat publishes through. A {@link WaveBoard} stands as one. */
export interface WavePort {
  moved(road: string, read: () => Wave): void;
}

/** One seat's place on the port: the road name its wave rests under. */
export interface WaveTap {
  readonly road: string;
  readonly port: WavePort;
}

/** This thread's own port. An island stands one; a wave that moves while none stands fades. */
let standing: WavePort | null = null;

export function standIslandPort(port: WavePort): () => void {
  standing = port;
  return () => { if (standing === port) standing = null; };
}

/** The port under a longer road name: every wave moving through rests as `<road>/<suffix()>`. */
export function underRoad(port: WavePort, suffix: () => string): WavePort {
  return {
    moved(road, read) {
      const name = `${road}/${suffix()}`;
      port.moved(name, () => ({ ...read(), road: name }));
    },
  };
}

const islandPort: WavePort = { moved: (road, read) => standing?.moved(road, read) };

/** A seat's place on this thread's port; `suffix`, where named, is read as the wave moves. */
export function islandTap(road: string, suffix?: () => string): WaveTap {
  return { road, port: suffix ? underRoad(islandPort, suffix) : islandPort };
}

export interface WaveBoardOptions {
  readonly sink: (wave: Wave) => unknown;
  readonly yieldPort: YieldPort;
  readonly report: ReportPort;
  readonly pacing?: Pacing;
  /** Where an unpaced write starts (`CoalesceOptions.start`). */
  readonly start?: "microtask" | "host-task";
}

export interface WaveBoard extends WavePort {
  idle(): Promise<void>;
  flush(): Promise<void>;
}

export function waveBoard(options: WaveBoardOptions): WaveBoard {
  const reads = new Map<string, () => Wave>();
  const written = new Map<string, string>();
  const seat = new CoalesceSeat<string>({
    yieldPort: options.yieldPort,
    report: options.report,
    ...(options.pacing ? { pacing: options.pacing } : {}),
    ...(options.start ? { start: options.start } : {}),
    run: async (road) => {
      const wave = reads.get(road)!();
      const shape = JSON.stringify([wave.family, wave.depth, wave.reserve, wave.drops, wave.drained]);
      if (written.get(road) === shape) return;
      await options.sink(wave);
      written.set(road, shape);
    },
  });
  return {
    moved(road, read) {
      reads.set(road, read);
      seat.mark(road);
    },
    idle: () => seat.idle(),
    flush: () => seat.flush(),
  };
}
