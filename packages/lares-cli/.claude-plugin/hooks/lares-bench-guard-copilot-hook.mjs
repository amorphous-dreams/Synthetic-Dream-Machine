#!/usr/bin/env node
/**
 * lares-bench-guard-copilot-hook — Copilot's `preToolUse` hook that `lares home tend` seats (the reality tunnel's
 * `copilot.bench-guard-hook` row). Copilot hands `{cwd, toolName, toolArgs}` (`toolArgs` a JSON string; the VS Code spelling
 * `tool_name`/`tool_input` reads too) and takes a refusal as `{"permissionDecision":"deny","permissionDecisionReason":…}` on
 * stdout; this adapter lends the call to the bench guard (see lares-bench-guard-host.mjs for how a tasked seat reads).
 */
import { claudeShape, run } from "./lares-bench-guard-host.mjs";

const argsOf = (v) => { if (typeof v !== "string") return v ?? {}; try { return JSON.parse(v); } catch { return {}; } };

run(
  (i) => {
    const a = argsOf(i.toolArgs ?? i.tool_input);
    return claudeShape("copilot", i.toolName ?? i.tool_name, a.command ?? a.cmd, i.cwd);
  },
  (reason) => { process.stdout.write(`${JSON.stringify({ permissionDecision: "deny", permissionDecisionReason: reason })}\n`); },
);
