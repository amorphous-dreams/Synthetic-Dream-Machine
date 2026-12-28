#!/usr/bin/env node
/**
 * shows-press — every carrier's `#/shows` examples PRESSED against one scratch vessel, and each answer read for its shape.
 *
 * ── WHAT THE PARSE WITNESS CANNOT SEE ───────────────────────────────────────────────────────────
 * The contact walk's `help` door binds every example's cli line at its carrier (the vessel's `call`, bind alone). An example
 * that binds can still lie about what the door ANSWERS: a default that names a wiki no vessel holds, a band the carrier never tables. The glass already
 * presses each tiddler (comms-ux 12b, `afford-view.tid`'s ▶ button): affordance-read's `sigilOf` turns the tiddler into the one sigil
 * a terminal, a seat and a button hand `call`. This witness presses the same bytes through the same door, from a terminal
 * (`lares -`, which reads one sigil on stdin and sends it whole to the vessel's `call` verb), and reads what came back.
 *
 * ── THE VERDICTS ────────────────────────────────────────────────────────────────────────────────
 *   answers           the envelope reads ok, and any band it names stands in the carrier's `#/answers`. A host door
 *                     (`handler/host` or `handler/seat` on the answer) counts here as BOUND: the vessel bound the tiddler's params
 *                     against `#/takes` and handed them to the terminal or the seat, whose own door runs the act.
 *   refuses-as-shown  the call refused, and the tiddler's own tagline names that refusal code (a code the carrier's `#/refuses`
 *                     or `#/answers` tables): the example demonstrates the refusal.
 *   held              not pressed, and SAID so per tiddler, with its reason (below).
 *   red               refused with a code the tiddler does not name, answered a band the carrier never tables, asked a hand
 *                     the tiddler's gate testimony never names, threw, or felled the vessel. A press that never answers stays
 *                     pending: no clock reads it red, and the runner's own cancel ends the census.
 *
 * ── HELD TIDDLERS: THE TIDDLERS' OWN TESTIMONY DECIDES, NEVER A HAND LIST ───────────────────────────────
 *   hand         the carrier's `#/gate` holds a carrier-wide gate (a gate tiddler named after no arg) reading `who/hand`; or the
 *                example binds an arg whose tiddler reads `gate/hand`, or whose same-named gate tiddler reads `who/hand` (the oracle's
 *                `coins`, `fresh`). The press stands as a seat (the harness mark, `CLAUDECODE=1`), so a hand act would only
 *                answer `asks`. The posture reads the runner's own environment and never sets it: a seat's run carries its mark through
*                and holds these tiddlers; the operator's own terminal carries no mark and presses them. No flag strips a mark.
 *   custody      a carrier-wide gate named for a live custody door (`CUSTODY_GATES`) or holding a key a scratch vessel's
 *                test route never seats (`CUSTODY_KEYS`: a face root, a cold route, a quorum's seats, the keep key).
 *   placeholder  the tiddler binds a `<placeholder>` value (`base/<hash>`): it teaches a shape, and no press can fill it.
 *   off-surface  the tiddler binds an arg the cli skin never takes, so the terminal renders no line for it (affordance-read's
 *                `linesOf` drops it on that surface); the glass may still press it.
 *   canon-reach  a write carrier (`.puts` `.adds` `.renames` `.removes`) whose tiddler binds `recipe/lararium` or a `from/` bag: it lands in canon,
 *                which the witness never seeds and a scratch house takes no write into. The law holding, never a red.
 *   no-bag       the tiddler binds a `bag/` slug no scratch genesis seats (`ABSENT_BAGS`).
 *   watch        only under `--hold-watch`: a watch tiddler binds a face session, and `lares -` rides a one-shot call. By default the
 *                tiddler presses with a face fill (`WATCH_FILL`: `face=0 hold=1000`).
 *
 * ── ISOLATION (CLAUDE.md, the house root law) ───────────────────────────────────────────────────
 * One vessel, founded fresh under a scratch `LAR_ROOT` (`mkdtemp` under `LAR_STAGE_DIR`, else the OS temp dir, never inside
 * this checkout), its genesis copied in, its custody seeded and unlocked through the test door (`tools/seed-test-custody.mjs`,
 * `tools/unlock-test-custody.mjs`), exactly as `tests/harness/instance.ts` stands a staged vessel. Every child runs with
 * `LAR_BAGS` and `LAR_GENESIS` removed, so no canon source resolves to the checkout's `bags/`. The tracked tree's
 * `git status --porcelain` reads the same after the run as before it, or the run reads red (tree-clean's law).
 * A press that fells the daemon reads red, and the vessel re-stands on the same root before the next press.
 *
 * A carrier whose `#/takes` names `yes` receives `yes=true` beside the sigil: the intent an agent off a terminal names in
 * place of the terminal's y/N (the carriers' own `#/gate` testimony), said on the tiddler's line.
 *
 * Usage:
 *   node tools/shows-press.mjs [--plan] [--only <address substring>] [--keep]
 *     --plan   read the pack and print the census with every pressable tiddler as `would-press`; stands no vessel
 *     --only   press only the carriers whose bare address holds the substring
 *     --hold-watch  hold the watch tiddlers (class `watch`) in place of pressing them with a face fill
 *     --keep   leave the scratch root on disk after the run, and print where
 * Exit: 0 no red · 1 any red tiddler, or a write into the tracked tree · 2 no built shore, or no vessel would stand.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const TOOL = "shows-press";
const SHORE = resolve(import.meta.dirname, "..");
const TW5_DIST = join(SHORE, "packages/lararium-tw5/dist");
const CLI_BIN = join(SHORE, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_MAIN = join(SHORE, "packages/lararium-node/dist/src/main.js");
const NODE_CWD = join(SHORE, "packages/lararium-node");
const WARD_ROUTE = pathToFileURL(join(SHORE, "tools/test-ward-route.mjs")).href;

/** The marks an AI harness sets (`HARNESS_SEAT_MARKS` in the CLI's local connector). */
const SEAT_MARKS = ["CLAUDECODE", "CODEX_SANDBOX", "CODEX_SANDBOX_NETWORK_DISABLED", "LARES_SUMMONED"];

