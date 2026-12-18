// THE FORGE RUNS ONE PINNED TREE (lar:///forge.runs.a-pinned-tree): the forge's code and every child's code come from ONE tree per
// boot, a detached worktree of the forge's own mirror at the trunk head it heard, provisioned the way a bench provisions (install,
// build). The live checkout never feeds a running forge: the image's /app links reach /checkout only for the boot that cuts the
// first pin. When the trunk moves past code the pin holds, the keeper cuts the next pin beside the running one, stops taking new
// asks once it stands built, and re-execs the forge on it at kairos: no land walk and no body this process holds still runs.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { access, readdir, rm } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { basename, delimiter, dirname, join, resolve, sep } from "node:path";

const exec = promisify(execFile);

/** Where the pins rest: a dot dir on the bench volume (one filesystem with the pnpm store, so installs hardlink); the reap's worktree walk and its orphan sweep both pass dot dirs by. */
export const PIN_ROOT = "/forge/benches/.forge-pin";
/** The paths whose change moves code the forge or its children run; a trunk move outside them keeps the pin. */
export const PIN_PATHS = ["tools", "packages", "bags", "genesis", "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"];

/** The trunk head a tree stands pinned at, read off its place (`<root>/<sha>`), or null where the tree rests elsewhere (the checkout). Pure but for realpath. */
export function pinHeadOf(tree, root = PIN_ROOT, real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } }) {
  const at = real(tree), under = real(root);
  if (dirname(at) !== under) return null;
  const head = basename(at);
  return /^[0-9a-f]{40}$/.test(head) ? head : null;
}

/**
 * The environment a pinned forge and its children carry: the pin's own `lares` first on PATH (pnpm's root bin shim), LARES_BIN and
 * LAR_GENESIS naming the pin's own CLI and genesis. Any PATH entry an older pin left falls away. Pure.
 */
export function pinEnv(tree, env = process.env, root = PIN_ROOT) {
  const kept = String(env.PATH ?? "").split(delimiter).filter((dir) => dir !== "" && !dir.startsWith(root + sep));
  return { ...env, PATH: [join(tree, "node_modules", ".bin"), ...kept].join(delimiter), LARES_BIN: join(tree, "packages", "lares-cli", "bin", "lares.mjs"), LAR_GENESIS: join(tree, "genesis") };
}

/** Does the trunk's move from `from` to `to` touch code the forge runs? A forge on no pin (null) always moves. */
export async function pinMoves(from, to, { mirror, git = (args) => exec("git", args) } = {}) {
  if (from === null) return true;
  if (from === to) return false;
  try { await git(["-C", mirror, "diff", "--quiet", from, to, "--", ...PIN_PATHS]); return false; }
  catch (error) { if (error?.code === 1) return true; throw error; }
}

const built = async (tree) => { try { await access(join(tree, "node_modules", ".modules.yaml")); await access(join(tree, "packages", "lares-cli", "dist")); return true; } catch { return false; } };

/**
 * Cut the pin for `head`: a detached worktree of `mirror` at `<root>/<head>`, provisioned whole. A pin already standing built answers
 * as it stands; a half-made one leaves and cuts anew. Each worktree move takes the mirror's lock (`lock(work)`).
 */
export async function cutPin(head, { mirror, root = PIN_ROOT, git = (args) => exec("git", args), provision, lock = (work) => work(), isBuilt = built } = {}) {
  const tree = join(root, head);
  if (await isBuilt(tree)) return tree;
  await lock(async () => {
    await git(["-C", mirror, "worktree", "remove", "--force", tree]).catch(() => {});
    await rm(tree, { recursive: true, force: true });
    await git(["-C", mirror, "worktree", "prune"]);
    await git(["-C", mirror, "worktree", "add", "--detach", tree, head]);
  });
  try { await provision(tree); }
  catch (error) {
    await lock(async () => { await git(["-C", mirror, "worktree", "remove", "--force", tree]).catch(() => rm(tree, { recursive: true, force: true })); });
    throw error;
  }
  return tree;
}

/** Burn every pin but `keep` (the one this forge runs): every other tree leaves through the mirror's worktree road. Answers the burned paths. */
export async function burnPins(keep, { mirror, root = PIN_ROOT, git = (args) => exec("git", args), lock = (work) => work() } = {}) {
  const names = await readdir(root).catch(() => []);
  const burned = [];
  for (const name of names) {
    const tree = join(root, name);
    if (resolve(tree) === resolve(keep)) continue;
    await lock(async () => {
      await git(["-C", mirror, "worktree", "remove", "--force", tree]).catch(() => rm(tree, { recursive: true, force: true }));
      await git(["-C", mirror, "worktree", "prune"]).catch(() => {});
    });
    burned.push(tree);
  }
  return burned;
}

/**
 * THE PIN KEEPER: `running` names the head this process runs (null: the checkout). `hear()` answers the trunk head the mirror holds;
 * `moves(from, to)` reads whether code moved between them; `cut(head)` answers a built pin tree; `exec(tree)` replaces this process.
 * Acts `hold()` while they run (a land walk, a body until its end); the keeper re-execs only once no hold stands. A pin standing
 * ready stops new asks (`admits()` reads false), so the in-flight acts drain and the next process takes what waits.
 */
export function pinKeeper({ running = null, hear, moves, cut, exec: reexec, say = (line) => console.log(`forge-pin: ${line}`) }) {
  let holds = 0, ready = null, gone = false, attending = null, again = false, wanted = null;
  const settle = () => {
    if (gone || ready === null || holds > 0) return;
    gone = true;
    say(`re-execs on ${ready.tree} (trunk ${ready.head.slice(0, 10)}); no act holds`);
    reexec(ready.tree);
  };
  const once = async () => {
    const head = await hear();
    if (!head || head === running || head === wanted || head === ready?.head) return;
    if (!await moves(running, head)) return;
    wanted = head;
    say(`trunk ${head.slice(0, 10)} moves code the forge runs (${running ? running.slice(0, 10) : "the checkout"}); cutting its pin`);
    try { const tree = await cut(head); if (wanted === head) { ready = { head, tree }; say(`pin ${head.slice(0, 10)} stands built; new asks wait for the re-exec`); } }
    catch (error) { say(`pin ${head.slice(0, 10)} refused (${String(error?.message ?? error).replace(/\s+/g, " ").slice(0, 300)}); the forge runs on, the next hearing cuts again`); }
    finally { if (wanted === head) wanted = null; }
    settle();
  };
  /** Hear the trunk once; a hearing during one runs one more after it. Never throws. */
  const attend = () => {
    if (attending) { again = true; return attending; }
    attending = (async () => { do { again = false; try { await once(); } catch (error) { say(`the trunk hearing refused (${String(error?.message ?? error).replace(/\s+/g, " ")})`); } } while (again && !gone); })().finally(() => { attending = null; });
    return attending;
  };
  /** An act holds the running tree until its release (idempotent); the last release opens kairos. */
  const hold = () => {
    holds++;
    let released = false;
    return () => { if (released) return; released = true; holds--; settle(); };
  };
  return { attend, hold, admits: () => ready === null, get holds() { return holds; }, get ready() { return ready; } };
}
