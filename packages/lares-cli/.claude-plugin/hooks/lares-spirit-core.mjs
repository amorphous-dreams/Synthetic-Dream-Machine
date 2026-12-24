/*
 * lares-spirit-core — what the familiar's hooks say, apart from how they reach the vessel (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum).
 *
 * Five hooks carry a spirit's seasons, each through the checkout's shim and the `lares spirit` door: the wake runs `om`, its
 * group ordered first (Claude Code runs an event's matching hooks in parallel, so the order names the context's order, never a
 * gate); the compaction asks the summary to end on a closing section the PostCompact hook lands; the true-up nudges `ah` and
 * `hum` every N stops (Stop); each spirit's report hums its return through the one hum door
 * (`lares spirit hum <pet> key=<session:agent>`, the report on stdin, PostToolUse on SubagentHandback). The seated familiar's pet name rides each hook as its argument, never an env var.
 *
 * ONLINE ONLY. A shim verb with no vessel standing runs offline over the store (`compose run`), so every hook that reaches
 * the door asks the observation first and acts only where the vessel answers up. A read the budget closes gets SIGTERM alone,
 * so the shim's trap stops its own act. A LANDING CARRIES NO BUDGET: it runs past its hook (`outlive`), and the door's word ends it.
 *
 * Every part here reads text in, text out, so a test drives it with no vessel; every hook exits 0 on any fault, and none
 * ever blocks a compaction.
 */