/** Carrier-wide gate names that stand for a live custody door. */
export const CUSTODY_GATES = new Set(["custody", "quorum", "root", "keep-key"]);
/** Gate keys a scratch vessel's published test route never seats. */
export const CUSTODY_KEYS = new Set(["face-root", "route", "seat", "seats", "persona-root-or-seats", "persona-leaf", "keep-key", "vessel"]);
/** The held reasons, in census order. */
export const HELD_REASONS = ["hand", "custody", "placeholder", "off-surface", "canon-reach", "no-bag", "no-content", "face-unmounted", "watch"];
/** Carriers whose tiddlers WRITE a record; one reaching canon (`recipe/lararium`, a `from/` bag) lands where a scratch house takes no write. */
const WRITE_CARRIER = /\.(puts|adds|renames|removes)$/;
/** Carriers whose examples need content no scratch house holds (a source bag lacking the title, a host directory of carriers, a bundle file). */
const NO_CONTENT = /(carriage\.bag\.copies|carriage\.bag\.loads|carriage\.bundle\.repacks)$/;
const CANON_BAG = "lar:///ha.ka.ba/bags/lararium";
/** Bag slugs a tiddler names that no scratch genesis seats (the witness never seeds canon, and invents no bag). */
export const ABSENT_BAGS = new Set(["notes"]);
/** What a watch face fill hands a watch tiddler: a face session to bind to, and a short hold so the one-shot call answers. */
export const WATCH_FILL = { face: "0", hold: "1000" };

/** How many times a felled vessel re-stands before every remaining press reads red. */
const RESTANDS = 3;

const PLACEHOLDER = /<[^<>\s][^<>]*>/;

/** True where `text` names `code` as a whole word (a code's own hyphens bind inside it). */
export function mentions(text, code) {
  const esc = code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9-])${esc}([^a-z0-9-]|$)`, "i").test(text);
}

/**
 * THE PLAN: every carrier the vessel's wiki holds (`vessel.carriers()`: each API carrier and its slot records), each with its `#/shows` tiddlers, each tiddler either pressable (its sigil, read
 * through affordance-read's `linesOf` on the cli surface) or held with its reason. `lib` hands the readers in
 * (`linesOf`, `takesLines`, `seatHintLines`, `skinLines`, `carrierOf`, `carrierViewOfText` from affordance-read, `parseHasLines`
 * from affordance-lines), so a test plants records and reads the same derivation.
 */
