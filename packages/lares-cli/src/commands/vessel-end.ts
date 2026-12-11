/**
 * vessel-end — `lares vessel end [<wait>]`, the node vessel's one end door over its wait board (lar:///waits.stand-on-one-board;
 * the browser vessel's console holds the same family). Bare, it reads every wait a person may end in the standing vessel: what
 * each waits on, its blocker, the outcome its end lands. Named (`lares vessel end mempalace`, `lares vessel end wiki <wikiId>`),
 * it ends that wait by the person's word (`lares vessel end job rscript couple` interrupts a python holder's named job) and
 * prints the wait as it stood with its outcome. No clock ends a wait here.
 */

/** One wait as the vessel reads it out. */
export interface WaitReading { readonly wait: string; readonly waitsOn: string; readonly blocker: string | null; readonly ends: string }

/** The vessel's `vessel-end` answer, as the door reads it. */
export type VesselEndAnswer =
  | { readonly waits: readonly WaitReading[] }
  | { readonly ok: true; readonly ended: string; readonly waitsOn: string; readonly blocker: string | null; readonly ends: string; readonly outcome: unknown }
  | { readonly ok: false; readonly refusal: string; readonly why: string; readonly waits?: readonly WaitReading[] };

/** The call into the vessel: the verb's answer, or its refusal's words. */
export type VesselEndAsk = (args: { readonly wait?: string }) => Promise<{ readonly ok: true; readonly answer: VesselEndAnswer } | { readonly ok: false; readonly why: string }>;

const waitLine = (w: WaitReading): string =>
  `${w.wait.replace("/", " ")} — waits on ${w.waitsOn}${w.blocker ? ` (${w.blocker})` : ""}; its end: ${w.ends}`;

/** The wait the argv names: its kind, then the rest as one name (`wiki <wikiId>` → `wiki/<wikiId>`, `job rscript couple` →
 *  `job/rscript couple`), or null for a bare read. */
export const waitNamed = (words: readonly string[]): string | null =>
  (words.length === 0 ? null : words.length === 1 ? words[0]! : `${words[0]}/${words.slice(1).join(" ")}`);

/** Run the door: print what stands, or end the named wait. Answers the exit code. */
export async function runVesselEnd(words: readonly string[], ask: VesselEndAsk, say: (line: string) => void = console.log, warn: (line: string) => void = console.error): Promise<number> {
  const wait = waitNamed(words);
  const r = await ask(wait === null ? {} : { wait });
  if (!r.ok) { warn(`lares vessel end: ${r.why}`); return 2; }
  const a = r.answer;
  if ("waits" in a && !("ok" in a)) {
    if (a.waits.length === 0) say("no wait stands on the vessel's board");
    for (const w of a.waits) say(`lares vessel end ${waitLine(w)}`);
    return 0;
  }
  if ("ok" in a && a.ok === false) {
    warn(`lares vessel end: ${a.refusal}: ${a.why}`);
    for (const w of a.waits ?? []) warn(`  stands: lares vessel end ${waitLine(w)}`);
    return 2;
  }
  if ("ok" in a && a.ok === true) {
    say(`ended ${a.ended.replace("/", " ")}, which waited on ${a.waitsOn}${a.blocker ? ` (${a.blocker})` : ""}: ${a.ends}`);
    say(`outcome: ${JSON.stringify(a.outcome)}`);
    return 0;
  }
  warn("lares vessel end: the vessel answered a shape this door does not read");
  return 2;
}
