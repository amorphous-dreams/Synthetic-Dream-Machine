// TALOS-SPRITE, FIRST CUT (lar:///ha.ka.ba/lares/docs/pono/the-forge#/talos-sprite): the forge-guard lands one arm's pushed head.
//
// An arm asks by msg to the Talos cluster: a record on the forge's ask shore (`lar:///ha.ka.ba/memory/land/<pet>-<bearing>`,
// tag `land`, breathing `ask`, `about=<branch>@<sha>`, `shrine=<uri>`). Talos cuts a land bench at the trunk's fresh head, picks the
// head's own commits onto it, builds, runs the gates the change touches, and pushes the green to the trunk. It answers twice:
// on the ask's record (breath `landed`, `refused` or `held`) and by stigmergy, one verdict line appended to the asking spirit's
// working slot, so the arm's next breath reads it where it reads everything else. One landing walks at a time; no clock decides.
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

/** The trunk every landing targets in this first cut. */
export const TRUNK = "develop";
/** The witnesses every landing runs, whatever it touched. */
export const WITNESSES = ["genesis-parity", "bcc", "doctype", "evergreen-boundary", "row-blur", "frame-parity", "ahu-pair-parity"];
/** The tag a land ask carries. */
export const LAND_TAG = "land";

/** `<branch>@<sha>` split, or null where the ask names no full head. Pure. */
export function headOf(about) {
  const m = /^(\S+)@([0-9a-f]{7,40})$/.exec(String(about ?? "").trim());
  return m ? { branch: m[1], sha: m[2] } : null;
}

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
  return { packages, witnesses: WITNESSES, host };
}

/** The verdict line Talos lands in the asking spirit's working slot. Pure. */
export function verdictLine({ at, about, outcome, landed, why, gates }) {
  const ran = gates ? ` (gates: ${[...gates.packages.map((p) => `${p} suite`), "witnesses", ...gates.host.map((h) => `${h} owed to the host`)].join(", ")})` : "";
  if (outcome === "landed") return `[${at}] Talos: landed ${about} on ${TRUNK} as ${landed}${ran}.`;
  if (outcome === "held") return `[${at}] Talos: held ${about}: ${why}${ran}. The familiar's host seat runs the host gate and lands it.`;
  return `[${at}] Talos: refused ${about}: ${why}${ran}. Cure it on your bench, push, and ask again.`;
}

/** The fields that answer a land ask on its record. Pure. */
export function landFields({ outcome, landed, why }) {
  return { breath: outcome, ...(landed ? { landed } : {}), ...(why ? { why: String(why).replace(/\s+/g, " ") } : {}) };
}

const hhmm = (now = new Date()) => now.toISOString().slice(11, 16);
const lastLine = (error) => String(error?.stderr || error?.stdout || error?.message || error).trim().split("\n").filter(Boolean).slice(-3).join(" ").replace(/\s+/g, " ").slice(0, 400);

/**
 * The domain arm's hands, as ports so a test drives them: `git(args, cwd)`, `run(cmd, args, opts)`, `put(title, fields)`,
 * `append(title, text)`, `provision(bench)`, `refresh(branch)` (fetch the trunk and the branch into the mirror), `claim(bench)`,
 * `release(bench)`, `scratch()` (a fresh LAR_ROOT per suite).
 */
export async function land(open, hands) {
  const { git, run, put, append, provision, refresh, mirror, benches, claim, release, scratch, now = () => new Date() } = hands;
  const about = open.ask.about, head = headOf(about);
  const answerBoth = async (verdict) => {
    await put(open.title, landFields(verdict));
    if (open.ask.shrine) await append(`${open.ask.shrine}#/work-drives`, `\n${verdictLine({ at: hhmm(now()), about, ...verdict })}\n`).catch(() => {});
    return verdict;
  };
  if (head === null) return answerBoth({ outcome: "refused", why: `land-ask-malformed: about=${about ?? ""} names no <branch>@<sha>` });

  await refresh(head.branch);
  const bench = await mkdtemp(join(benches, "talos-"));
  await rm(bench, { recursive: true, force: true });
  claim(bench);
  let gates;
  try {
    await git(["-C", mirror, "worktree", "add", "--detach", bench, `refs/remotes/origin/${TRUNK}`]);
    const base = (await git(["-C", bench, "rev-parse", "HEAD"])).trim();
    try { await git(["-C", bench, "cat-file", "-e", `${head.sha}^{commit}`]); }
    catch { return await answerBoth({ outcome: "refused", why: `${head.sha} stands nowhere on origin/${head.branch}; push it first` }); }
    const picks = (await git(["-C", bench, "rev-list", "--reverse", "--no-merges", `${base}..${head.sha}`])).split("\n").filter(Boolean);
    if (picks.length === 0) return await answerBoth({ outcome: "refused", why: `nothing to land: every commit of ${about} already stands on ${TRUNK}` });
    try { await git(["-C", bench, "cherry-pick", ...picks]); }
    catch (error) {
      const conflicted = (await git(["-C", bench, "diff", "--name-only", "--diff-filter=U"]).catch(() => "")).split("\n").filter(Boolean);
      await git(["-C", bench, "cherry-pick", "--abort"]).catch(() => {});
      return await answerBoth({ outcome: "refused", why: `the pick onto ${TRUNK} conflicts${conflicted.length ? ` in ${conflicted.join(", ")}` : ""} (${lastLine(error)}); merge ${TRUNK} into your branch` });
    }
    const paths = (await git(["-C", bench, "diff", "--name-only", `${base}..HEAD`])).split("\n").filter(Boolean);
    gates = gatesOf(paths);
    try { await provision(bench); }
    catch (error) { return await answerBoth({ outcome: "refused", why: `the build refused: ${lastLine(error)}`, gates }); }
    for (const pkg of gates.packages) {
      try { await run("npx", ["vitest", "run"], { cwd: join(bench, "packages", pkg), env: { ...process.env, LAR_ROOT: await scratch() } }); }
      catch (error) { return await answerBoth({ outcome: "refused", why: `the ${pkg} suite reads red: ${lastLine(error)}`, gates }); }
    }
    for (const w of gates.witnesses) {
      try { await run("bash", [`tools/${w}-witness.sh`], { cwd: bench }); }
      catch (error) { return await answerBoth({ outcome: "refused", why: `the ${w} witness reads red: ${lastLine(error)}`, gates }); }
    }
    if (gates.host.length) return await answerBoth({ outcome: "held", why: `the change touches tools/, and ${gates.host.join(", ")} runs only at a host seat`, gates });
    try { await git(["-C", bench, "push", "origin", `HEAD:refs/heads/${TRUNK}`]); }
    catch (error) { return await answerBoth({ outcome: "refused", why: `the push refused (${lastLine(error)}); the trunk moved under the gate, so ask again`, gates }); }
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
  const append = (title, text) => exec("lares", ["put", `title=${title}`, `append=${text}`]);
  const scratch = () => mkdtemp(join(benches, ".talos-lar-"));
  return { git, run, put, append, provision, refresh, mirror, benches, claim, release, scratch };
}
