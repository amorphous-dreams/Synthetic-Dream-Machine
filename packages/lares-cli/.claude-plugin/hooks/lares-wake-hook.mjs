#!/usr/bin/env node
/*
 * SessionStart observes the container through the checkout's shim, reads the worn face's entries in play and memory index
 * through the same shim, and carries them into the wake beside the homes line (road `L43`). The home reading retains its own CLI
 * route. No read acts to stand a vessel. What the wake says lives in `lares-wake-core.mjs`, which spawns
 * `lares-menu-read.mjs` for the menu read.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { surfaceText } from "./lares-house-root.mjs";
import { askPast, lay } from "./lares-iris-holds.mjs";
import { hookInput, landingStarts } from "./lares-spirit-core.mjs";
import { keepWorkspaceOf, shimRunner, wake, workspaceBindsOf } from "./lares-wake-core.mjs";

// The harness names why the session starts (`startup`, `resume`, `clear`, `compact`, `fork`); every wake leads with the
// entries in play, whatever the source.
let raw = "";
try { raw = readFileSync(0, "utf8"); } catch { /* An empty input carries no source. */ }
const input = hookInput(raw), source = String(input.source ?? "");
const say = (additionalContext) => JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext } });
if (!landingStarts(process.argv)) {
  // The hook leaves inside the item's 15 s; what the house answers later comes on by itself.
  await askPast(import.meta.url, "wake", { input, raw, leaveMs: 13_000, say, late: (said) => said ?? "Lares live wake (SessionStart): the house still reads; its answer reaches you with a later tool call or prompt" });
  process.exit(0);
}

// The keep workspace the house config names: the environment, else the operator's surface env file (as the shim reads both).
const surface = surfaceText(process.env);
const keepWorkspace = keepWorkspaceOf(process.env, surface);

// The bound workspaces, and whether each stands in a work tree (its own `.git`, or an enclosing repo): the VCS answers it.
const workspaces = workspaceBindsOf(process.env, surface);
const treeStands = (dir) => spawnSync("git", ["-C", dir, "rev-parse", "--is-inside-work-tree"], { stdio: "ignore" }).status === 0;

// The folder this session runs in: the harness names it in the hook input; this process's own folder answers where it names none.
const sessionCwd = typeof input.cwd === "string" && input.cwd ? input.cwd : process.cwd();

lay(await wake({ run: shimRunner(import.meta.url), source, keepWorkspace, workspaces, treeStands, sessionCwd }));
process.exit(0);
