/**
 * door-wait — a summoned body's wake waits for the house's door to return.
 *
 * A raise swaps the vessel's container, and the door goes dark for about a minute. A body that wakes in that gap reads no card
 * and would end with no work done. Where the body's own wake (`lares spirit om <pet> stream=<address>` under `LARES_SUMMONED`)
 * meets a dark door, it prints one line saying it waits, hears the socket's return (a watch on the door's directory carries the
 * socket's appearing; a paced look carries the fallback), and then reads the card. The look count bounds the wait, kept under
 * two minutes since a body's shell call ends near there; no elapsed time decides what the answer says.
 */
import { existsSync, watch } from "node:fs";
import { dirname } from "node:path";
import { udsAlive, udsSocketPath } from "./local-connector.js";

/** The looks a wait takes before it gives the line back, and the pause each one rests on its watch. */
export const DOOR_LOOKS = 90;
export const DOOR_LOOK_PACE_MS = 1000;

/** The ports a wait stands on; a suite names its own. */
export interface DoorWaitPorts {
  /** True where a daemon answers at the door (an unresolved root reads as answering: the door's own refusal then speaks). */
  readonly alive?: () => Promise<boolean>;
  /** Rests until the door's directory stirs or the pace passes, whichever comes first. */
  readonly rest?: (pace: number) => Promise<void>;
  readonly looks?: number;
  readonly pace?: number;
  readonly say?: (line: string) => void;
}

/** What a wait found: whether the door answers, and how many looks it took. */
export interface DoorWaitResult { readonly returned: boolean; readonly looks: number }

/** Rest on the door's directory: its event (a socket appearing) ends the rest early; the pace ends it where nothing stirs. */
export function restOnDoor(pace: number, dir: string = dirname(udsSocketPath())): Promise<void> {
  return new Promise((resolve) => {
    let watcher: ReturnType<typeof watch> | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const done = (): void => {
      if (timer !== null) clearTimeout(timer);
      try { watcher?.close(); } catch { /* already closed */ }
      resolve();
    };
    try { if (existsSync(dir)) watcher = watch(dir, () => done()); } catch { watcher = null; }
    // clockless: P — the pause spaces looks at the door; the daemon's answer or the look count ends the wait.
    timer = setTimeout(done, pace);
  });
}

/** True where this process runs as a summoned body (the launch cap's mark) and its line wakes a stream by address. */
export function wakesSummonedStream(positional: readonly string[], options: Readonly<Record<string, unknown>>, env: NodeJS.ProcessEnv = process.env): boolean {
  return positional[0] === "om" && typeof options["stream"] === "string" && options["stream"] !== "" && (env["LARES_SUMMONED"] ?? "").trim() !== "";
}

/**
 * Wait for the door's return: look; where it stays dark, say so once and rest on the door's directory between looks, up to the
 * look count. Answers at the first look that finds a daemon, with no words said.
 */
export async function waitForDoor(ports: DoorWaitPorts = {}): Promise<DoorWaitResult> {
  const alive = ports.alive ?? (() => udsAlive().catch(() => true));
  const rest = ports.rest ?? ((pace: number) => restOnDoor(pace));
  const looks = ports.looks ?? DOOR_LOOKS;
  const pace = ports.pace ?? DOOR_LOOK_PACE_MS;
  const say = ports.say ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  let taken = 0;
  for (;;) {
    taken++;
    if (await alive()) return { returned: true, looks: taken };
    if (taken >= looks) return { returned: false, looks: taken };
    if (taken === 1) say("lares spirit om: the house's door stands dark (a raise swaps its container); this wake waits for the door to return, then reads the card.");
    await rest(pace);
  }
}

/** The words a wait that ran its looks out hands the body: the same line again, and nothing founded. */
export const doorStillDark = (line: string): string =>
  `lares spirit om: the house's door has not returned yet, and the card stays unread. The house comes back by itself; run the same line again: ${line}`;
