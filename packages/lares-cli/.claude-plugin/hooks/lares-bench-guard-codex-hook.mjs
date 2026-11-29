#!/usr/bin/env node
/**
 * lares-bench-guard-codex-hook — Codex's `[[hooks.PreToolUse]]` hook that `lares home tend` seats (the reality tunnel's
 * `codex.bench-guard-hook` row). Codex hands `{cwd, tool_name, tool_input:{command}}` and reads exit 2 with stderr as a
 * refusal; this adapter lends the call to the bench guard (see lares-bench-guard-host.mjs for how a tasked seat reads).
 */
import { claudeShape, run } from "./lares-bench-guard-host.mjs";

run(
  (i) => claudeShape("codex", i.tool_name, i.tool_input?.command ?? i.tool_input?.cmd, i.cwd),
  (reason) => { process.stderr.write(`${reason}\n`); process.exit(2); },
);
