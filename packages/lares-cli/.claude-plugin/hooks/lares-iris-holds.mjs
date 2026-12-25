/*
 * lares-iris-holds — IRIS HOLDS AN ANSWER UNTIL ITS MIND HEARS IT (lar:///ha.ka.ba/shrine/sprite/iris). Her outbox holds a write the house
 * has not taken; this holds the house's answer to a mind that had to leave. The harness ends a hook at a bound of its own, a clock this house
 * cannot unwind. So a hook that reads the house asks from a process of its own (this script again, under `--landing`) and only waits
 * beside it. The house's answer ends that process; no budget here stops a read, and a slow house loses nothing.
 *
 *   the answer comes while the hook waits   the hook hands it over, as it would its own
 *   the harness's bound comes first         the hook leaves with one line, and the answer rests on disk until the next hearing
 *                                           (`lares-hear-hook.mjs`) hands it over, once
 *
 * The leave PACES: it picks which event carries the answer, never what the answer says. An ask names itself, so a later ask of the
 * same hook takes the place of an earlier one still out, and a session's end (`dropLate`) takes the place away.
 */
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sessionOf } from "./lares-host-core.mjs";
import { surfaceText } from "./lares-house-root.mjs";
import { LANDING, stateDirOf } from "./lares-spirit-core.mjs";

const ASK_ENV = "LARES_HOOK_ASK";
const ID = /^[A-Za-z0-9_-]{1,128}$/;

/** Who hears an answer: the arm the input names, else its session; null where it names neither. */
export const hearerOf = (input) => (typeof input?.agent_id === "string" && ID.test(input.agent_id) ? input.agent_id : sessionOf(input));

/** The first place that takes files: the house's run dir, else the body's scratch (a forge body's `/lar` stands root-owned). */
const placesOf = (env) => [stateDirOf(env, surfaceText(env)), join(tmpdir(), "lares-familiar")].filter((dir) => dir !== null);

const put = (path, text) => { writeFileSync(`${path}.${process.pid}.tmp`, text); renameSync(`${path}.${process.pid}.tmp`, path); };
const lives = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e?.code === "EPERM"; } };
/** Take a laid answer: the rename decides who holds it. `burn` ends it, once the words are out; a taker that died first gives it back. */
function take(path) {
  const mine = `${path}.took.${process.pid}`;
  try { renameSync(path, mine); return { text: readFileSync(mine, "utf8"), burn: () => rmSync(mine, { force: true }) }; } catch { return null; }
}
/** Hand words to the harness, then burn what held them. */
export const hand = (line, burn) => new Promise((done) => process.stdout.write(`${line}\n`, () => { burn?.(); done(); }));

/** Inside the asking process: lay the answer (again, as more of it arrives), unless a later ask or the session's end took the place. */
export function lay(text, env = process.env) {
  try {
    const { base, id } = JSON.parse(env[ASK_ENV]);
    if (readFileSync(`${base}.ask`, "utf8") === id) put(`${base}.said`, text);
  } catch { /* nobody waits for it */ }
}

/**
 * Inside the hook: ask through a process of its own, and `say` what it laid; where it ended saying nothing, `say` never runs. Where the
 * harness's bound comes first, `late(words so far or null)` names what the hook says as it leaves, and `keeps` leaves the place
 * standing for the next hearing. Words nobody keeps rest under a name of their own (`now-`), so words laid while their hook leaves reach no later hearing.
 */
export async function askPast(hookUrl, name, { input, raw, leaveMs, late, say, keeps = true, env = process.env }) {
  const hearer = hearerOf(input), id = randomUUID();
  let base = null;
  for (const dir of placesOf(env)) {
    try { mkdirSync(dir, { recursive: true }); base = join(dir, `${keeps ? "late" : "now"}-${hearer ?? id}-${name}`); put(`${base}.ask`, id); break; } catch { base = null; }
  }
  if (base === null) return hand(say(late(null)));
  rmSync(`${base}.said`, { force: true });
  const child = spawn(process.execPath, [fileURLToPath(hookUrl), LANDING, ...process.argv.slice(2)], { detached: true, stdio: ["pipe", "ignore", "ignore"], env: { ...env, [ASK_ENV]: JSON.stringify({ base, id }) } });
  child.stdin.on("error", () => { /* it left before it read */ });
  child.stdin.end(raw);
  let timer;
  // clockless: S — the harness ends this hook at its own bound; the leave picks the event that carries the answer and stops nothing.
  const leave = new Promise((done) => { timer = setTimeout(() => done(true), leaveMs); });
  const left = await Promise.race([leave, new Promise((done) => { child.on("close", () => done(false)); child.on("error", () => done(false)); })]);
  clearTimeout(timer);
  child.unref();
  const said = take(`${base}.said`);
  if (!left || !keeps || hearer === null || said !== null) rmSync(`${base}.ask`, { force: true });
  const words = left ? late(said?.text ?? null) : said?.text ?? null;
  if (words !== null) await hand(say(words), said?.burn);
}

/** The hearing's half: one answer that came after its hook left (`text`, and `burn` for once it is out), or null. */
export function lateAnswer(input, env = process.env) {
  const hearer = hearerOf(input);
  if (hearer === null) return null;
  for (const dir of placesOf(env)) {
    let names = [];
    try { names = readdirSync(dir).filter((n) => n.startsWith(`late-${hearer}-`)).sort(); } catch { continue; }
    for (const name of names) {
      const took = /^(.*\.said)\.took\.(\d+)$/.exec(name);
      if (took === null ? !name.endsWith(".said") : lives(Number(took[2]))) continue;
      const answer = take(join(dir, name));
      if (answer !== null) return { ...answer, text: `This answer came after the hook that asked for it had left.\n${answer.text}` };
    }
  }
  return null;
}

/** A session's or an arm's end takes its places: an answer still out then lands nowhere. */
export function dropLate(input, env = process.env) {
  const hearer = hearerOf(input);
  if (hearer !== null) for (const dir of placesOf(env)) {
    try { for (const n of readdirSync(dir)) if (n.startsWith(`late-${hearer}-`) || n.startsWith(`now-${hearer}-`)) rmSync(join(dir, n), { force: true }); } catch { /* no such place */ }
  }
}