export function planTiddlers(pack, lib, { only = null, posture = "seat", watch = "fill" } = {}) {
  const records = pack.records ?? {};
  const textOf = (t) => (Object.prototype.hasOwnProperty.call(records, t) ? records[t] : undefined);
  const view = lib.carrierViewOfText(textOf);
  const out = [];
  for (const address of Object.keys(pack.carriers ?? {}).sort()) {
    if (only !== null && !address.includes(only)) continue;
    const title = lib.carrierOf(view, address);
    if (title === null) { out.push({ address, title: null, tiddlers: [], unread: "no carrier record answers this address in the pack" }); continue; }
    const args = lib.takesLines(textOf, title);
    const argNames = new Set(args.map((r) => r.name));
    const gates = lib.seatHintLines(textOf, title).filter((r) => r.entity === "gate");
    const wide = gates.filter((g) => !argNames.has(g.name));
    const handGate = posture === "hand" ? undefined : wide.find((g) => g.params["who"] === "hand");
    const custodyGate = wide.find((g) => CUSTODY_GATES.has(g.name) || CUSTODY_KEYS.has(g.params["key"] ?? ""));
    const handArg = new Set(posture === "hand" ? [] : [
      ...args.filter((r) => r.params["gate"] === "hand").map((r) => r.name),
      ...gates.filter((g) => argNames.has(g.name) && g.params["who"] === "hand").map((g) => g.name),
    ]);
    const bands = lib.parseHasLines(textOf(`${title}#/answers`) ?? "", "band").map((r) => r.name);
    const refusals = lib.parseHasLines(textOf(`${title}#/refuses`) ?? "", "refusal").map((r) => r.name);
    const codes = [...new Set([...refusals, ...bands])];
    const takesYes = argNames.has("yes");
    const watches = argNames.has("until") && argNames.has("face");
    const sigils = new Map(lib.linesOf(textOf, title, "#/shows", "cli").filter((r) => r.entity === "example" && typeof r.sigil === "string").map((r) => [r.name, r.sigil]));
    const tiddlers = lib.parseHasLines(textOf(`${title}#/shows`) ?? "", "example").map((ex) => {
      const tiddler = { name: ex.name, tagline: ex.role, shown: codes.filter((c) => mentions(ex.role, c)), sigil: sigils.get(ex.name) ?? null, fill: {} };
      const bound = [...Object.keys(ex.params).filter((k) => k !== "then"), ...ex.bare];
      const placeholder = Object.entries(ex.params).find(([, v]) => PLACEHOLDER.test(v));
      const handBound = bound.find((k) => handArg.has(k));
      if (handGate) return { ...tiddler, held: "hand", why: `gate ${handGate.name} reads who/hand` };
      if (custodyGate) return { ...tiddler, held: "custody", why: `gate ${custodyGate.name}${custodyGate.params["key"] ? ` key/${custodyGate.params["key"]}` : ""}` };
      if (handBound) return { ...tiddler, held: "hand", why: `binds ${handBound}, a hand's arg` };
      if (placeholder) return { ...tiddler, held: "placeholder", why: `${placeholder[0]}/${placeholder[1]}` };
      if (tiddler.sigil === null) return { ...tiddler, held: "off-surface", why: "the cli skin renders no line for it" };
      if (NO_CONTENT.test(address)) return { ...tiddler, held: "no-content", why: "the example needs content no scratch house holds (a source title, a host directory of carriers, a bundle file)" };
      if (/^sibling:lar:/.test(ex.params["title"] ?? "")) return { ...tiddler, held: "face-unmounted", why: `title/${ex.params["title"]}: the vessel wears one face at a time, and a lit sibling's daemon wiki mounts only when worn` };
      const bagTouch = ["from", "to", "bag"].find((k) => ex.params[k] === CANON_BAG);
      const canonReach = (WRITE_CARRIER.test(address) && (ex.params["recipe"] === "lararium" || /^lar:\/\/\/ha\.ka\.ba\/bags\//.test(ex.params["from"] ?? "")))
        || (/carriage\.bag\./.test(address) && bagTouch !== undefined);
      if (canonReach) return { ...tiddler, held: "canon-reach", why: `a write into canon (${ex.params["recipe"] === "lararium" ? "recipe/lararium" : `${bagTouch ?? "from"}/${ex.params[bagTouch ?? "from"]}`}); the law holding, no scratch house takes it` };
      if (/\.record\.reads$/.test(address) && /^lar:\/\/\/ha\.ka\.ba\/lares\//.test(ex.params["title"] ?? "")) return { ...tiddler, held: "no-bag", why: `title ${ex.params["title"]}: a canon title the scratch genesis does not resolve` };
      // A seed lands in the default layer and never in canon, so a read pinned to the canon bag finds no seeded title there.
      if (/\.record\.reads$/.test(address) && ex.params["bag"] === "lararium") return { ...tiddler, held: "no-bag", why: "bag/lararium: the scratch seeds land in the default layer, never in canon" };
      const absent = ABSENT_BAGS.has(ex.params["bag"] ?? "");
      if (absent) return { ...tiddler, held: "no-bag", why: `bag/${ex.params["bag"]}, a bag no scratch genesis seats` };
      const watchTiddler = watches && !bound.includes("id") && !bound.includes("face") && !/watch\//.test(ex.params["filter"] ?? "");
      if (watchTiddler && watch === "hold") return { ...tiddler, held: "watch", why: "a watch binds a face session; `lares -` rides a one-shot call (tiddler-verbs.ts:730) while the watch line opens a face session (watch-line.ts:36)" };
      // Two faces stand once the sibling lights: a tiddler whose carrier takes `face` and binds none acts as face 0.
      const faceFill = argNames.has("face") && !bound.includes("face") ? { face: "0" } : {};
      return { ...tiddler, fill: { ...(takesYes && !bound.includes("yes") ? { yes: "true" } : {}), ...faceFill, ...(watchTiddler ? WATCH_FILL : {}) } };
    });
    out.push({ address, title, tiddlers, bands, refusals });
  }
  return out;
}

/** The refusal code an envelope's error names: the vessel's own code where the hint or message leads with one. */
export function refusalOf(error) {
  if (!error || typeof error !== "object") return "error";
  const hint = typeof error.hint === "string" ? /^refusal: (\S+)/.exec(error.hint)?.[1] : undefined;
  if (hint) return hint;
  const lead = typeof error.message === "string" ? /^([a-z][a-z0-9]*(?:-[a-z0-9]+)+):/.exec(error.message)?.[1] : undefined;
  return lead ?? (typeof error.code === "string" ? error.code : "error");
}

/** The last JSON object a CLI wrote on stdout, or null. */
export function envelopeOf(stdout) {
  for (const line of String(stdout ?? "").trim().split("\n").reverse()) {
    try { const v = JSON.parse(line); if (v && typeof v === "object") return v; } catch { /* not json */ }
  }
  return null;
}

/**
 * ONE TIDDLER'S VERDICT from one press. `answer` carries `{ code, stdout, stderr, threw }` as the press saw them.
 * Returns `{ verdict, why, bound? }`.
 */
export function verdictOf(tiddler, carrier, answer) {
  if (answer.threw) return { verdict: "red", why: `the press threw: ${answer.threw}` };
  const env = envelopeOf(answer.stdout);
  if (env === null) return { verdict: "red", why: `exit ${answer.code} and no envelope: ${String(answer.stderr ?? "").trim().split("\n").pop() ?? ""}`.trim() };
  const bands = carrier.bands ?? [];
  const shownAs = (code) => tiddler.shown.includes(code);
  if (env.ok === true) {
    const data = env.data && typeof env.data === "object" ? env.data : {};
    const band = typeof data.band === "string" ? data.band : null;
    if (band === "asks") return shownAs("asks") ? { verdict: "refuses-as-shown", why: "asks" } : { verdict: "red", why: "answered asks: a hand the tiddler's gate testimony never names" };
    if (band !== null && bands.length > 0 && !bands.includes(band)) return { verdict: "red", why: `answered band ${band}, which the carrier's #/answers never tables (${bands.join(" · ")})` };
    const handler = typeof data.handler === "string" ? data.handler : null;
    return handler === "host" || handler === "seat" ? { verdict: "answers", why: `bound for the ${handler}`, bound: handler } : { verdict: "answers", why: band ?? "ok" };
  }
  const code = refusalOf(env.error);
  const message = typeof env.error?.message === "string" ? env.error.message : "";
  if (code === "owed" && bands.includes("owed")) return { verdict: "answers", why: "owed" };
  if (shownAs(code)) return { verdict: "refuses-as-shown", why: code };
  return { verdict: "red", why: `refused ${code}${message ? `: ${message}` : ""}` };
}

/**
 * PRESS EVERY PRESSABLE TIDDLER, in pack order. `press(sigil, fill)` answers one press; `vessel`, where given, carries
 * `alive()` and `restand()`, read after each press: a press after which the daemon stands down reads red, and the
 * vessel re-stands before the next one. Returns the results, one per tiddler (held tiddlers carried through).
 */
export async function pressAll(plan, press, vessel = null, { onTiddler = () => {} } = {}) {
  let restands = 0;
  let down = null;
  const results = [];
  for (const carrier of plan) {
    for (const tiddler of carrier.tiddlers) {
      if (tiddler.held) { results.push({ address: carrier.address, example: tiddler, verdict: "held", why: `${tiddler.held}: ${tiddler.why}` }); continue; }
      if (down !== null) { results.push({ address: carrier.address, example: tiddler, verdict: "red", why: down }); continue; }
      // A destructive tiddler (a rename, a removal) moves a seeded title away: the titles its sigil names stand again before it presses.
      if (vessel?.reseed && WRITE_CARRIER.test(carrier.address)) { try { await vessel.reseed(tiddler.sigil); } catch { /* the press reads what stands */ } }
      let answer;
      try { answer = await press(tiddler.sigil, tiddler.fill); } catch (e) { answer = { threw: e instanceof Error ? e.message : String(e) }; }
      let v = verdictOf(tiddler, carrier, answer);
      if (vessel !== null && !vessel.alive()) {
        v = { verdict: "red", why: `the vessel stopped after this press (${v.verdict}: ${v.why})` };
        if (restands >= RESTANDS) down = `no vessel standing: it fell ${restands + 1} times`;
        else {
          restands++;
          try { await vessel.restand(); } catch (e) { down = `no vessel standing: the re-stand refused (${e instanceof Error ? e.message.split("\n")[0] : e})`; }
        }
      }
      const result = { address: carrier.address, example: tiddler, ...v };
      results.push(result);
      onTiddler(result);
    }
  }
  return results;
}

const VERDICTS = ["answers", "refuses-as-shown", "held", "red"];

/** THE CENSUS: one line per carrier, the red and held tiddlers by name, and one totals line. */
export function censusLines(plan, results) {
  const lines = [];
  const by = new Map(plan.map((c) => [c.address, []]));
  for (const r of results) by.get(r.address)?.push(r);
  const tally = (rs) => Object.fromEntries([...VERDICTS, "would-press"].map((v) => [v, rs.filter((r) => r.verdict === v).length]));
  const heldBy = (rs) => HELD_REASONS.map((h) => [h, rs.filter((r) => r.verdict === "held" && r.example.held === h).length]).filter(([, n]) => n > 0);
  const width = Math.max(0, ...plan.map((c) => c.address.length));
  let empty = 0, unread = 0;
  for (const c of plan) {
    const rs = by.get(c.address) ?? [];
    if (c.unread) { unread++; lines.push(`  ${c.address.padEnd(width)}  ✗ ${c.unread}`); continue; }
    if (c.tiddlers.length === 0) { empty++; lines.push(`  ${c.address.padEnd(width)}  no #/shows tiddlers`); continue; }
    const t = tally(rs);
    const bound = rs.filter((r) => r.bound).length;
    const held = heldBy(rs);
    const parts = [
      ...(t["would-press"] ? [`would-press ${t["would-press"]}`] : []),
      `answers ${t.answers}${bound ? ` (bound ${bound})` : ""}`,
      `refuses-as-shown ${t["refuses-as-shown"]}`,
      `held ${t.held}${held.length ? ` (${held.map(([h, n]) => `${h} ${n}`).join(", ")})` : ""}`,
      `red ${t.red}`,
    ];
    lines.push(`  ${c.address.padEnd(width)}  ${parts.join(" · ")}${t.red ? "  ✗" : ""}`);
  }
  const held = results.filter((r) => r.verdict === "held");
  if (held.length) {
    lines.push("", "  held tiddlers (not pressed, each with its reason):");
    for (const r of held) lines.push(`    ${r.address}#${r.example.name}  ${r.why}`);
  }
  const red = results.filter((r) => r.verdict === "red");
  if (red.length) {
    lines.push("", "  ✗ red tiddlers:");
    for (const r of red) lines.push(`    ${r.address}#${r.example.name}  ${r.why}`, `      ${r.example.sigil}${Object.keys(r.example.fill ?? {}).length ? `  (filled: ${Object.entries(r.example.fill).map(([k, v]) => `${k}=${v}`).join(" ")})` : ""}`);
  }
  const t = tally(results);
  const bound = results.filter((r) => r.bound).length;
  const hb = heldBy(results);
  lines.push("", `[${TOOL}] totals: ${plan.length} carrier(s) · ${results.length} example(s)${empty ? ` · ${empty} carrier(s) with no #/shows` : ""}${unread ? ` · ${unread} unread` : ""}`
    + `${t["would-press"] ? ` · would-press ${t["would-press"]}` : ""} · answers ${t.answers}${bound ? ` (bound ${bound})` : ""} · refuses-as-shown ${t["refuses-as-shown"]}`
    + ` · held ${t.held}${hb.length ? ` (${hb.map(([h, n]) => `${h} ${n}`).join(", ")})` : ""} · red ${t.red}`);
  return lines;
}

// ── the real vessel: one scratch root, founded, stood and unlocked as tests/harness/instance.ts stands one ──────────────

/** The environment every child of a press run reads: the scratch root and port, and no canon source pointing at the checkout. */
export function isolatedEnv(base, root, port) {
  const env = { ...base, LAR_ROOT: root, LAR_PORT: String(port), LAR_SAME_ORIGIN: "true" };
  delete env.LAR_BAGS;
  delete env.LAR_GENESIS;
  return env;
}

/** The runner's own posture: a seat's mark in its environment reads `seat`; none reads `hand`. Read, never set. */
export const postureOf = (env) => (SEAT_MARKS.some((m) => env[m]) ? "seat" : "hand");

const freePort = () => new Promise((ok, bad) => {
  const s = createServer();
  s.once("error", bad);
  s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); });
});

