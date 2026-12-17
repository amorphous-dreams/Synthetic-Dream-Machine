/*
 * lares-host-core — ONE HOOK PER EVENT, EVERY HAND (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/hooks.serve.every-hand;
 * lar:///ha.ka.ba/memory/rulings/hooks-tend-by-intent). Every agentic stream fits the same hospitality: a Codex familiar, a Claude
 * body it launches and the reverse wake and hear alike, so a house hook reads the host off its stdin's shape and answers in that
 * host's shape, never one script per model family.
 *
 *   claude   snake_case input carrying `hook_event_name` (Claude Code also sets CLAUDE_PROJECT_DIR for its hooks, and hands
 *            `permission_mode`); answers `{hookSpecificOutput: {hookEventName, additionalContext}}`
 *   codex    snake_case input carrying `hook_event_name` (Codex 0.178 reads Claude's own answer shape for its hooks)
 *   copilot  camelCase input with no `hook_event_name` (`toolName`, `toolArgs`, `prompt`, `source`, `timestamp`); answers
 *            `{additionalContext}` at the top. Copilot CLI's reading of a hook's stdout rides as testimony here: the house
 *            seated no live probe of it, so a Copilot body may read the line or drop it; the hook never fails on it.
 *
 * A notice (Stop's pending count) rides `systemMessage` for every host: it informs the hand and never blocks the stop.
 * Pure over the input it is handed.
 */

/** The host a hook's input names, read off its shape: `claude`, `codex` or `copilot`. */
export function hostOf(input, env = process.env) {
  const i = input !== null && typeof input === "object" ? input : {};
  if (typeof i.hook_event_name !== "string") {
    const camel = ["toolName", "toolArgs", "toolResult", "timestamp", "initialPrompt"].some((k) => k in i);
    if (camel) return "copilot";
  }
  if (typeof i.permission_mode === "string" || (typeof env.CLAUDE_PROJECT_DIR === "string" && env.CLAUDE_PROJECT_DIR !== "")) return "claude";
  return typeof i.hook_event_name === "string" ? "codex" : "claude";
}

/** Copilot's event names beside the house's (Claude's spelling, which Codex shares). */
const COPILOT_EVENTS = Object.freeze({
  sessionStart: "SessionStart", postToolUse: "PostToolUse", userPromptSubmitted: "UserPromptSubmit", sessionEnd: "SessionEnd", preToolUse: "PreToolUse",
  // Copilot CLI 1.0.127 offers `preCompact` and no post-compaction event (its hooks schema: sessionStart, sessionEnd,
  // userPromptSubmitted, preToolUse, preMcpToolCall, postToolUse, postToolUseFailure, errorOccurred, agentStop, subagentStop,
  // subagentStart, preCompact, permissionRequest, notification), so its compaction hums before the summary exists.
  preCompact: "PreCompact", agentStop: "Stop",
});

/**
 * The event a hook's input names, in the house's spelling. Copilot hands no event name, so its shape answers: a tool's result
 * reads PostToolUse, a prompt UserPromptSubmit, a `source` SessionStart; else `fallback` (the event the seat names in its argv).
 */
export function eventOf(input, fallback = null) {
  const i = input !== null && typeof input === "object" ? input : {};
  if (typeof i.hook_event_name === "string" && i.hook_event_name !== "") return COPILOT_EVENTS[i.hook_event_name] ?? i.hook_event_name;
  if (typeof fallback === "string" && fallback !== "") return COPILOT_EVENTS[fallback] ?? fallback;
  if ("toolResult" in i || "toolName" in i) return "PostToolUse";
  if (typeof i.prompt === "string") return "UserPromptSubmit";
  if ("source" in i || "initialPrompt" in i) return "SessionStart";
  return null;
}

/** The session a hook's input names (Claude and Codex `session_id`, Copilot `sessionId`), or null. */
export function sessionOf(input) {
  const raw = input?.session_id ?? input?.sessionId;
  return typeof raw === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(raw) ? raw : null;
}

/** The answer that hands `context` to the host's next turn, in the host's own shape (one JSON line). */
export function contextAnswer(host, event, context) {
  if (host === "copilot") return JSON.stringify({ additionalContext: context });
  return JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: context } });
}

/** A notice the hand sees and the turn never waits on (Stop's pending count), every host alike. */
export const noticeAnswer = (_host, text) => JSON.stringify({ systemMessage: text });
