/**
 * door-wait — a summoned body's wake waits for the house's door to return.
 *
 * A raise swaps the vessel's container, and the door goes dark for about a minute. A body that wakes in that gap reads no card
 * and would end with no work done. Where the body's own wake (`lares spirit om <pet> stream=<address>` under `LARES_SUMMONED`)
 * meets a dark door, it prints one line saying it waits, hears the socket's return (a watch on the door's directory carries the
 * socket's appearing; a paced look carries the fallback), and then reads the card.
 */
import { waitForHouse } from "@lararium/mesh/house-wait";
import { existsSync, watch } from "node:fs";
import { dirname } from "node:path";
import { udsAlive, udsSocketPath } from "./local-connector.js";

/** The fallback pace while waiting on the socket watch. */
export const DOOR_LOOK_PACE_MS = 1000;

/** The ports a wait stands on; a suite names its own. */
export interface DoorWaitPorts {
  /** True where a daemon answers at the door (an unresolved root reads as answering: the door's own refusal then speaks). */
  readonly alive?: () => Promise<boolean>;
  /** Rests until the door's directory stirs or the pace passes, whichever comes first. */
  readonly rest?: (pace: number) => Promise<void>;
  readonly signal?: AbortSignal;
  readonly pace?: number;
  readonly say?: (line: string) => void;
}

/** What a wait found: whether the door answers, and how many looks it took. */
export interface DoorWaitResult { readonly returned: boolean; readonly looks: number }

/** Rest on the door's directory: its event (a socket appearing) ends the rest early; the pace ends it where nothing stirs. */
export function restOnDoor(pace: number, dir?: string): Promise<void> {
  if (dir === undefined) { try { dir = dirname(udsSocketPath()); } catch { dir = ""; } }
  return new Promise((resolve) => {
    let watcher: ReturnType<typeof watch> | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const done = (): void => {
      if (timer !== null) clearTimeout(timer);
      try { watcher?.close(); } catch { /* already closed */ }
      resolve();
    };
    try { if (dir && existsSync(dir)) watcher = watch(dir, () => done()); } catch { watcher = null; }
    // clockless: P — the pause spaces looks at the door; the daemon's answer or the caller ends the wait.
    timer = setTimeout(done, pace);
  });
}

/** True where this process runs as a summoned body (the launch cap's mark) and its line wakes a stream by address. */
export function wakesSummonedStream(positional: readonly string[], options: Readonly<Record<string, unknown>>, env: NodeJS.ProcessEnv = process.env): boolean {
  return positional[0] === "om" && typeof options["stream"] === "string" && options["stream"] !== "" && (env["LARES_SUMMONED"] ?? "").trim() !== "";
}

/**
 * Wait for the door's return, or the caller's cancellation.
 */
export async function waitForDoor(ports: DoorWaitPorts = {}): Promise<DoorWaitResult> {
  const alive = ports.alive ?? (() => udsAlive().catch(() => true));
  const rest = ports.rest ?? ((pace: number) => restOnDoor(pace));
  const pace = ports.pace ?? DOOR_LOOK_PACE_MS;
  const say = ports.say ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  let taken = 0;
  const returned = await waitForHouse({
    probe: async () => { taken++; return await alive() ? { ready: true, value: true } : { ready: false }; },
    rest: () => rest(pace), ...(ports.signal ? { signal: ports.signal } : {}),
    onWait: () => say("lares spirit om: the house's door stands dark; this wake waits for the door to return, then reads the card."),
  });
  return { returned: returned === true, looks: taken };
}

/** The words a cancelled wait hands the body. */
export const doorStillDark = (line: string): string =>
  `lares spirit om: the wait ended before the house's door returned; the card stays unread. Run again: ${line}`;
