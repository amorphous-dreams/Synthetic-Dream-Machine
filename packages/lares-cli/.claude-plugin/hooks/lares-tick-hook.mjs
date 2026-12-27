#!/usr/bin/env node
/*
 * UserPromptSubmit · THE TICK NAMES ITS DOOR (lar:///ink-clerk.the-tick.renders-from-the-wiki): a prompt that opens on
 * ``<<~ tick title=`<title>`>>`` (a session cron's tick, any hand's) hears ONE line naming the render that unfolds that title.
 * The hook reads no house, so a tick never waits on one; the mind takes the render through the door. Any other prompt hears
 * nothing, and any fault exits 0 in silence.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contextAnswer, eventOf, hostOf } from "./lares-host-core.mjs";
import { hookInput } from "./lares-spirit-core.mjs";

/** The tick sigil a prompt opens on: its title rides one backtick span. */
export const TICK = /^\s*<<~\s*tick\s+title=`([^`\n]+)`\s*>>/;

/** The one line a tick hears. */
export const tickLine = (title) => `Tick · ${title}: \`lares wiki render '${title.replace(/'/g, `'\\''`)}' form=text\``;

/** The line this input's prompt asks for, or null. */
export function tick(input, argv) {
  if (eventOf(input, argv[2] ?? null) !== "UserPromptSubmit" || typeof input?.prompt !== "string") return null;
  const title = TICK.exec(input.prompt)?.[1].trim();
  return title ? tickLine(title) : null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const input = hookInput(readFileSync(0, "utf8"));
    const line = tick(input, process.argv);
    if (line !== null) process.stdout.write(`${contextAnswer(hostOf(input, process.env), "UserPromptSubmit", line)}\n`);
  } catch { /* silent */ }
  process.exitCode = 0;
}
