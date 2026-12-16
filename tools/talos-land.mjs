// TALOS-SPRITE, THE DOMAIN ARM (lar:///ha.ka.ba/lares/docs/pono/the-forge#/talos-sprite): the forge-guard lands one crest.
//
// The house arm asks by msg (lar:///ha.ka.ba/memory/rulings/one-msg-shape): kilo's talos pass judges each arm's run fact, its
// gates gather the ready heads into a crest, and the crest lands as ONE record on the forge's ask shore
// (a stream of Talos's shrine, `lar:///ha.ka.ba/shrine/sprite/talos/crest-<key>`, tag `crest`, breathing `ask`, `msg-to` the land
// hand, `msg-from` the talos pass,
// `caused-by=<branch>@<sha> …` the heads in order, `listenable=crest-ready`, `subscribable=land`, `place=forge-node`). The arm
// never asks by hand: the `memory/land/<pet>-<bearing>` ask burned, since the crest road covers every head a run fact readies.
// Talos cuts a land bench at the trunk's fresh head, picks each head's own commits onto it in order, builds, runs the gates the
// change touches, and pushes the green to the trunk. It answers on the crest's record (breath `landed`, `refused` naming the
// `red` heads where it can, or `held`), which the pass hears; a red crest naming no culprit bisects through smaller crests. A
// lone head's verdict, and a landed crest's, also lands as words in each asking arm's OWN stream (its bench branch
// `bench/<pet>/<stream>` names `shrine/spirit/<pet>/<stream>`; lar:///ha.ka.ba/memory/rulings/a-sprite-keeps-a-shrine), never a
// `<shrine>/talos` side stream, so the arm's next breath reads it. One landing walks at a time; no clock decides.
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { HOME_RECIPE, twinBurns } from "./summon-launch.mjs";

const exec = promisify(execFile);

/** The trunk every landing targets in this first cut. */
export const TRUNK = "develop";
/** The witness fleet every landing runs, whatever it touched: CI's own roster (ci-cells.mjs, the `rest` cell), where a witness enrols by existing. */
export const WITNESS_RUN = ["tools/witness-all.sh", "--except-apart"];
/** The tag a crest msg carries (talos-ears.ts `CREST_TAG`). */
export const CREST_TAG = "crest";
/** The seat a held crest awaits: the familiar's host seat (talos-ears.ts `HOST_SEAT`). */
export const HOST_SEAT = "lar:///ha.ka.ba/lararium/hand/host-seat";
/** Every spirit's shrine root: a head's verdict line lands in the asking arm's stream, `<root><pet>/<stream>`. */
export const SHRINE = "lar:///ha.ka.ba/shrine/spirit/";

/** The pet a bench branch names (`bench/<pet>/<bearing>`), or null. Pure. */
export const petOf = (branch) => /^bench\/([a-z0-9][a-z0-9-]*)\//.exec(String(branch ?? ""))?.[1] ?? null;
/** The asking arm's own stream a bench branch names (`bench/<pet>/<stream>` -> `shrine/spirit/<pet>/<stream>`), or null. Pure. */
export const streamOf = (branch) => {
  const m = /^bench\/([a-z0-9][a-z0-9-]*)\/([a-zA-Z0-9][a-zA-Z0-9._-]*)$/.exec(String(branch ?? ""));
  return m ? `${SHRINE}${m[1]}/${m[2]}` : null;
};

/**
 * The gates a change asks, from the paths it touches. Pure.
 * - every package it touches runs its own vitest suite;
 * - every landing runs the witnesses;
 * - a change under `tools/` owes every `tools/*.test.mjs`, and the shim suite among them refuses an AI seat and needs a host
 *   (python3, the hand-act guard), so Talos names that gate a HOST GATE: the landing holds for the familiar's host seat, never
 *   lands on a skipped gate.
 */
