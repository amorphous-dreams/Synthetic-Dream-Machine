/**
 * wave-step-in — THE WAVE YIELDS TO A DECLARED HAND (lar:///ha.ka.ba/kahua/memory/work/step-in, act 1).
 *
 * A hand act that needs the wave aside (`lares rite kukulu`, or any act a peer runs by hand) declares itself in ONE house record,
 * `$:/config/lares/wave/step-in`, on its start, and clears it on its end. The wave loop (tools/wave.mjs) reads the record each
 * tick: while it stands and its act lives, the wave yields (no wave, no crest, no raise); once the act ends, the wave resumes by
 * itself. No control word and no preference carries the yield, so nothing replays it.
 *
 * THE RECORD: `state` (standing · ended), `who`, `act`, `pid`, `boot`, `pidns`, `head`, `since`, `beat`, `lease`, and on its end
 * `ended` (why). LIVENESS ACROSS THE CONTAINER BOUNDARY: the wave reads `pid` only where `boot` and `pidns` match its own (the same
 * kernel and the same pid table); a step-in made inside the vessel or a forge bench carries a pid the host cannot read, so it
 * renews `beat` (any new value) through the door as it works, and the wave lets it lapse once `lease` of its own ticks pass with
 * the beat unmoved. The end record clears it at once. `since` annotates; no clock decides.
 *
 * A hand from any seat writes the same record through the door:
 *   lares put title='$:/config/lares/wave/step-in' fields='{"state":"standing","who":"…","act":"…","since":"…","beat":"0"}'
 * renews it with `fields='{"beat":"<n>"}'`, and ends it with `fields='{"state":"ended","ended":"<why>"}'`.
 */
import { spawn } from "node:child_process";
import { readFileSync, readlinkSync } from "node:fs";

/** The one record a step-in stands in. */
export const STEP_IN_TITLE = "$:/config/lares/wave/step-in";

/** Who stepped in, for which act, and where its pid reads. */
export interface StepIn {
  readonly who: string;
  readonly act: string;
  readonly pid: number;
  readonly boot: string;
  readonly pidns: string;
  readonly head?: string;
  /** an annotation for the reader; the wave decides nothing by it. */
  readonly since: string;
}

/** The door the record rides: one field patch on the step-in record; false where the house refused it. */
export interface StepInDoor {
  put(fields: Record<string, string>): Promise<boolean>;
}

/** The record's fields as a standing step-in writes them. */
export function stepInFields(s: StepIn): Record<string, string> {
  return { state: "standing", who: s.who, act: s.act, pid: String(s.pid), boot: s.boot, pidns: s.pidns, head: s.head ?? "", since: s.since, beat: "0", ended: "" };
}

/**
 * Run `act` under a declared step-in: the record stands before the act runs and ends after it, whether the act returns or
 * throws. A refused write never stops the act: a record left standing names a pid the wave reads dead once the act ends.
 */
export async function withStepIn<T>(door: StepInDoor, s: StepIn, act: () => Promise<T>, say: (line: string) => void = () => {}): Promise<T> {
  const land = async (fields: Record<string, string>, what: string): Promise<void> => {
    let ok = false;
    try { ok = await door.put(fields); } catch { ok = false; }
    if (!ok) say(`step-in: the ${what} step-in record could not land at ${STEP_IN_TITLE}; the wave reads the act's pid ${s.pid} and clears it once the act ends`);
  };
  await land(stepInFields(s), "standing");
  let why = "the act ended";
  try { return await act(); }
  catch (error) { why = `the act ended in a fault: ${error instanceof Error ? error.message : String(error)}`.slice(0, 240); throw error; }
  finally { await land({ ...stepInFields(s), state: "ended", ended: why }, "ended"); }
}

/** This process's step-in identity: its pid, the kernel's boot id and its pid namespace (where the host reads them). */
export function selfStepIn(who: string, act: string, head?: string): StepIn {
  let boot = "", pidns = "";
  try { boot = readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim(); } catch { boot = ""; }
  try { pidns = readlinkSync("/proc/self/ns/pid"); } catch { pidns = ""; }
  return { who, act, pid: process.pid, boot, pidns, ...(head === undefined ? {} : { head }), since: new Date().toISOString() };
}

/** The door through this CLI (`lares put … json=true`, forwarded into the vessel by the bridge where a container house stands). */
export function cliStepInDoor(bin: string): StepInDoor {
  return {
    put: (fields) => new Promise<boolean>((resolve) => {
      const child = spawn(process.execPath, [bin, "put", `title=${STEP_IN_TITLE}`, `fields=${JSON.stringify(fields)}`, "recipe=default", "json=true"], { stdio: ["ignore", "pipe", "ignore"] });
      let text = "";
      child.stdout.setEncoding("utf8").on("data", (chunk: string) => { text += chunk; });
      child.once("error", () => resolve(false));
      child.once("close", (code) => {
        try { resolve(code === 0 && (JSON.parse(text.trim().split("\n").at(-1) ?? "") as { ok?: boolean }).ok === true); } catch { resolve(false); }
      });
    }),
  };
}
