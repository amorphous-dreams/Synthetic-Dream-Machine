/**
 * lares-hum-core — A SUMMONED BODY HUMS AT ITS END (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum): its
 * exit lands the return where its own hum never did, its compaction lands the summary as its carry, and nothing else hums.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { HUM_ENDS, compactionWords, exitWords, humPlan, humSummoned, lastWords, rolloutSummary, silentExitWords, stepLeaves, wakeSteps } from "../.claude-plugin/hooks/lares-hum-core.mjs";

const PET = "iris-sprite-awakens";
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/ewer.pours.every-breath`;
const ENV = { LARES_SUMMONED: `${PET}@${ADDRESS}` };

test("an exit the body never hummed lands its return on its own stream, keyed by its bearing (the door takes no stream=); a stream already returned hums nothing twice", () => {
  const plan = humPlan({ hook_event_name: "SessionEnd", reason: "prompt_input_exit" }, ENV, "SessionEnd", { stream: { breath: "om" }, pending: 2 });
  assert.equal(plan.end, "exit");
  assert.deepEqual(plan.argv.slice(0, 4), ["spirit", "hum", PET, "bearing=ewer.pours.every-breath"]);
  assert.equal(plan.argv.length, 4, "the words ride stdin, never the argv");
  assert.match(plan.words, /^hum · exit \(prompt_input_exit\): the hum hook lands this return.*2 moved on its pins unheard/s);
  assert.equal(humPlan({}, ENV, "SessionEnd", { stream: { returned: "2026-12-17T00:00:00Z" } }), null);
  assert.ok(humPlan({}, ENV, "SessionEnd", { stream: null }), "a stream the read never reached still hums");
});

test("a compaction lands the harness's summary as the stream's carry, keyed by its instance; with no summary it still hums, naming the sealed one", () => {
  const plan = humPlan({ compact_summary: "the ewer pours siblings; open: the hum seat", session_id: "s-1" }, ENV, "PostCompact");
  assert.deepEqual(plan, { end: "compaction", argv: ["spirit", "hum", PET, "end=compaction", "bearing=ewer.pours.every-breath", "instance=s-1"], words: "the ewer pours siblings; open: the hum seat" });
  const bare = humPlan({ compact_summary: "  " }, ENV, "PostCompact");
  assert.equal(bare.end, "compaction");
  assert.match(bare.words, /^hum · compaction \(compaction\): the host handed no summary/);
});

// The input Codex 0.178 hands its PostCompact and SessionEnd hooks (its own schemas, post-compact.command.input and
// session-end.command.input): no summary, a trigger and the rollout's path; an end whose reason reads `other`.
const CODEX_COMPACT = { cwd: "/w", hook_event_name: "PostCompact", model: "gpt", session_id: "019e-a1", transcript_path: "/r/rollout.jsonl", trigger: "auto", turn_id: "t1" };
const CODEX_END = { cwd: "/w", hook_event_name: "SessionEnd", reason: "other", session_id: "019e-a1", transcript_path: "/r/rollout.jsonl" };
const rollout = (...messages) => [
  JSON.stringify({ type: "session_meta", payload: {} }),
  ...messages.map((m) => JSON.stringify({ type: "compacted", payload: { message: m, replacement_history: [] } })),
  JSON.stringify({ type: "response_item", payload: { type: "message", text: "\"compacted\" said in passing" } }),
].join("\n");

test("CODEX: a compaction hums the rollout's last compaction summary; a remote compaction's sealed summary hums its trigger and the carry's place", () => {
  assert.equal(rolloutSummary(rollout("first window", "second window")), "second window");
  assert.equal(rolloutSummary(rollout("first window", "")), null, "the LAST compaction speaks: an empty one reads none");
  assert.equal(rolloutSummary("not json\n{\"type\":\"compacted\""), null);
  const read = [];
  const deps = (text) => ({ summary: (path) => { read.push(path); return rolloutSummary(text); }, run: () => {} });
  const plan = humSummoned(CODEX_COMPACT, ENV, "PostCompact", deps(rollout("open: the Codex hum seat")));
  assert.deepEqual(plan.argv, ["spirit", "hum", PET, "end=compaction", "bearing=ewer.pours.every-breath", "instance=019e-a1"]);
  assert.equal(plan.words, "open: the Codex hum seat");
  assert.deepEqual(read, ["/r/rollout.jsonl"]);
  const sealed = humSummoned(CODEX_COMPACT, ENV, "PostCompact", deps(rollout("")));
  assert.equal(sealed.words, compactionWords({ trigger: "auto" }));
  assert.match(sealed.words, /compaction \(auto\).*encrypted.*ahs above stand as its carry/s);
  // Claude hands its summary in the input: the transcript is never read.
  read.length = 0;
  humSummoned({ ...CODEX_COMPACT, compact_summary: "claude's own" }, ENV, "PostCompact", deps(rollout("x")));
  assert.deepEqual(read, []);
});

test("CODEX: an exit hums its return through the same plan a Claude exit takes", () => {
  const plan = humPlan(CODEX_END, ENV, "SessionEnd", { stream: { breath: "ah" } });
  assert.deepEqual(plan.argv.slice(0, 4), ["spirit", "hum", PET, "bearing=ewer.pours.every-breath"]);
  assert.match(plan.words, /^hum · exit \(other\)/);
});

test("no summons, or an event that ends nothing, hums nothing", () => {
  assert.equal(humPlan({}, {}, "SessionEnd"), null);
  for (const event of ["Stop", "PostToolUse", "SessionStart"]) assert.equal(humPlan({}, ENV, event), null, event);
  assert.deepEqual(Object.keys(HUM_ENDS), ["SessionEnd", "SubagentStop", "PostCompact", "PreCompact"]);
  assert.match(exitWords({}, {}), /^hum · exit \(session end\)/);
});

test("the run: an exit reads the stream's fields and the ewer's count, then runs the hum once; a returned stream runs nothing", () => {
  const ran = [];
  const whole = ENV.LARES_SUMMONED.slice(ENV.LARES_SUMMONED.indexOf("@") + 1);
  const deps = (stream) => ({ fields: (address) => { assert.equal(address, whole); return stream; }, pending: () => 0, run: (argv) => ran.push(argv) });
  assert.ok(humSummoned({}, ENV, "SessionEnd", deps({ breath: "om" })));
  assert.equal(ran.length, 1);
  assert.equal(humSummoned({}, ENV, "SessionEnd", deps({ returned: "x" })), null);
  assert.equal(ran.length, 1);
  assert.equal(humSummoned({}, ENV, "SessionEnd", { fields: () => { throw new Error("door down"); }, run: (argv) => ran.push(argv) })?.end, "exit");
  assert.equal(humSummoned({}, {}, "SessionEnd", deps(null)), null);
});

// The input Copilot CLI 1.0.127 hands its sessionEnd and preCompact hooks (read off its own bundle, app.js: `runNativeEventHooks`
// and the compaction processor): camelCase, no event name, no post-compaction event at all.
const COPILOT_END = { sessionId: "cp-7", timestamp: 1765940000000, cwd: "/w", reason: "user_exit" };
const COPILOT_COMPACT = { sessionId: "cp-7", timestamp: 1765940000000, cwd: "/w", transcriptPath: "/c/events.jsonl", trigger: "auto", customInstructions: "" };

test("COPILOT: the event rides the argv (Copilot names none); its sessionEnd hums the return, its preCompact hums the coming compaction by trigger and session", async () => {
  const { eventOf } = await import("../.claude-plugin/hooks/lares-host-core.mjs");
  assert.equal(eventOf(COPILOT_END, "sessionEnd"), "SessionEnd");
  assert.equal(eventOf(COPILOT_COMPACT, "preCompact"), "PreCompact");
  const end = humPlan(COPILOT_END, ENV, "SessionEnd", { stream: { breath: "ah" } });
  assert.deepEqual(end.argv.slice(0, 4), ["spirit", "hum", PET, "bearing=ewer.pours.every-breath"]);
  assert.match(end.words, /^hum · exit \(user_exit\)/);
  const read = [];
  const plan = humSummoned(COPILOT_COMPACT, ENV, "PreCompact", { summary: (p) => { read.push(p); return "an earlier window"; }, run: () => {} });
  assert.deepEqual(plan.argv, ["spirit", "hum", PET, "end=compaction", "bearing=ewer.pours.every-breath", "instance=cp-7"]);
  assert.equal(plan.words, compactionWords({ trigger: "auto", before: true }));
  assert.match(plan.words, /compaction \(auto\).*preCompact alone.*no summary exists yet.*ahs above stand as its carry/s);
  assert.deepEqual(read, [], "before a compaction no summary exists: the transcript (an earlier window's) is never read");
});

// ---- codex.reads.its-stream: a wake that landed nothing hums so by name, never "its ahs above stand as its carry" ----
const BRIEF = "[ewer.pours.every-breath] ahi-nalu · the orders\nLAND YOUR WORDS AS TEXT through the door.\n";
const SUMMONS = "summoned by hand · codex-cli\n";
// The rollout the 2026-12-17 04:16Z Codex body left: its last message, then task_complete naming it again.
const CODEX_SILENT = [
  JSON.stringify({ type: "session_meta", payload: {} }),
  JSON.stringify({ type: "response_item", payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: "an earlier say" }] } }),
  JSON.stringify({ type: "event_msg", payload: { type: "task_complete", last_agent_message: "Lares (Ink-Clerk): I couldn't access the requested `lares get` interface,\nso I haven't read the stream." } }),
].join("\n");

test("the wake's own steps: the ahs standing now that its stream never named; nothing claimed where either side stands unread", () => {
  assert.deepEqual(wakeSteps({ stood: "aa11 bb22" }, ["aa11", "bb22"]), []);
  assert.deepEqual(wakeSteps({ stood: "aa11" }, ["aa11", "cc33"]), ["cc33"]);
  assert.deepEqual(wakeSteps({ stood: "none" }, ["cc33"]), ["cc33"]);
  assert.equal(wakeSteps({}, ["cc33"]), null);
  assert.equal(wakeSteps({ stood: "none" }, null), null);
  assert.equal(wakeSteps(undefined, []), null);
  const stream = "lar:///ha.ka.ba/shrine/spirit/ahi-nalu/ewer.pours.every-breath";
  assert.deepEqual(stepLeaves(stream, [`${stream}/ah/aa11`, `forge:${stream}/ah/bb22`, `${stream}-two/ah/cc33`]), ["aa11", "bb22"]);
});

test("CODEX: an exit whose wake landed no ah hums `refused: no door` with the body's last words, never a silent carry", () => {
  const read = [];
  const ran = [];
  const deps = { fields: () => ({ breath: "om", text: BRIEF + SUMMONS, stood: "aa11" }), steps: () => ["aa11"], pending: () => 0, lastWords: (path) => { read.push(path); return lastWords(CODEX_SILENT); }, run: (argv) => ran.push(argv) };
  const plan = humSummoned(CODEX_END, ENV, "SessionEnd", deps);
  assert.deepEqual(plan.argv.slice(0, 4), ["spirit", "hum", PET, "bearing=ewer.pours.every-breath"]);
  assert.match(plan.words, /^hum · exit \(other\) · refused: no door: /);
  assert.match(plan.words, /Its last words: Lares \(Ink-Clerk\): I couldn't access the requested `lares get` interface, so I haven't read the stream\./);
  assert.doesNotMatch(plan.words, /ahs above stand as its carry/);
  assert.deepEqual(read, ["/r/rollout.jsonl"]);
  assert.equal(ran.length, 1);
  // A wake that landed an ah hums the plain carry, and reads no transcript.
  read.length = 0;
  const landed = humSummoned(CODEX_END, ENV, "SessionEnd", { ...deps, steps: () => ["aa11", "cc33"] });
  assert.match(landed.words, /^hum · exit \(other\): the hum hook lands this return/);
  assert.deepEqual(read, []);
  // A stream the read never reached claims nothing either way.
  assert.match(humPlan(CODEX_END, ENV, "SessionEnd", { stream: null }).words, /^hum · exit \(other\): the hum hook/);
});

test("last words read off either host's transcript; a transcript with none reads null and the words say so", () => {
  assert.equal(lastWords(CODEX_SILENT), "Lares (Ink-Clerk): I couldn't access the requested `lares get` interface, so I haven't read the stream.");
  assert.equal(lastWords(JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "claude's last" }] } })), "claude's last");
  assert.equal(lastWords(JSON.stringify({ type: "session_meta", payload: {} })), null);
  assert.equal(lastWords(""), null);
  assert.match(silentExitWords({}), /^hum · exit \(session end\) · refused: no door: .*Its transcript gave no last words\.\n$/s);
  assert.ok(lastWords(JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "x".repeat(900) }] } })).length <= 400);
});