export function gatesOf(paths) {
  const packages = [...new Set(paths.map((p) => /^packages\/([^/]+)\//.exec(p)?.[1]).filter(Boolean))].sort();
  const host = paths.some((p) => p.startsWith("tools/")) ? ["tools/*.test.mjs"] : [];
  return { packages, witnesses: WITNESS_RUN, host };
}

/** The verdict line Talos lands in the asking spirit's working slot. Pure. */
export function verdictLine({ at, about, outcome, landed, why, gates }) {
  const ran = gates ? ` (gates: ${[...gates.packages.map((p) => `${p} suite`), "witnesses", ...gates.host.map((h) => `${h} owed to the host`)].join(", ")})` : "";
  if (outcome === "landed") return `[${at}] Talos: landed ${about} on ${TRUNK} as ${landed}${ran}.`;
  if (outcome === "held") return `[${at}] Talos: held ${about}: ${why}${ran}. The familiar's host seat runs the host gate and lands it.`;
  return `[${at}] Talos: refused ${about}: ${why}${ran}. Cure it on your bench, push, and ask again.`;
}

/**
 * The fields that answer a crest on its record; `red` names the culprit heads' branches where the walk read them, and a held
 * crest names the `gate` the forge cannot run and the `seat` it awaits. Pure.
 */
export function landFields({ outcome, landed, why, red, gate, seat }) {
  return {
    breath: outcome, ...(landed ? { landed } : {}), ...(why ? { why: String(why).replace(/\s+/g, " ") } : {}), ...(red?.length ? { red: red.join(" ") } : {}),
    ...(outcome === "held" ? { gate: gate ?? "", seat: seat ?? HOST_SEAT } : {}),
  };
}

/** The realm the forge wiki holds: an arm's stream rests there (forge-launch.mjs `FORGE_REALM`). */
export const FORGE_REALM = "forge";
/** The breaths of a stream whose body still works (or waits to): a fold leaves it to its hum. */
export const BREATHING = ["ask", "om"];

/**
 * THE LESSONS A LANDED STREAM CARRIES HOME (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin; approved by the operator
 * 2026-12-16): the lines its words tag `gem:` and the lines that lead `hum ·` (a hum's own summary), in order, each once. An agent
 * tags; the fold reads. Pure.
 */
export function lessonsOf(text) {
  const out = [];
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const m = /^[ \t]*(?:[*#]+[ \t]*)?(?:gem:|hum[ \t]+·)[ \t]*(\S.*)$/i.exec(line);
    if (m && !out.includes(m[1].trim())) out.push(m[1].trim());
  }
  return out;
}
/** The one line a fold lands on its shrine's `#/kulana`: the stream, its landed head, and its lessons. Pure. */
export function foldLine({ stream, sha, day, lessons }) {
  const leaf = String(stream).split("/").pop();
  const said = lessons.length ? lessons.join(" · ") : "its hum named no lesson (no `gem:` or `hum ·` line); git holds its words";
  return `''Folded (${day}, stream ${leaf}, landed ${sha}).'' ${said}`.replace(/\s+/g, " ");
}

/**
 * A LANDED STREAM FOLDS (agathodaemon.folds.at-landing): KAIROS, its head lands. Its lessons append to its shrine's `#/kulana`,
 * then the stream tiddler burns under the base it read, and its home twin with it; git holds the ashes (the forge realm's mirror).
 * A stream whose body still breathes (`ask`, `om`) takes `landed=<sha>` and waits: its hum is then the fold's kairos (forge-launch.mjs
 * `actOn` folds a stream that rests naming `landed`). The hands: `read(title)` -> `{ fields, hash }` or null in the forge wiki,
 * `kulana(pet, line)`, `burn(title, hash)`, `twin(title)`, `mark(title, fields)`. Answers what moved, or why nothing did.
 */
export const LANDED_FIELD = "landed";
export async function fold(stream, sha, { read, kulana, burn, twin, mark, now = () => new Date() }) {
  const pet = /^lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]*)\//.exec(String(stream ?? ""))?.[1];
  if (!pet) return { folded: false, why: "names no spirit's stream" };
  const live = await read(stream);
  if (!live?.hash) return { folded: false, why: "absent" };
  if (BREATHING.includes(live.fields?.breath ?? "")) {
    if (live.fields[LANDED_FIELD] !== sha) await mark(stream, { [LANDED_FIELD]: sha });
    return { folded: false, why: `breathes ${live.fields.breath}; its hum folds it` };
  }
  await kulana(pet, foldLine({ stream, sha, day: now().toISOString().slice(0, 10), lessons: lessonsOf(live.fields?.text) }));
  await burn(stream, live.hash);
  await twin(stream).catch(() => false);
  return { folded: true };
}

const hhmm = (now = new Date()) => now.toISOString().slice(11, 16);
const lastLine = (error) => String(error?.stderr || error?.stdout || error?.message || error).trim().split("\n").filter(Boolean).slice(-3).join(" ").replace(/\s+/g, " ").slice(0, 400);

/**
 * The domain arm's hands, as ports so a test drives them: `git(args, cwd)`, `run(cmd, args, opts)`, `put(title, fields)`,
 * `append(title, text)`, `provision(bench)`, `refresh(branch)` (fetch the trunk and the branch into the mirror), `claim(bench)`,
 * `release(bench)`, `scratch()` (a fresh LAR_ROOT per suite).
 */
export async function land(open, hands) {
  const { git, run, put, append, provision, refresh, mirror, benches, claim, release, scratch, folds = null, now = () => new Date() } = hands;
  const heads = open.ask?.heads ?? [];
  const about = heads.map((h) => `${h.branch}@${h.sha}`).join(" ");
  const answerBoth = async (verdict) => {
    await put(open.title, landFields(verdict));
    // A lone head's verdict is its own; a landed crest lands every head and a held crest holds every head. A red crest of many
    // bisects, so it speaks to no arm yet.
    if (heads.length === 1 || verdict.outcome !== "refused") {
      for (const h of heads) {
        const stream = streamOf(h.branch);
        if (stream) await append(stream, `\n${verdictLine({ at: hhmm(now()), about: `${h.branch}@${h.sha}`, ...verdict })}\n`).catch(() => {});
      }
    }
    // THE LANDING FOLDS EACH ARM'S STREAM, after its verdict line lands there (the line rides into git with the ashes).
    if (verdict.outcome === "landed" && folds !== null) {
      for (const h of heads) { const stream = streamOf(h.branch); if (stream) await fold(stream, verdict.landed ?? h.sha, { ...folds, now }).catch(() => {}); }
    }
    return verdict;
  };
  if (heads.length === 0) return answerBoth({ outcome: "refused", why: `crest-malformed: caused-by names no <branch>@<sha>` });

  for (const h of heads) await refresh(h.branch);
  const bench = await mkdtemp(join(benches, "talos-"));
  await rm(bench, { recursive: true, force: true });
  claim(bench);
  let gates;
  try {
    await git(["-C", mirror, "worktree", "add", "--detach", bench, `refs/remotes/origin/${TRUNK}`]);
    const base = (await git(["-C", bench, "rev-parse", "HEAD"])).trim();
    // Each head's own commits pick in the crest's order; a head whose commits all stand on the trunk brings none.
    const picked = new Set();
    let brought = 0;
    for (const h of heads) {
      try { await git(["-C", bench, "cat-file", "-e", `${h.sha}^{commit}`]); }
      catch { return await answerBoth({ outcome: "refused", red: [h.branch], why: `${h.sha} stands nowhere on origin/${h.branch}; push it first` }); }
      const picks = (await git(["-C", bench, "rev-list", "--reverse", "--no-merges", `${base}..${h.sha}`])).split("\n").filter((c) => c && !picked.has(c));
      if (picks.length === 0) continue;
      try { await git(["-C", bench, "cherry-pick", ...picks]); }
      catch (error) {
        const conflicted = (await git(["-C", bench, "diff", "--name-only", "--diff-filter=U"]).catch(() => "")).split("\n").filter(Boolean);
        await git(["-C", bench, "cherry-pick", "--abort"]).catch(() => {});
        return await answerBoth({ outcome: "refused", red: [h.branch], why: `the pick of ${h.branch}@${h.sha} onto ${TRUNK} conflicts${conflicted.length ? ` in ${conflicted.join(", ")}` : ""} (${lastLine(error)}); merge ${TRUNK} into your branch` });
      }
      for (const c of picks) picked.add(c);
      brought++;
    }
    if (brought === 0) return await answerBoth({ outcome: "refused", why: `nothing to land: every commit of ${about} already stands on ${TRUNK}` });
    const paths = (await git(["-C", bench, "diff", "--name-only", `${base}..HEAD`])).split("\n").filter(Boolean);
    gates = gatesOf(paths);
    try { await provision(bench); }
    catch (error) { return await answerBoth({ outcome: "refused", why: `the build refused: ${lastLine(error)}`, gates }); }
    for (const pkg of gates.packages) {
      try { await run("npx", ["vitest", "run"], { cwd: join(bench, "packages", pkg), env: { ...process.env, LAR_ROOT: await scratch() } }); }
      catch (error) { return await answerBoth({ outcome: "refused", why: `the ${pkg} suite reads red: ${lastLine(error)}`, gates }); }
    }
    try { await run("bash", gates.witnesses, { cwd: bench }); }
    catch (error) { return await answerBoth({ outcome: "refused", why: `the witness fleet reads red: ${lastLine(error)}`, gates }); }
    if (gates.host.length) return await answerBoth({ outcome: "held", gate: gates.host.join(" "), seat: HOST_SEAT, why: `the change touches tools/, and ${gates.host.join(", ")} runs only at a host seat`, gates });
    try { await git(["-C", bench, "push", "origin", `HEAD:refs/heads/${TRUNK}`]); }
    catch (error) {
      // The gates retry a moved target on the head's own ref, so the line names the move in their words.
      const now = (await git(["-C", mirror, "ls-remote", "origin", `refs/heads/${TRUNK}`]).catch(() => "")).split(/\s+/)[0] || "unknown";
      return await answerBoth({ outcome: "refused", why: `${TRUNK} moved from ${base.slice(0, 10)} to ${now.slice(0, 10)} under the gate (${lastLine(error)})`, gates });
    }
    const landed = (await git(["-C", bench, "rev-parse", "--short=10", "HEAD"])).trim();
    return await answerBoth({ outcome: "landed", landed, gates });
  } catch (error) {
    return answerBoth({ outcome: "refused", why: `talos-hand-broken: ${lastLine(error)}`, gates });
  } finally {
    await git(["-C", mirror, "worktree", "remove", "--force", bench]).catch(() => {});
    await rm(bench, { recursive: true, force: true }).catch(() => {});
    release(bench);
  }
}

/** ONE SHIP AT A TIME: Talos walks one landing to its end before the next, so two greens never race the trunk. */
export function talosWalk(walk = land) {
  let tail = Promise.resolve();
  return (open, hands) => { const next = tail.then(() => walk(open, hands)); tail = next.catch(() => {}); return next; };
}

/** The real hands, over the forge's own exec and door. */
export function forgeHands({ mirror, benches, provision, refresh, claim, release }) {
  const git = async (args) => (await exec("git", args, { maxBuffer: 64 * 1024 * 1024 })).stdout;
  const run = (cmd, args, opts) => exec(cmd, args, { maxBuffer: 64 * 1024 * 1024, ...opts });
  const put = (title, fields) => exec("lares", ["put", `title=${title}`, "recipe=forge", `fields=${JSON.stringify(fields)}`]);
  // An arm's stream rests in the forge wiki: the verdict lands there, never on its home twin (a twin that took words never burns).
  const append = (title, text) => exec("lares", ["put", `title=${title}`, "recipe=forge", `append=${text}`]);
  const scratch = () => mkdtemp(join(benches, ".talos-lar-"));
  return { git, run, put, append, provision, refresh, mirror, benches, claim, release, scratch, folds: foldHands() };
}

/** One record through the door, `{ fields, hash }`, or null where the wiki holds none. */
export async function doorRead(title, recipe) {
  try {
    const { stdout } = await exec("lares", ["get", `title=${title}`, `recipe=${recipe}`, "aperture=arc", "json=true"], { maxBuffer: 16 * 1024 * 1024 });
    const tiddler = JSON.parse(stdout)?.data?.tiddler;
    return tiddler?.hash ? { fields: tiddler.fields ?? {}, hash: tiddler.hash } : null;
  } catch { return null; }
}
/** A base-checked delete through the door; answers whether the record left. */
export async function doorBurn(title, recipe, base) {
  const { stdout } = await exec("lares", ["delete", `title=${title}`, `recipe=${recipe}`, `base=${base}`, "json=true"]);
  return JSON.parse(stdout)?.ok === true;
}
/** The home twin's hands: read and burn in the shrine's home wiki. */
export const homeTwinHands = () => ({ read: (title) => doorRead(title, HOME_RECIPE), remove: (title, hash) => doorBurn(title, HOME_RECIPE, hash) });
/** Burn a forge stream's home twin where it reads twin-only. */
export const burnHomeTwin = (title) => twinBurns(title, FORGE_REALM, homeTwinHands());
/** The fold's real hands, over the house's doors. */
export function foldHands() {
  return {
    read: (title) => doorRead(title, "forge"),
    kulana: (pet, line) => exec("lares", ["spirit", "ah", pet, "slot=#/kulana", `add=${line}`]),
    burn: async (title, hash) => { if (!(await doorBurn(title, "forge", hash))) throw new Error(`the stream ${title} moved past ${hash}`); },
    twin: burnHomeTwin,
    mark: (title, fields) => exec("lares", ["put", `title=${title}`, "recipe=forge", `fields=${JSON.stringify(fields)}`]),
  };
}