/**
 * Run one child to its close: `{ status, stdout, stderr }`, or `{ status: null, threw }` where it never started. The child's
 * own close settles it and no clock does; a child that never closes stays pending until the runner cancels the census.
 */
export function runChild(command, args, { cwd, env, input } = {}) {
  return new Promise((ok) => {
    const child = spawn(command, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "", stderr = "";
    child.stdout.on("data", (d) => { stdout += String(d); });
    child.stderr.on("data", (d) => { stderr += String(d); });
    child.once("error", (e) => ok({ status: null, stdout, stderr, threw: e.message }));
    child.once("close", (code) => ok({ status: code, stdout, stderr }));
    child.stdin.on("error", () => { /* the child left before it read */ });
    child.stdin.end(input ?? "");
  });
}

/** Ask a child to stop and await its exit: the exit alone ends the wait. */
async function stopChild(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise((r) => child.once("exit", r));
  child.kill("SIGTERM");
  await exited;
}

/**
 * Resolve once the daemon's log carries `mark` (true) or the daemon leaves (false): each chunk it writes and its exit are
 * the only events read.
 */
export function logReaches(child, read, mark) {
  return new Promise((ok) => {
    const look = () => { if (read().includes(mark)) { done(true); } };
    const left = () => done(read().includes(mark));
    const done = (v) => { child.stdout?.off("data", look); child.stderr?.off("data", look); child.off("exit", left); child.off("error", left); ok(v); };
    child.stdout?.on("data", look); child.stderr?.on("data", look);
    child.once("exit", left); child.once("error", left);
    if (child.exitCode !== null || child.signalCode !== null) left(); else look();
  });
}

/** Stand one scratch vessel. Throws, naming the step and the tail of its log, where any step refuses. */
export async function standVessel() {
  const stage = process.env.LAR_STAGE_DIR ? (mkdirSync(process.env.LAR_STAGE_DIR, { recursive: true }), process.env.LAR_STAGE_DIR) : tmpdir();
  const root = mkdtempSync(join(stage, "lares-shows-press-"));
  if (resolve(root).startsWith(SHORE + sep)) throw new Error(`the scratch root ${root} stands inside the checkout; name an LAR_STAGE_DIR outside it`);
  cpSync(join(SHORE, "genesis"), join(root, "genesis"), { recursive: true });
  execFileSync(process.execPath, [join(SHORE, "tools/test-scratch-marker.mjs"), root], { stdio: "pipe" });
  execFileSync(process.execPath, [join(SHORE, "tools/seed-test-custody.mjs"), root], { stdio: "pipe" });
  let port = await freePort();
  const wardArgs = (...a) => ["--import", WARD_ROUTE, CLI_BIN, ...a];
  const found = spawnSync(process.execPath, ["--import", WARD_ROUTE, CLI_BIN, "found", "hearth=true", "name=shows-press", `root=${root}`, "skip-build=true", "json=true"], {
    cwd: SHORE, env: isolatedEnv(process.env, root, port, "hand"), encoding: "utf8",
  });
  if (found.status !== 0) throw new Error(`the founding refused (exit ${found.status}):\n${(found.stdout ?? "").slice(-400)}\n${(found.stderr ?? "").slice(-800)}`);

  // LIGHT A SIBLING FACE before the daemon stands (tests/e2e/tiddler-door.test.ts:143-146), so `sibling:lar:///…` and `face=1` visits answer.
  const sibling = await runChild(process.execPath, wardArgs("persona", "new", "1", "name=sibling", "json=true"), { cwd: SHORE, env: isolatedEnv(process.env, root, port) });
  if (sibling.status !== 0) throw new Error(`the sibling face refused (exit ${sibling.status}):\n${(sibling.stdout ?? "").slice(-400)}\n${(sibling.stderr ?? "").slice(-800)}`);

  let child = null;
  let log = "";
  const stand = async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      log = "";
      const c = spawn(process.execPath, [NODE_MAIN, "--root", root, "--port", String(port)], { cwd: NODE_CWD, env: isolatedEnv(process.env, root, port, "hand"), stdio: ["ignore", "pipe", "pipe"] });
      c.stdout.on("data", (d) => { log += String(d); });
      c.stderr.on("data", (d) => { log += String(d); });
      // The daemon's own `phase → live` line, or its exit, decides the wait.
      if (await logReaches(c, () => log, "phase → live")) { child = c; return; }
      await stopChild(c);
      if (!/EADDRINUSE/.test(log)) throw new Error(`the daemon never reached live:\n${log.slice(-3000)}`);
      port = await freePort();
    }
    throw new Error(`no free port held for the daemon:\n${log.slice(-800)}`);
  };
  const unlock = async () => {
    // The test door answers rc 3 while the daemon's door still rises: each ask runs to its own close and the next follows
    // it, so the asks pace themselves and the daemon's exit ends them.
    for (;;) {
      const u = await runChild(process.execPath, [join(SHORE, "tools/unlock-test-custody.mjs"), root]);
      const answer = envelopeOf(u.stdout);
      if (u.status === 0 || answer?.reading === "tree-absent") return;
      if (u.status !== 3) throw new Error(`the test door never unlocked the vessel (rc ${u.status}): ${(u.stdout ?? "").slice(-400)} ${(u.stderr ?? "").slice(-400)}\n  the daemon's log ends:\n${log.slice(-2000)}`);
      if (child === null || child.exitCode !== null || child.signalCode !== null) throw new Error(`the daemon left before the test door unlocked it:\n${log.slice(-2000)}`);
    }
  };
  const cwd = join(root, "press");
  mkdirSync(cwd, { recursive: true });
  // SEED THE NON-CANON RECORDS the examples read, put, move and remove: each one `lares put … create=true json=true`, throwing on ok:false.
  // Canon is never seeded. Runs after each unlock (the first, and every re-stand: a fresh daemon reads the same root, `create=true` lands only where none stands).
  const seed = async (only = null, softAll = false) => {
    for (const r of SEED_RECORDS) {
      if (only !== null && !only(r)) continue;
      const argv = ["put", `title=${r.title}`, "create=true", `text=${r.text}`, ...(r.tag ? [`tag-add=${r.tag}`] : []), ...(r.face ? [`face=${r.face}`] : []), "json=true"];
      const done = await runChild(process.execPath, wardArgs(...argv), { cwd, env: isolatedEnv(process.env, root, port) });
      const env = envelopeOf(done.stdout);
      if (env?.ok === true) continue;
      // `create=true` refuses where the record already stands (a re-stand over the same root): that is the seed holding.
      if (/already|exists|stands/i.test(String(env?.error?.message ?? ""))) continue;
      const why = `seeding ${r.title} refused (exit ${done.status}): ${JSON.stringify(env?.error ?? done.stdout.slice(-300))} ${String(done.stderr ?? "").slice(-300)}`;
      if (r.soft || softAll) { console.error(`[${TOOL}] ${why}; the tiddlers reading it will say so`); continue; }
      throw new Error(why);
    }
  };
  await stand();
  try { await unlock(); await seed(); } catch (e) { await stopChild(child); throw e; }
  // EVERY PRESS RUNS FROM INSIDE THE SCRATCH ROOT: a host door that reads or writes a relative path (`source-uri=./imports/notes`,
  // an export's `out/`) meets the scratch tree, never the checkout.
  return {
    root,
    cwd,
    get port() { return port; },
    env: () => isolatedEnv(process.env, root, port),
    alive: () => child !== null && child.exitCode === null && child.signalCode === null,
    reseed: (sigil) => seed((r) => sigil.includes(r.title), true),
    carriers: async () => {
      // Every API carrier at its bearing, and every slot record (`<address>#/<slot>`) the readers ask by title.
      const filter = `[all[shadows+tiddlers]tag[${API_TAG}]] [all[shadows+tiddlers]prefix[lar:///]regexp[#/]]`;
      const done = await runChild(process.execPath, wardArgs("get", `filter=${filter}`, "fields=title,text", "all=true", "json=true"), { cwd, env: isolatedEnv(process.env, root, port) });
      const env = envelopeOf(done.stdout);
      if (env?.ok !== true) throw new Error(`get refused (exit ${done.status}): ${JSON.stringify(env?.error ?? String(done.stderr ?? "").slice(-300))}`);
      const records = {};
      for (const tiddler of env.data?.entries ?? []) records[tiddler.title] = String(tiddler.fields?.text ?? "");
      const carriers = {};
      for (const title of Object.keys(records)) if (/^lar:\/\/\/[^/#.]+\.[^/#.]+\.[^/#]+$/.test(title)) carriers[title] = {};
      return { carriers, records };
    },
    restand: async () => { if (child) await stopChild(child); await stand(); await unlock(); await seed(); },
    stop: async ({ keep = false } = {}) => {
      if (child) await stopChild(child);
      if (!keep) rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    },
  };
}

/** The tag every API carrier wears. */
const API_TAG = "lar:///ha.ka.ba/lares/api";

/**
 * The non-canon records the #/shows examples read, put, move and remove, each landed with `lares put … create=true`.
 * No `Sibling note`: the vessel wears one face at a time, so h1's wiki stays unmounted and the `sibling:lar:///…` visits hold as `face-unmounted`.
 */
export const SEED_RECORDS = [
  { title: "lar:///ha.ka.ba/lares/docs/pono/example", text: "an example the carriers' tiddlers name" },
  { title: "Room 4", text: "by the window", tag: "memory" },
  { title: "Room 5", text: "[[Room 4]]" },
  { title: "Ledger", text: "the first line" },
  { title: "Old Note", text: "to be struck" },
  { title: "lar:///ha.ka.ba/memory/x", text: "<<~ ahu slot=`#/why`>>\n\nthe reason\n\n<<~/ahu>>", tag: "memory" },
];

/** One press through the terminal's door: `lares -` reads the sigil on stdin and hands it whole to the vessel's `call`. */
export function cliPress(envOf, posture, cwd) {
  return async (sigil, fill = {}) => {
    const extra = Object.entries(fill).map(([k, v]) => `${k}=${v}`);
    const done = await runChild(process.execPath, ["--import", WARD_ROUTE, CLI_BIN, "-", ...extra, "json=true"], { cwd, env: envOf(posture), input: sigil });
    return done.threw !== undefined ? { threw: done.threw } : { code: done.status, stdout: done.stdout, stderr: done.stderr };
  };
}

const treeState = () => spawnSync("git", ["-C", SHORE, "status", "--porcelain"], { encoding: "utf8" }).stdout ?? "";

async function loadLib() {
  const { distModule } = await import("./corpus-read.mjs");
  const read = await distModule(TW5_DIST, "affordance-read.js", TOOL);
  const tiddlers = await distModule(TW5_DIST, "affordance-lines.js", TOOL);
  return { ...read, parseHasLines: tiddlers.parseHasLines };
}

async function main(argv) {
  const opt = (name) => { const i = argv.indexOf(name); return i < 0 ? null : argv[i + 1] ?? null; };
  const planOnly = argv.includes("--plan");
  const keep = argv.includes("--keep");
  const posture = postureOf(process.env);
  for (const need of [CLI_BIN, NODE_MAIN]) {
    if (!existsSync(need)) { console.error(`[${TOOL}] no built shore at ${need}\n  cure: pnpm build`); return 2; }
  }
  const before = treeState();
  let vessel;
  try { vessel = await standVessel(); } catch (e) { console.error(`[${TOOL}] no scratch vessel would stand: ${e instanceof Error ? e.message : e}`); return 2; }
  const halt = () => { void vessel.stop({ keep }).finally(() => process.exit(130)); };
  process.once("SIGINT", halt);
  process.once("SIGTERM", halt);
  // THE CARRIERS COME OFF THE VESSEL'S OWN WIKI: the scratch vessel composes its stack as every vessel does, and the plan
  // reads each API carrier and its slot records there, never a copy the terminal composed.
  let plan;
  try {
    const pack = await vessel.carriers();
    if (Object.keys(pack.carriers).length === 0) throw new Error("the vessel's wiki answered no API carrier");
    plan = planTiddlers(pack, await loadLib(), { only: opt("--only"), posture, watch: argv.includes("--hold-watch") ? "hold" : "fill" });
  } catch (e) {
    await vessel.stop({ keep });
    console.error(`[${TOOL}] the vessel's carriers would not read: ${e instanceof Error ? e.message : e}`);
    return 2;
  }
  if (planOnly) {
    await vessel.stop({ keep });
    const results = plan.flatMap((c) => c.tiddlers.map((tiddler) => (tiddler.held
      ? { address: c.address, tiddler, verdict: "held", why: `${tiddler.held}: ${tiddler.why}` }
      : { address: c.address, tiddler, verdict: "would-press", why: tiddler.sigil })));
    console.log(`[${TOOL}] plan only: the vessel's wiki read, no tiddler pressed · posture ${posture}`);
    for (const l of censusLines(plan, results)) console.log(l);
    return 0;
  }
  console.log(`[${TOOL}] pressing against a scratch vessel at ${vessel.root} (port ${vessel.port}) · posture ${posture}`);
  let results;
  try {
    results = await pressAll(plan, cliPress(vessel.env, posture, vessel.cwd), vessel);
  } finally {
    await vessel.stop({ keep });
  }
  for (const l of censusLines(plan, results)) console.log(l);
  if (keep) console.log(`[${TOOL}] the scratch root stands at ${vessel.root}`);
  const after = treeState();
  const wrote = after !== before;
  if (wrote) {
    console.log(`\n  ✗ the run wrote into the tracked tree; git status before and after differ:`);
    for (const l of after.split("\n").filter((l) => l && !before.split("\n").includes(l))) console.log(`    ${l}`);
  }
  return results.some((r) => r.verdict === "red") || wrote ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error(`[${TOOL}] ${e instanceof Error ? e.stack : e}`); process.exitCode = 2; });
}
