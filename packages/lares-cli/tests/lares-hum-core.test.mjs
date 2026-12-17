/**
 * lares-hum-core — A SUMMONED BODY HUMS AT ITS END (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/ewer.pours.every-breath): its
 * exit lands the return where its own hum never did, its compaction lands the summary as its carry, and nothing else hums.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { HUM_ENDS, compactionWords, exitWords, humPlan, humSummoned, rolloutSummary } from "../.claude-plugin/hooks/lares-hum-core.mjs";

const PET = "iris-sprite-awakens";
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/ewer.pours.every-breath`;
const ENV = { LARES_SUMMONED: `${PET}@${ADDRESS}` };

test("an exit the body never hummed lands its return on its own stream, keyed by its bearing (the door takes no stream=); a stream already returned hums nothing twice", () => {
  const plan = humPlan({ hook_event_name: "SessionEnd", reason: "prompt_input_exit" }, ENV, "SessionEnd", { stream: { breath: "om" }, pending: 2 });
  assert.equal(plan.end, "exit");
  assert.deepEqual(plan.argv.slice(0, 4), ["spirit", "hum", PET, "bearing=ewer.pours.every-breath"]);
  assert.match(plan.argv[4], /^text=hum · exit \(prompt_input_exit\): the hum hook lands this return.*2 moved on its pins unheard/s);
  assert.equal(humPlan({}, ENV, "SessionEnd", { stream: { returned: "2026-12-17T00:00:00Z" } }), null);
  assert.ok(humPlan({}, ENV, "SessionEnd", { stream: null }), "a stream the read never reached still hums");
});

test("a compaction lands the harness's summary as the stream's carry, keyed by its instance; with no summary it still hums, naming the sealed one", () => {
  const plan = humPlan({ compact_summary: "the ear hears siblings; open: the hum seat", session_id: "s-1" }, ENV, "PostCompact");
  assert.deepEqual(plan, { end: "compaction", argv: ["spirit", "hum", PET, "end=compaction", "text=the ear hears siblings; open: the hum seat", "instance=s-1"] });
  const bare = humPlan({ compact_summary: "  " }, ENV, "PostCompact");
  assert.equal(bare.end, "compaction");
  assert.match(bare.argv[4], /^text=hum · compaction \(compaction\): the host handed no summary/);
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
  assert.deepEqual(plan.argv, ["spirit", "hum", PET, "end=compaction", "text=open: the Codex hum seat", "instance=019e-a1"]);
  assert.deepEqual(read, ["/r/rollout.jsonl"]);
  const sealed = humSummoned(CODEX_COMPACT, ENV, "PostCompact", deps(rollout("")));
  assert.equal(sealed.argv[4], `text=${compactionWords({ trigger: "auto" })}`);
  assert.match(sealed.argv[4], /compaction \(auto\).*encrypted.*ahs above stand as its carry/s);
  // Claude hands its summary in the input: the transcript is never read.
  read.length = 0;
  humSummoned({ ...CODEX_COMPACT, compact_summary: "claude's own" }, ENV, "PostCompact", deps(rollout("x")));
  assert.deepEqual(read, []);
});

test("CODEX: an exit hums its return through the same plan a Claude exit takes", () => {
  const plan = humPlan(CODEX_END, ENV, "SessionEnd", { stream: { breath: "ah" } });
  assert.deepEqual(plan.argv.slice(0, 4), ["spirit", "hum", PET, "bearing=ewer.pours.every-breath"]);
  assert.match(plan.argv[4], /^text=hum · exit \(other\)/);
});

test("no summons, or an event that ends nothing, hums nothing", () => {
  assert.equal(humPlan({}, {}, "SessionEnd"), null);
  for (const event of ["Stop", "PostToolUse", "SessionStart"]) assert.equal(humPlan({}, ENV, event), null, event);
  assert.deepEqual(Object.keys(HUM_ENDS), ["SessionEnd", "PostCompact", "PreCompact"]);
  assert.match(exitWords({}, {}), /^hum · exit \(session end\)/);
});

test("the run: an exit reads the stream's fields and the ear's count, then runs the hum once; a returned stream runs nothing", () => {
  const ran = [];
  const deps = (stream) => ({ fields: () => stream, pending: () => 0, run: (argv) => ran.push(argv) });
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
  assert.match(end.argv[4], /^text=hum · exit \(user_exit\)/);
  const read = [];
  const plan = humSummoned(COPILOT_COMPACT, ENV, "PreCompact", { summary: (p) => { read.push(p); return "an earlier window"; }, run: () => {} });
  assert.deepEqual(plan.argv, ["spirit", "hum", PET, "end=compaction", `text=${compactionWords({ trigger: "auto", before: true })}`, "instance=cp-7"]);
  assert.match(plan.argv[4], /compaction \(auto\).*preCompact alone.*no summary exists yet.*ahs above stand as its carry/s);
  assert.deepEqual(read, [], "before a compaction no summary exists: the transcript (an earlier window's) is never read");
});