import { familiarStream } from "./lares-hear-core.mjs";
import { linkSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { envValue, hookHouseRoot, surfaceText } from "./lares-house-root.mjs";
import { spawn } from "node:child_process";
import { OWED_READ, observation, observeArgv, spawnRead } from "./lares-wake-core.mjs";

/**
 * The carry's name, a pair: the command spelling (its stage address, `memory/<word>/`; hum lands it, `end=compaction`) and the
 * display spelling people read (the closing heading the summary ends on, the true-up's line). The CLI's twin (`packages/lares-cli/src/spirit-words.ts`)
 * holds the same pair; a test welds the two.
 */
export const COMPACTION_WORD = "hooili";
export const COMPACTION_DISPLAY = "hoʻoili";

/** A pet name a hook carries; anything else reads as none. */
export const PET = /^[a-z0-9][a-z0-9-]{0,62}$/;
/** The observation's budget: the gate every door read waits on. */
export const OBSERVE_BUDGET_MS = 2_500;
/** The wake's read, after the gate, inside the harness's own bound. */
export const OM_BUDGET_MS = 3_500;
/** How many stops pass between two true-up nudges. */
export const TRUE_UP_EVERY = 25;

/** The seated familiar a hook's argv carries (`node <hook> <pet>`), a default only, or null. */
export function petOf(argv) {
  const pet = argv?.[2];
  return typeof pet === "string" && PET.test(pet) ? pet : null;
}

/**
 * The wake a summons names (`LARES_SUMMONED=<pet>[@<stream address>]`, the launch's mark, tools/summon-launch.mjs): the pet and the
 * stream it serves, or null where no summons started the process or the word reads malformed. A Codex body reads no title and no
 * seated familiar, so its wake hook reads this mark alone.
 */
export function summonedWake(env = process.env) {
  const word = String(env?.LARES_SUMMONED ?? "").trim();
  const at = word.indexOf("@");
  const pet = at < 0 ? word : word.slice(0, at);
  const stream = at < 0 ? null : word.slice(at + 1);
  if (!PET.test(pet)) return null;
  if (stream !== null && !new RegExp(`^lar://[a-z0-9-]*/ha\\.ka\\.ba/shrine/spirit/${pet}(?:[/#][^\\s@'"]*)?$`).test(stream)) return null;
  return { pet, stream, handed: stream !== null && String(env?.LARES_CARD_HANDED ?? "").trim() === "1" };
}

/**
 * THE WAKE A HOOK SERVES (lar:///iris.arm.wakes): a hook fired inside an arm (its input names `agent_id`, which Claude Code hands
 * every tool hook a subagent fires) serves the stream its start recorded for that arm (`readArm(agent_id)`, the word
 * `<pet>@<stream address>`), and nothing where none stands: an arm never hears or hums its parent's stream. Any other hook serves
 * the launch's mark (`LARES_SUMMONED`) as it stands. Answers the env the summoned cores read. Pure over `readArm`.
 */
export function summonedEnv(input, env, readArm) {
  const id = input?.agent_id;
  if (typeof id !== "string" || id === "") return env;
  let word = null;
  try { word = readArm(id); } catch { word = null; }
  // The launch's handed card rode the body's own turn, never an arm's: an arm reads its card whole.
  return { ...env, LARES_SUMMONED: typeof word === "string" ? word : "", LARES_CARD_HANDED: "" };
}

/** Where an arm's wake rests between its hooks: one record per arm beside the session counters, or null for an unsafe id. */
export const armWakePathOf = (dir, agentId) => (dir !== null && typeof agentId === "string" && SESSION.test(agentId) ? join(dir, `arm-${agentId}.json`) : null);
/** The arm's record path under the house's state dir (`stateDirOf`). */
export const armWakePath = (agentId, env = process.env) => armWakePathOf(stateDirOf(env, surfaceText(env)), agentId);
/** Where an arm's record rests when the house's run dir cannot take it (a forge body's `/lar` stands root-owned, so `<root>/run`
 *  never forms): the body's own scratch, as the ewer's cursor rests. The record lives as long as one hook process. */
const armScratchOf = (path, tmp = tmpdir()) => join(tmp, "lares-familiar", basename(path));
/** The word an arm's record holds, or null: the house's run dir first, then the body's scratch. */
export function readArmWake(path, tmp = tmpdir()) {
  if (path === null) return null;
  for (const at of [path, armScratchOf(path, tmp)]) {
    try { const w = JSON.parse(readFileSync(at, "utf8"))?.summoned; if (typeof w === "string" && w !== "") return w; } catch { /* the next place */ }
  }
  return null;
}
/** Lay an arm's record (temp, then rename): the house's run dir, else the body's scratch where that dir cannot form. */
export function writeArmWake(path, word, tmp = tmpdir()) {
  if (path === null) return;
  for (const at of [path, armScratchOf(path, tmp)]) {
    try {
      mkdirSync(dirname(at), { recursive: true });
      const temp = `${at}.${process.pid}.tmp`;
      writeFileSync(temp, `${JSON.stringify({ summoned: word })}\n`);
      renameSync(temp, at);
      return;
    } catch { /* the next place; an arm whose record lands nowhere hears nothing, its hand still breathes */ }
  }
}
/** Burn an arm's record once its stop hummed, in both places. */
export function burnArmWake(path, tmp = tmpdir()) {
  if (path === null) return;
  for (const at of [path, armScratchOf(path, tmp)]) try { rmSync(at, { force: true }); } catch { /* already gone */ }
}
/** The live reader `summonedEnv` takes. */
export const liveArmWake = (env = process.env) => (agentId) => readArmWake(armWakePath(agentId, env));

/**
 * A SUMMONED BODY WAKES ITS STREAM on its own CLI hand (`run(argv)` answers the spawn's result): the om fold, which leads with the
 * waking card (its orders, its words, its breath), keyed by the wake's instance (an arm's id), else the session's. A launch's body
 * and an arm wake by this one fold.
 */
export async function summonedFold(wake, input, run, budget) {
  const by = `lares spirit om ${wake.pet}${wake.stream === null ? "" : ` stream=${wake.stream}`}`;
  try {
    const key = typeof wake.instance === "string" && wake.instance !== "" ? wake.instance : [input?.session_id, input?.sessionId].find((id) => typeof id === "string" && SESSION.test(id)) ?? null;
    const instance = key === null ? [] : [`instance=${key}`];
    const stream = wake.stream === null ? [] : [`stream=${wake.stream}`];
    const result = await settle(run(spiritArgv("om", wake.pet, ...stream, `source=${omSourceOf(input?.source)}`, ...instance)), budget);
    // THE CARD RODE THE LAUNCH (LARES_CARD_HANDED, the launcher's mark beside LARES_SUMMONED): this om still runs, for the stream's wires
    // and key, but an answer it gave whole adds no second card; a fault still speaks, so the body reads why.
    if (wake.handed === true && parseAnswer(result?.stdout)?.ok === true) return `Lares spirit om · ${wake.pet}: your waking card rode your user turn whole, and this wake landed your stream's om mark; read it fresh by hand: ${by}`;
    return omContext(wake.pet, result, null).replace(`read it by hand: lares spirit om ${wake.pet}`, `read it by hand: ${by}`);
  } catch (err) {
    return `Lares spirit om: the wake faulted (${err?.message ?? err}); read it by hand: ${by}`;
  }
}

/** The arg a checkout's repo item passes the om hook (`claude.om-summoned`): wake a summoned body alone, never the familiar. */
export const SUMMONED_ARG = "--summoned";

/**
 * WHICH WAKE THIS SEAT OWES (ah.lands.everywhere): the om hook stands in two seats. The checkout's own `.claude/settings.json`
 * seats it `--summoned` (`claude.om-summoned`, through `$CLAUDE_PROJECT_DIR`), so a forge body wakes its stream wherever its
 * home's hook names a script the forge never holds (the host's `~/.claude` binds there, its commands aimed at the host's clone:
 * live 2026-12-17, a body woke with no card, never read the ah line, and landed its hum by `lares put append=<a path>`). The home
 * seat (`claude.om-hook`) wakes the familiar, and a summoned body where no checkout seat stands (Codex, Copilot, a Claude session
 * outside a checkout). Where both seats stand for one Claude body, the home seat yields, so the body reads one card.
 * Answers "summoned", "familiar", "yield" (a sibling seat wakes it) or "none" (this seat owes nothing). Pure.
 */
export function omSeatOf({ argv, env = process.env, host, projectSettings = null }) {
  const summonedSeat = argv?.[2] === SUMMONED_ARG;
  const wake = summonedWake(env);
  if (summonedSeat) return wake === null ? "none" : "summoned";
  if (wake === null) return "familiar";
  return host === "claude" && seatsSummonedOm(projectSettings) ? "yield" : "summoned";
}

/** True where a Claude settings text seats the om hook `--summoned` under SessionStart. Pure; malformed text reads false. */
export function seatsSummonedOm(text) {
  if (typeof text !== "string") return false;
  let parsed;
  try { parsed = JSON.parse(text); } catch { return false; }
  const groups = Array.isArray(parsed?.hooks?.SessionStart) ? parsed.hooks.SessionStart : [];
  return groups.some((g) => (Array.isArray(g?.hooks) ? g.hooks : []).some((h) => {
    const line = [h?.command, ...(Array.isArray(h?.args) ? h.args : [])].filter((x) => typeof x === "string").join(" ");
    return line.includes("lares-om-hook.mjs") && new RegExp(`(?:^|[\\s"'])${SUMMONED_ARG}(?:$|[\\s"'])`).test(line);
  }));
}

/** The door's argv for one spirit verb, answering JSON. */
export const spiritArgv = (verb, pet, ...rest) => ["spirit", verb, pet, ...rest, "json=true"];

/** The checkout this hook stands in (its `tools/lares-container.sh` reaches the vessel). */
export const checkoutOf = (hookUrl) => join(dirname(fileURLToPath(hookUrl)), "..", "..", "..", "..");

/**
 * The hooks' runner: `observe` and every door verb ride the checkout's shim; `input` rides the shim's stdin whole.
 */
export function shimRun(hookUrl) {
  const shim = join(checkoutOf(hookUrl), "tools", "lares-container.sh");
  return (argv, input = null) => spawnRead(shim, argv, input);
}

/** The JSON answer a door printed: the whole output, else its last line that opens an object; null where none parses. */
export function parseAnswer(stdout) {
  const text = String(stdout ?? "").trim();
  if (!text) return null;
  for (const candidate of [text, ...text.split("\n").filter((line) => line.startsWith("{")).reverse()]) {
    try { const value = JSON.parse(candidate); if (value && typeof value === "object") return value; } catch { /* the next candidate */ }
  }
  return null;
}

/** Race one read against a budget; a read the budget closes gets TERM and answers null. */
export async function settle(read, budgetMs) {
  if (!read) return null;
  let timer;
  // clockless: S — the harness kills a hook at its own bound; a read past the budget answers nothing and its words stay owed.
  const closed = new Promise((resolve) => { timer = setTimeout(() => resolve(null), budgetMs); });
  const result = await Promise.race([read.done, closed]);
  clearTimeout(timer);
  if (result !== null) return result;
  try { read.kill(); } catch { /* the read already left */ }
  return null;
}

/**
 * What the vessel's observation reads: `up`, `down` (its own answer says node.up false), or `owed` (no answer whole inside the
 * budget). One retry rides the event the first ask's close leaves (it stopped), never a sleep. Only `down` names a stand.
 */
export async function vesselReading(run, asks = 2) {
  for (let ask = 0; ask < asks; ask += 1) {
    const seen = await settle(run(observeArgv()), OBSERVE_BUDGET_MS);
    const read = seen === null ? { up: false, owed: true } : observation(seen);
    if (read.up) return "up";
    if (!read.owed) return "down";
  }
  return "owed";
}

/** Does the vessel answer up? The gate every door read waits on; an owed answer reads as no here, and `vesselReading` tells the two apart. */
export const vesselUp = async (run) => (await vesselReading(run, 1)) === "up";

/** The same gate for a landing, with no clock on it: a slow house answers late and still answers. */
export const vesselStands = async (run) => observation(await run(observeArgv()).done).up;

/**
 * A LANDING OUTLIVES ITS HOOK: the harness's clock ends the hook, so the hook hands its input to a process of its own (this script
 * again, under `--landing`) and leaves. Only the door's answer ends that one, or the outbox that takes the words.
 */
export async function outlive(hookUrl, args, raw) {
  const child = spawn(process.execPath, [fileURLToPath(hookUrl), LANDING, ...args], { detached: true, stdio: ["pipe", "ignore", "ignore"] });
  await new Promise((handed) => { child.on("error", handed); child.stdin.on("error", handed); child.stdin.end(raw, handed); });
  child.unref();
}
export const LANDING = "--landing";
/** Takes the landing mark off this process's words; false where the harness itself started the hook. */
export const landingStarts = (argv) => { if (argv[2] !== LANDING) return false; argv.splice(2, 1); return true; };

/** One shell word, single-quoted: what every suggested command wraps a title or a line in. */
export const shq = (word) => `'${String(word).replace(/'/g, `'\\''`)}'`;

/** The longest slug a pet name holds; a title's slug past it would collide once cut, so it names no familiar. */
export const SLUG_CHARS = 62;
/**
 * A SPIRIT-NAME TITLE NAMES ITS PET BEFORE THE FIRST `:` (lar:///ha.ka.ba/memory/rulings/session-names-carry-no-at-host):
 * `ahi-nalu:familiar/house.learns.forgetting` reads as the pet `ahi-nalu`. A turn frame's Session form
 * (`lar://<pet>:<grant>@<host>/<bearing>`) reads the same way. Any other title reads whole.
 */
export const petPart = (title) => {
  const text = String(title ?? "").trim();
  const m = /^(?:lar:\/\/)?([^\s:/@]+):[^\s:/@]+(?:@[^\s/]+)?\/\S*$/.exec(text);
  return m ? m[1] : text;
};
/**
 * THE PET-NAME LAW: a pet name holds no `#`, since `#` carries the slot (`#/slot`) in memetic wikitext
 * (lar:///ha.ka.ba/memory/rulings/one-meaning-per-symbol). A title whose pet part holds one breaks the grammar: it neither slugs
 * (a slug would fold the `#` into a hyphen and name another pet) nor files.
 */
export const titleCarriesSlot = (title) => petPart(title).includes("#");
/** The pet-name grammar as a line states it. */
export const PET_NAME_LAW = "a pet name holds lowercase letters, digits and hyphens (no `#`: `#` carries the slot)";
/** A title's whole slug, uncut. */
export const rawSlug = (title) => petPart(title).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
/** A slug of a session title, as a pet name reads; null where none forms, where the pet part holds a `#`, or where it runs past a pet name's length. */
export function titleSlug(title) {
  if (titleCarriesSlot(title)) return null;
  const slug = rawSlug(title);
  return slug.length <= SLUG_CHARS && PET.test(slug) ? slug : null;
}

/** The line a wake carries where the session's title names another spirit than the seated familiar; null where they agree or no title stands. */
export function titleMismatch(pet, title) {
  if (typeof title !== "string" || title.trim() === "") return null;
  const slug = titleSlug(title);
  if (slug !== null && (slug === pet || slug.startsWith(`${pet}-`))) return null;
  const named = title.trim().slice(0, 80);
  return `this session's title reads "${named}"; the seated familiar reads "${pet}". A rename renames, never retargets: this instance stays ${pet} and wakes from ${pet}'s record. ` +
    `To keep the new name as an alias, record it: lares spirit ah ${pet} slot='#/entry' add=${shq(`''renames:'' ${pet} -> ${named}`)}`;
}

/** The `source=` a SessionStart's `source` names for `om`; an unknown one reads as a startup. */
export const omSourceOf = (source) => (["startup", "resume", "clear", "compact", "fork"].includes(source) ? source : "startup");

/**
 * THE PET THIS WAKE ASKS FOR: EACH FAMILIAR ITS OWN. A session that HOLDS a pet (its counter names one, from an earlier wake of
 * this session id; a startup's counter reads stale) keeps it, and says so to the door (`held=true`), so a retitle reads as that
 * familiar's rename, never a switch. A fresh session hands the door the seated familiar (the hook's argument, a default) with
 * its title beside it, and the door reads the title by the house's one rule: a title naming a standing record wakes it (another
 * instance joining any already awake), a startup's title no record answers prints that familiar's starter as an offer, never the
 * seated card, and a fork's inherited title counts only where its record stands. With none seated, the title's slug asks for
 * itself. One read, never a race of candidates.
 *
 * A TITLE THAT NAMES ITS BEARING LEADS: `<pet>:familiar/<a.b.c>` spells the stream whole, a hand's own act and never an auto-title,
 * so its pet wakes over a held one and over the seated default.
 */
export function wakePet({ source, held, seated, title, offer = null }) {
  const stream = familiarStream(title);
  if (stream !== null) return stream.pet;
  if (holdsPet({ source, held }, held)) return held;
  // A session its wake offered a starter keeps asking for that pet (its shrine may have landed since), never the seated.
  if (source !== "startup" && typeof offer === "string" && PET.test(offer)) return offer;
  return seated ?? titleSlug(title);
}

/** Does this wake hold the pet it asks for: its counter names that pet, from an earlier wake of this session (never a startup's)? */
export const holdsPet = ({ source, held }, pet) => source !== "startup" && typeof held === "string" && PET.test(held) && held === pet;

/**
 * The line a retitle surfaces, by the same held/fresh split: where the session holds a pet, the title reads as that familiar's
 * rename (null where they agree); where it holds none, the title names this session's own familiar, if the operator named the
 * session so or a record stands under that name (an auto-title names nothing new), and the read that wakes it.
 */
export function titleLine(state, title) {
  const held = typeof state?.pet === "string" && PET.test(state.pet) ? state.pet : null;
  if (held !== null) return titleMismatch(held, title);
  const named = String(title ?? "").trim().slice(0, 80);
  if (titleCarriesSlot(title)) return `this session's title "${named}" names no familiar: ${PET_NAME_LAW}. Retitle the session by the pet: lares spirit om <pet>`;
  const raw = rawSlug(title);
  if (raw.length > SLUG_CHARS) return `this session's title "${named}" names no familiar: its slug runs ${raw.length} chars, past the ${SLUG_CHARS} a pet name holds, and a cut slug could collide with another's.`;
  const slug = titleSlug(title);
  if (slug === null) return null;
  return `this session's title reads "${named}" and names ${slug} as its own familiar, if the operator named this session so, or a record stands under that name; no wake has seated a pet in this session yet. ` +
    `Read its card (a starter offered where no record stands): lares spirit om ${slug} title=${shq(petPart(title))}`;
}

/**
 * The pet a later hook of a session reads: the one the wake chose, else the seated default. A session whose wake offered a
 * starter (`offer`, no record yet) wears no pet until one lands, so its hooks stay quiet, never falling back to the seated.
 * A title spelling its stream whole leads here as at the wake, so a carry lands under the pet the next wake asks for.
 */
export const sessionPet = (state, seated) => familiarStream(state?.title)?.pet ?? (typeof state?.pet === "string" && PET.test(state.pet) ? state.pet : typeof state?.offer === "string" && state.offer !== "" ? null : seated);

/** The wake's context: the record `om` answered, or one line naming why it did not and the read that cures it. */
export function omContext(pet, result, mismatch = null) {
  const cure = `read it by hand: lares spirit om ${pet}`;
  let text;
  if (result === null) text = `Lares spirit om · ${pet}: no answer inside the wake's budget; ${cure}`;
  else {
    const answer = parseAnswer(result.stdout);
    if (answer?.ok === true && typeof answer.data?.text === "string") text = answer.data.text;
    else {
      const why = typeof answer?.error?.message === "string" ? answer.error.message : result.error ? `the read did not start (${result.error})` : `the read exited ${result.code ?? result.signal} with no answer`;
      text = `Lares spirit om · ${pet}: ${why.slice(0, 600)}; ${cure}`;
    }
  }
  return (mismatch === null ? text : `${mismatch}\n${text}`).slice(0, 9000);
}

/** The wake's one line where the vessel answers no up: nothing read, nothing run offline. */
export const omDownLine = (pet) => `Lares spirit om · ${pet}: the vessel answers no up, so the wake read nothing; once it stands (tools/lares-container.sh up), read it: lares spirit om ${pet}`;

/** The wake's one line where the vessel's observation stayed owed: the hearth may stand; the read is the arm's to take. */
export const omOwedLine = (pet) => `Lares spirit om · ${pet}: the hearth did not answer the wake in time, so its record stays owed (never read as dark); take it now: \`${OWED_READ.replace("<pet>", pet)}\``;

/**
 * What the compaction asks of its summary where a familiar stands: the carry in fixed slots, so a filter (or a chanter) sees
 * what dropped (era A sunset, 2026-12-14: the record's own #/carry-shape burned, so the slots stand fixed).
 */
export function compactionAsk(pet, inherits = null) {
  const heading = `${COMPACTION_DISPLAY} (${pet})`;
  return [
    `End the summary with a section headed "${heading}", in these fixed slots, one line each where it fits:`,
    `pet: ${pet}`,
    `inherits: ${typeof inherits === "string" && inherits !== "" ? inherits : "none"} (the hash of the ${COMPACTION_DISPLAY} this instance woke from)`,
    "open: the open loops by name (PR numbers, heads, what each waits on, whose hand it needs)",
    "tells: any new tells (a joint to watch, never a debt)",
    "instance: one line on what this instance did",
    `The PostCompact hook lands the whole summary as the ${COMPACTION_DISPLAY} under lar:///ha.ka.ba/memory/${COMPACTION_WORD}/, and writes nothing to the card; ` +
      `its lineage holds the path, and the card (lares spirit om ${pet}) outranks the summary on the next wake.`,
  ].join("\n");
}

/** The yield a reply closed on, whole, or null: a frame crosses a fold by its own shape, never by a word about it. Pure. */
export const yieldOf = (said) => (typeof said === "string" ? said.match(/^<<~ set lares=`yield` .*>>$/gm)?.at(-1) ?? null : null);

/** PreCompact's stdout cap: the harness truncates from the tail past 10,000 chars. */
export const PRECOMPACT_CHARS = 9_800;

/**
 * The PreCompact text, in the handover's order: the card's #/kulana read to the outgoing instance first (the CLI cuts
 * it short enough that the ask still lands), then the carry ask in fixed slots, a manual /compact's own instructions
 * echoed, then the entries in play.
 */
export function precompactText({ pet, inherits = null, card = "", instructions = "", carry = "" }) {
  const parts = [
    pet === null || !card ? null : `The card, read to the outgoing instance before it folds (the record outranks this summary):\n${card}`,
    pet === null ? null : compactionAsk(pet, inherits),
    typeof instructions === "string" && instructions.trim() !== "" ? `The operator's own instructions for this compaction: ${instructions.trim()}` : null,
    carry || null,
  ].filter((p) => p !== null);
  return parts.join("\n\n").slice(0, PRECOMPACT_CHARS);
}

/** Does the session hold work still running (background tasks, crons)? The true-up waits for it. */
export const busy = (input) => [input?.background_tasks, input?.session_crons].some((v) => Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && typeof v === "object" && Object.keys(v).length > 0);

/** Where the familiar hooks keep their counters: the house root's run dir (`<root>/run/familiar`, the root `LAR_ROOT`, else the
 *  shim's LARES_HOUSE), or null where no root stands named (HouseRootUnnamed: the counters rest nowhere, no home stands in). */
export function stateDirOf(env, surface) {
  const root = hookHouseRoot(env, surface);
  return root === null ? null : join(root, "run", "familiar");
}

const SESSION = /^[A-Za-z0-9_-]{1,128}$/;
/** One session's counter file, or null where the session id reads unsafe as a file name. */
export const statePathOf = (dir, sessionId) => (dir !== null && typeof sessionId === "string" && SESSION.test(sessionId) ? join(dir, `stop-${sessionId}.json`) : null);

/** The slot digests a wake handed back (`#/slot` -> 16 hex), each checked; anything else drops. */
export function digestsOf(raw) {
  if (!raw || typeof raw !== "object") return {};
  return Object.fromEntries(Object.entries(raw).filter(([k, v]) => /^#\/[^\s]+$/.test(k) && typeof v === "string" && /^[0-9a-f]{16}$/.test(v)));
}

/** A session's counter: the stops seen, the title the session carried. */
export function readState(path) {
  const none = { turns: 0, title: null, pet: null, offer: null, every: TRUE_UP_EVERY, yielded: null, digests: {} };
  if (path === null) return none;
  try {
    const s = JSON.parse(readFileSync(path, "utf8"));
    return {
      turns: Number.isSafeInteger(s?.turns) ? s.turns : 0,
      title: typeof s?.title === "string" ? s.title : null, pet: typeof s?.pet === "string" && PET.test(s.pet) ? s.pet : null,
      offer: typeof s?.offer === "string" && PET.test(s.offer) ? s.offer : null,
      every: Number.isSafeInteger(s?.every) && s.every > 0 ? s.every : TRUE_UP_EVERY,
      yielded: yieldOf(s?.yielded),
      digests: digestsOf(s?.digests),
    };
  } catch { return none; }
}

/** Whether a holder's process still runs (a process another user owns runs too). */
function holderLives(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e?.code === "EPERM"; }
}

/**
 * HOLD A COUNTER FOR ONE READ-MODIFY-WRITE. The hold lands whole with its holder's pid (a link, so no reader meets it empty), and
 * ends by an event alone: its holder lets go, or its holder's process left. No age breaks it and no count of looks writes past it.
 * A left hold comes off under a hold of its own, reread there, so two waiters never take a third's fresh one.
 */
function withLock(path, act) {
  const hold = `${path}.hold`, mine = `${hold}.${process.pid}`;
  const nap = new Int32Array(new SharedArrayBuffer(4));
  const holderOf = () => { try { return Number(readFileSync(hold, "utf8")); } catch { return null; } };
  const left = (pid) => Number.isSafeInteger(pid) && pid > 0 && !holderLives(pid);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(mine, String(process.pid));
  try {
    for (;;) {
      try { linkSync(mine, hold); break; } catch (e) { if (e?.code !== "EEXIST") throw e; }
      if (left(holderOf())) withLock(hold, () => { if (left(holderOf())) rmSync(hold, { force: true }); });
      else Atomics.wait(nap, 0, 0, 10);
    }
    try { return act(); } finally { rmSync(hold, { force: true }); }
  } finally { rmSync(mine, { force: true }); }
}

/** Read-modify-write one counter under its lock, so two hooks of one session never clobber each other's keys. Answers the state written. */
export function updateState(path, change) {
  if (path === null) return null;
  return withLock(path, () => { const next = change(readState(path)); writeState(path, next); return next; });
}

/** Write a counter whole (temp, then rename); the session's end burns it (`endSession`). */
export function writeState(path, state) {
  try {
    const dir = dirname(path);
    mkdirSync(dir, { recursive: true });
    const temp = `${path}.${process.pid}.tmp`;
    writeFileSync(temp, `${JSON.stringify(state)}\n`);
    renameSync(temp, path);
  } catch { /* a counter that cannot land nudges nothing */ }
}

/** A session's end takes its own counter, keyed on the session id, never by age. */
export function endSession(path) {
  if (path !== null) try { withLock(path, () => rmSync(path, { force: true })); } catch { /* already gone */ }
}

/**
 * ONE OUTBOX (lar:///iris.keeps.an-outbox): a carry the hook could not land (the vessel dark, the door silent or refusing) rests
 * there whole, a `line` entry the CLI's next call pours, through the outbox's own writer (`dist/src/outbox.js`). Its seat: the
 * outbox the process names, else the house root's `run/outbox` (the root the shim names: `lares-house-root.mjs`). Answers the
 * queued words, or null where no seat or no built writer stands.
 */
export async function restInOutbox(argv, stdin, why, env = process.env) {
  try {
    const { enqueue, outboxDir, queuedWords } = await import(new URL("../../dist/src/outbox.js", import.meta.url).href);
    const root = hookHouseRoot(env, surfaceText(env));
    const dir = outboxDir(root === null ? env : { ...env, LARES_HOUSE: root });
    if (dir === null) return null;
    const queued = enqueue({ kind: "line", argv: [...argv], ...(typeof stdin === "string" ? { stdin } : {}) }, { hand: "hook", why, dir });
    return queuedWords(queued.path, queued.fresh);
  } catch { return null; }
}

/** The wake's line where the outbox still holds entries (held ones wait on a hand), or null where it rests empty. */
export async function outboxLine(env = process.env) {
  try {
    const { listOutbox, outboxDir } = await import(new URL("../../dist/src/outbox.js", import.meta.url).href);
    const root = hookHouseRoot(env, surfaceText(env));
    const dir = outboxDir(root === null ? env : { ...env, LARES_HOUSE: root });
    const entries = listOutbox(dir);
    if (entries.length === 0) return null;
    const held = entries.filter((e) => e.held !== undefined).length;
    return `Lares outbox · ${entries.length} entr${entries.length === 1 ? "y rests" : "ies rest"} at ${dir}${held > 0 ? ` (${held} held, each with its refusal, for a hand)` : ""}; the rest pour at the next lares call.`;
  } catch { return null; }
}

/** One stop: the counter moves; the nudge fires every `every` stops. */
export function stopStep(state, every = state.every ?? TRUE_UP_EVERY) {
  const next = { ...state, turns: state.turns + 1 };
  return { state: next, fire: next.turns % every === 0 ? "turns" : null };
}

/** The true-up's words: the doors that true and fold the record, and why they ask now. */
export function trueUpText(pet, step, instance = null) {
  const why = `${step.state.turns} turns passed since the session began`;
  const self = typeof instance === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(instance) ? ` instance=${instance}` : "";
  const open = digestsOf(step?.state?.digests)["#/kulana"];
  return [
    `Lares spirit true-up · ${pet}: ${why}.`,
    `True the record before the next move: add a line with lares spirit ah ${pet} slot='<slot>' add='<line>' on #/kulana${self}; ` +
      `rewrite a slot whole with lares spirit ah ${pet} slot='#/kulana' file=<path> base=${open ?? "<the slot digest your last om or ah handed back>"}${self}` +
      `${open ? " (the digest as of this session's wake; a later ah hands back the newer one)" : ""}; ` +
      `measure: lares spirit hum ${pet}; to trim a slot, fold='<slot>' lists it with its digest, then write it whole under that digest (git keeps what leaves). The budget refuses growth; you choose what stays.`,
  ].join("\n");
}

/**
 * THE FILING LINE, ONE TABLE. A spirit's hand-back opens on its filing line: `<pet> (Lares Spirit)` (a colon after the name reads
 * the same; a name breaking the pet-name grammar files nothing). Every reader of the line reads this table:
 * the role words, the one pattern built from them, and the door's verb the one who filed hums its return through.
 */
const FILING_ROLE = "(Lares Spirit)";
export const FILING = Object.freeze({
  role: FILING_ROLE,
  line: new RegExp(String.raw`^\W*([A-Za-z][\w-]{0,40}):?\s*` + FILING_ROLE.replace(/[()]/g, "\\$&")),
  verb: "hum",
});

/** What a hand-back's FIRST non-blank line files: the pet as its slug; null where the line files nothing. */
export function filingOf(message) {
  const first = String(message ?? "").split("\n").find((line) => line.trim() !== "") ?? "";
  const m = FILING.line.exec(first);
  const pet = m ? titleSlug(m[1]) : null;
  return pet === null ? null : { pet };
}

/** Who the return door hears: the filing line's `<pet>`, else the fallback (the agent's id), slugged. */
export function handbackWho(message, fallback) {
  const filed = filingOf(message);
  if (filed !== null) return filed.pet;
  return titleSlug(String(fallback ?? "")) ?? "spirit";
}

/** The pet the return door hears: the one name a hand-back carries. */
export const handbackPetOf = handbackWho;

/** Does a session's working directory stand inside the checkout or one of the house's bound workspaces? */
export function inHouse(cwd, checkout, workspaces) {
  if (typeof cwd !== "string" || cwd === "") return false;
  const real = (p) => { try { return realpathSync(p); } catch { return null; } };
  const at = real(cwd);
  if (at === null) return false;
  return [checkout, ...workspaces].map(real).some((root) => root !== null && (at === root || at.startsWith(`${root}${sep}`)));
}

/** The directories `LARES_WORKSPACES` binds (`name=dir;…`), as the shim reads it. */
export function workspaceDirsOf(env, surface) {
  return envValue("LARES_WORKSPACES", env, surface).split(";").map((pair) => pair.slice(pair.indexOf("=") + 1).trim()).filter((dir) => dir.startsWith("/"));
}

/** Does this session work inside the house (the checkout, or a bound workspace)? The spirit hooks act nowhere else. */
export const houseSession = (input, hookUrl, env = process.env) => inHouse(input?.cwd, checkoutOf(hookUrl), workspaceDirsOf(env, surfaceText(env)));

/** The session's counter path, under the house's run dir. */
export const sessionCounter = (input, env = process.env) => statePathOf(stateDirOf(env, surfaceText(env)), input?.session_id);

/** The input a hook received, parsed; an empty or broken one reads as {}. */
export function hookInput(text) {
  try { const v = JSON.parse(text); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
