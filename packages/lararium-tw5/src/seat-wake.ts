/** Render a seat's wake from the wiki's current ward and lens slots, not a host-side copy. */
export const SEAT_WARDS = "lar:///ha.ka.ba/lares/docs/pono/spirit-circle#/seat-wards";
export interface SeatWakeWiki { getTiddlerText(title: string): string | null | undefined }
export interface SeatWakeInput { pet: string; instance: number; mandate: string; work: string; bench: string; body: string }

/** Missing wards fail closed: launching an unwarded seat must never look like a successful render. */
export function renderSeatWake(wiki: SeatWakeWiki, seat: SeatWakeInput): string {
  const wards = wiki.getTiddlerText(SEAT_WARDS);
  if (!wards?.trim()) throw new Error(`seat-wake-wards-missing: ${SEAT_WARDS}`);
  const lenses = wiki.getTiddlerText(`lar:///ha.ka.ba/shrine/spirit/${seat.pet}#/lenses`);
  return [
    `<<~ set lares=\`aim\` from=\`${seat.mandate}\` to=\`${seat.work}\` ooda-ha=\`5/declare-glyphs\` drift-ward=\`the work record names the task to read\`>>`,
    `lares spirit om ${seat.pet} mandate=${seat.mandate} instance=${seat.instance}`,
    `lares get title=${seat.work} aperture=arc`,
    "lares get=lar:///ha.ka.ba/kahua/memory/state/operator-environment",
    `seat: ${seat.pet}#${seat.instance} (${seat.body}) on ${seat.bench}`,
    wards.trim(),
    ...(lenses?.trim() ? [lenses.trim()] : []),
    `lares spirit ah ${seat.pet} slot='#/entry' add='<one lesson>'`,
    `lares spirit handback ${seat.pet}#${seat.instance} file=-`,
  ].join("\n\n");
}

/** The ley-line families a current names, each with the launch cap that starts it on the forge. */
export const CURRENT_CAPS: Readonly<Record<string, string>> = { claude: "claude-cli", codex: "codex-cli" };

/**
 * A current as `<family>/<model>`: a qualified word stands as written, `auto` stays `auto`, and a bare model slug takes its
 * family from its name (`gpt-…` and `o<digit>…` ride Codex; every other slug rides Claude). Null where the word reads as none.
 */
export function qualifyCurrent(word: string): string | null {
  if (word === "auto") return "auto";
  if (/^[a-z0-9]+\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(word)) return word;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(word)) return null;
  return `${/^(gpt-|o\d)/.test(word) ? "codex" : "claude"}/${word}`;
}

/** The cap and model a launch of one current asks: `auto` names no model and rides the cap its seat's body already carries. */
export function launchOfCurrent(current: string, bodyCap: string): { cap: string; model: string | null } {
  if (current === "auto") return { cap: bodyCap, model: null };
  const [family, model] = current.split("/") as [string, string];
  return { cap: CURRENT_CAPS[family] ?? bodyCap, model };
}

/** The one line a launch carries (the launch cap checks the same pattern): the seat's pet and trace, its mandate, its work. */
export function wakeLineOf(seat: { pet: string; n: string; mandate: string; work: string }): string {
  return `wake as ${seat.pet}#${seat.n}: lares spirit om ${seat.pet} mandate=${seat.mandate} work=${seat.work}`;
}

/** What a launch answered, as a mirror line: `<time> <gesture> <current> started pid=<pid>` or `<time> <gesture> <current> refused <code>`. */
export function currentLine(at: string, gesture: string, current: string, answer: { ok: true; pid: number | null } | { ok: false; code: string }): string {
  return `${at} ${gesture} ${current} ${answer.ok ? `started pid=${answer.pid ?? "unknown"}` : `refused ${answer.code}`}`;
}

/** The seat mirror's `currents` field with one more line: each current a seat summoned stays on its record, in order. */
export function appendCurrent(prior: string, line: string): string {
  return prior.trim() === "" ? line : `${prior.trimEnd()}\n${line}`;
}
