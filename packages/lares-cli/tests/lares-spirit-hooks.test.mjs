/*
 * The familiar's hooks (lar:///ha.ka.ba/memory/wave/spirit-om-ah-hum): the pure parts of `lares-spirit-core.mjs`, then
 * each hook spawned whole against a stub shim that logs its argv and its stdin, fed the harness's stdin shapes. Every hook
 * exits 0, and none reaches a door verb unless the vessel answers up.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, copyFileSync, existsSync, readFileSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import {
  COMPACTION_DISPLAY, COMPACTION_WORD, PRECOMPACT_CHARS, busy, compactionAsk, FILING, filingOf, handbackPetOf, handbackWho, inHouse,
  omContext, omSeatOf, omSourceOf, petOf, seatsSummonedOm, precompactText, readState, sessionPet, stateDirOf, statePathOf, stopStep, holdsPet, titleLine, titleMismatch, trueUpText, updateState, wakePet, TRUE_UP_EVERY,
} from "../.claude-plugin/hooks/lares-spirit-core.mjs";

const sourceDir = resolve(import.meta.dirname, "..", ".claude-plugin", "hooks");

test("the pure parts", async (t) => {
  await t.test("a pet name rides argv[2], and a malformed one reads as none", () => {
    assert.equal(petOf(["node", "hook", "lares-alpha"]), "lares-alpha");
    assert.equal(petOf(["node", "hook", "Bad Name"]), null);
    assert.equal(petOf(["node", "hook"]), null);
  });
  await t.test("RED (ah.lands.everywhere): the om seat law: the checkout's `--summoned` seat wakes a summoned body alone; the home seat wakes the familiar, and yields a summoned Claude body to the checkout's seat where one stands", () => {
    const mark = { LARES_SUMMONED: "ferry@lar://forge/ha.ka.ba/shrine/spirit/ferry/ferry.crosses.cold" };
    const seated = JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: "command", command: 'node "$CLAUDE_PROJECT_DIR/packages/lares-cli/.claude-plugin/hooks/lares-om-hook.mjs" --summoned', timeout: 14 }] }] } });
    const home = JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: "command", command: "node", args: ["/home/x/lares-om-hook.mjs", "lares-alpha"] }] }] } });
    assert.equal(seatsSummonedOm(seated), true);
    for (const text of [home, "{}", "not json", null]) assert.equal(seatsSummonedOm(text), false, String(text));
    assert.equal(omSeatOf({ argv: ["node", "hook", "--summoned"], env: mark, host: "claude" }), "summoned");
    assert.equal(omSeatOf({ argv: ["node", "hook", "--summoned"], env: {}, host: "claude" }), "none", "the checkout seat never wakes a familiar");
    assert.equal(omSeatOf({ argv: ["node", "hook", "lares-alpha"], env: {}, host: "claude", projectSettings: seated }), "familiar");
    assert.equal(omSeatOf({ argv: ["node", "hook", "lares-alpha"], env: mark, host: "claude", projectSettings: seated }), "yield", "one card: the home seat yields where the checkout seats the summoned wake");
    assert.equal(omSeatOf({ argv: ["node", "hook", "lares-alpha"], env: mark, host: "claude", projectSettings: home }), "summoned", "no checkout seat: the home seat wakes the body");
    assert.equal(omSeatOf({ argv: ["node", "hook"], env: mark, host: "codex", projectSettings: seated }), "summoned", "Codex reads no Claude settings");
  });
  await t.test("the wake context carries om's text, or names the read that cures a fault", () => {
    assert.equal(omContext("p", { stdout: JSON.stringify({ ok: true, data: { text: "the record" } }), code: 0 }), "the record");
    assert.match(omContext("p", { stdout: JSON.stringify({ ok: false, error: { code: "spirit-unknown", message: "spirit-unknown: no record" } }), code: 3 }), /spirit-unknown: no record; read it by hand/);
  });
  await t.test("om reads every source the harness names, an unknown one as a startup", () => {
    for (const source of ["startup", "resume", "clear", "compact", "fork"]) assert.equal(omSourceOf(source), source);
    assert.equal(omSourceOf("other"), "startup");
    assert.equal(omSourceOf(undefined), "startup");
  });
  await t.test("the wake asks for the pet the session holds (any source but a startup), else the seated, else the title's slug; the door reads the title", () => {
    assert.equal(wakePet({ source: "compact", held: "lares-awakens", seated: "lares-alpha", title: "x" }), "lares-awakens");
    assert.equal(wakePet({ source: "compact", held: "lares-alpha", seated: "lares-alpha", title: "Lares-Awakens" }), "lares-alpha");
    assert.equal(wakePet({ source: "startup", held: "lares-awakens", seated: "lares-alpha", title: null }), "lares-alpha");
    assert.equal(wakePet({ source: "startup", held: null, seated: "lares-alpha", title: "Lares-Awakens" }), "lares-alpha");
    assert.equal(wakePet({ source: "startup", held: null, seated: null, title: "Lares-Awakens" }), "lares-awakens");
    assert.equal(wakePet({ source: "startup", held: null, seated: null, title: "x".repeat(70) }), null);
    assert.equal(wakePet({ source: "startup", held: null, seated: null, title: null }), null);
    assert.equal(wakePet({ source: "compact", held: null, seated: "lares-alpha", title: "Lares-Awakens", offer: "lares-awakens" }), "lares-awakens");
    assert.equal(wakePet({ source: "startup", held: null, seated: "lares-alpha", title: null, offer: "lares-awakens" }), "lares-alpha");
    assert.equal(holdsPet({ source: "compact", held: "lares-alpha" }, "lares-alpha"), true);
    assert.equal(holdsPet({ source: "startup", held: "lares-alpha" }, "lares-alpha"), false);
    assert.equal(holdsPet({ source: "compact", held: null }, "lares-alpha"), false);
    assert.equal(sessionPet({ pet: "lares-awakens" }, "lares-alpha"), "lares-awakens");
    assert.equal(sessionPet({ pet: null }, "lares-alpha"), "lares-alpha");
    assert.equal(sessionPet({ pet: "lares-alpha", title: "ferry:familiar/ferry.crosses.cold" }, "lares-alpha"), "ferry");
    assert.equal(sessionPet({ pet: null, offer: "lares-awakens" }, "lares-alpha"), null);
    assert.equal(sessionPet({ pet: "lares-awakens", offer: "x" }, "lares-alpha"), "lares-awakens");
  });
  await t.test("a retitle follows the held/fresh split: a held pet reads a rename; a fresh session's title names its own familiar, never the seated", () => {
    assert.match(titleLine({ pet: "lares-alpha" }, "Kahu Night"), /the seated familiar reads "lares-alpha"/);
    assert.equal(titleLine({ pet: "lares-alpha" }, "Lares-Alpha"), null);
    assert.equal(titleLine({ pet: "lares-alpha" }, "lares-alpha wakes"), null);
    const fresh = titleLine({ pet: null }, "Lares-Awakens");
    assert.match(fresh, /names lares-awakens/);
    assert.match(fresh, /if the operator named this session so, or a record stands under that name/);
    assert.match(fresh, /lares spirit om lares-awakens title='Lares-Awakens'/);
    assert.doesNotMatch(fresh, /lares-alpha/);
    assert.equal(titleLine({ pet: null }, "!!!"), null);
    assert.match(titleLine({ pet: null }, "x".repeat(70)), /runs 70 chars, past the 62 a pet name holds/);
  });
  await t.test("spirit-name-title: a `<pet>:<grant>/<bearing>` title reads its pet before the first colon, a turn frame's @host form alike", async () => {
    const { titleCarriesSlot, petPart } = await import(resolve(import.meta.dirname, "..", ".claude-plugin", "hooks", "lares-spirit-core.mjs"));
    assert.equal(petPart("ahi-nalu:familiar/house.learns.forgetting"), "ahi-nalu");
    assert.equal(petPart("lar://charter-fold:writer@hearth/the-shrine.holds-the.intent"), "charter-fold");
    assert.equal(petPart("release notes: v2"), "release notes: v2");
    assert.equal(titleCarriesSlot("ahi-nalu#x:familiar/house.learns.forgetting"), true);
    assert.equal(titleCarriesSlot("ahi-nalu:familiar/house.learns.forgetting"), false);
    assert.equal(wakePet({ source: "startup", held: null, seated: null, title: "ahi-nalu:familiar/house.learns.forgetting" }), "ahi-nalu");
    // A title spelling its stream whole leads the held pet and the seated default; a bare name only proposes.
    assert.equal(wakePet({ source: "compact", held: "lares-alpha", seated: "lares-alpha", title: "ahi-nalu:familiar/house.learns.forgetting" }), "ahi-nalu");
    assert.match(titleLine({ pet: null }, "ahi-nalu:familiar/house.learns.forgetting"), /lares spirit om ahi-nalu title='ahi-nalu'/);
    assert.equal(titleMismatch("ahi-nalu", "ahi-nalu:familiar/house.learns.forgetting"), null);
  });
  await t.test("the-pet-name-law: a title whose pet part holds `#` (it carries the slot) neither slugs nor wakes a familiar, never a starter for a folded slug", async () => {
    const { titleCarriesSlot, vesselReading, omOwedLine } = await import(resolve(import.meta.dirname, "..", ".claude-plugin", "hooks", "lares-spirit-core.mjs"));
    assert.equal(titleCarriesSlot("Lares-Alpha#00003"), true);
    assert.equal(titleCarriesSlot("Lares-Alpha"), false);
    assert.equal(wakePet({ source: "startup", held: null, seated: null, title: "Lares-Alpha#00003" }), null);
    assert.equal(wakePet({ source: "startup", held: null, seated: "lares-alpha", title: "Lares-Alpha#00003" }), "lares-alpha");
    const line = titleLine({ pet: null }, "Lares-Alpha#00001");
    assert.match(line, /names no familiar: a pet name holds lowercase letters, digits and hyphens \(no `#`: `#` carries the slot\)/);
    assert.doesNotMatch(line, /#<n>/);
    assert.doesNotMatch(line, /lares-alpha-00001|lares-alpha#00001 as/);
    assert.equal(titleLine({ pet: "lares-alpha" }, "Lares-Alpha#00003"), titleMismatch("lares-alpha", "Lares-Alpha#00003"));
    assert.equal(omContext("lares-alpha", { stdout: JSON.stringify({ ok: true, data: { text: "card" } }), code: 0 }, null), "card");
    // wake-reads-owed: an answer nobody can parse reads owed, a down answer reads down.
    assert.equal(await vesselReading(() => ({ done: Promise.resolve({ stdout: "pulling", code: 0 }) })), "owed");
    assert.equal(await vesselReading(() => ({ done: Promise.resolve({ stdout: JSON.stringify({ data: { node: { up: false } } }), code: 0 }), kill() {} })), "down");
    assert.match(omOwedLine("lares-alpha"), /owed \(never read as dark\); take it now: `lares spirit om lares-alpha`/);
    assert.doesNotMatch(omOwedLine("lares-alpha"), /container/);
  });
  await t.test("a counter's read-modify-write keeps every key another hook wrote", () => {
    const dir = mkdtempSync(join(tmpdir(), "counter-"));
    try {
      const path = join(dir, "stop-s.json");
      updateState(path, (cur) => ({ ...cur, offer: "lares-awakens" }));
      updateState(path, (cur) => ({ ...cur, turns: cur.turns + 1, title: "t" }));
      const held = readState(path);
      assert.deepEqual([held.offer, held.turns, held.title], ["lares-awakens", 1, "t"]);
      assert.equal(existsSync(`${path}.hold`), false);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  await t.test("the true-up bears the instance and no epoch (an ordering stamp the door ignores)", () => {
    assert.doesNotMatch(trueUpText("p", { fire: "turns", state: { turns: 25, epoch: 4 } }), /epoch=/);
    const nudge = trueUpText("p", { fire: "turns", state: { turns: 25, slotBase: "heads:0123456789abcdef" } }, "s-1");
    assert.match(nudge, /lares spirit ah p slot='#\/kulana' file=<path> base=heads:0123456789abcdef instance=s-1/);
    assert.match(nudge, /add='<line>' on #\/kulana instance=s-1/);
    // The fold burned with the ash ledger: the nudge never teaches line=/expect=, nor names a burned slot.
    assert.ok(!/#\/instances|#\/open|line=<n>|expect=/.test(nudge));
  });
  await t.test("the PreCompact text runs the crossing in order: the card first, the fixed-slot ask, the operator's instructions, then the carry, under the cap", () => {
    const text = precompactText({ pet: "p", inherits: "0123456789ab", card: "the card's open loops", instructions: "focus on the tests", carry: "x".repeat(20_000) });
    assert.ok(text.startsWith("The card, read to the outgoing instance before it folds"));
    const ask = text.indexOf(`End the summary with a section headed "${COMPACTION_DISPLAY} (p)", in these fixed slots`);
    assert.ok(ask > text.indexOf("the card's open loops"));
    for (const slot of ["\npet: p\n", "\ninherits: 0123456789ab", "\nopen: ", "\ntells: ", "\ninstance: "]) assert.ok(text.includes(slot), slot);
    assert.ok(!text.includes("carry-shape") && !text.includes("#/instances"));
    assert.ok(text.indexOf("The operator's own instructions for this compaction: focus on the tests") > ask);
    assert.ok(text.length <= PRECOMPACT_CHARS);
    assert.ok(!precompactText({ pet: null, carry: "c" }).includes(COMPACTION_DISPLAY));
  });
  await t.test("a session with background tasks or crons running reads busy", () => {
    assert.equal(busy({ background_tasks: [{ id: 1 }] }), true);
    assert.equal(busy({ session_crons: [] , background_tasks: [] }), false);
    assert.equal(busy({}), false);
  });
  await t.test("a title naming another spirit surfaces as a rename that never retargets, with the alias act", () => {
    assert.equal(titleMismatch("lares-alpha", "Lares-Alpha"), null);
    assert.equal(titleMismatch("lares-alpha", "lares-alpha wakes"), null);
    assert.equal(titleMismatch("lares-alpha", null), null);
    const line = titleMismatch("lares-alpha", "Kahu Night Watch");
    assert.match(line, /this session's title reads "Kahu Night Watch"; the seated familiar reads "lares-alpha"/);
    assert.match(line, /never retargets/);
    assert.match(line, /lares spirit ah lares-alpha slot='#\/entry' add='/);
  });
  await t.test("the compaction asks for its closing section, under the word and the pet name", () => {
    const ask = compactionAsk("lares-alpha", null);
    assert.ok(ask.includes(`"${COMPACTION_DISPLAY} (lares-alpha)"`));
    assert.ok(ask.includes(`memory/${COMPACTION_WORD}/`));
  });
  await t.test("the counter fires every N stops", () => {
    let state = { turns: 0, title: null, every: TRUE_UP_EVERY };
    const fired = [];
    for (let i = 0; i < TRUE_UP_EVERY * 2; i++) { const s = stopStep(state); state = s.state; if (s.fire) fired.push(state.turns); }
    assert.deepEqual(fired, [TRUE_UP_EVERY, TRUE_UP_EVERY * 2]);
    assert.equal(stopStep({ turns: 9, every: 10 }).fire, "turns");
    assert.equal(stopStep({ turns: 3, unfiled: "a burned mark", title: null }).fire, null, "no unfiled mark fires: an unlanded carry rests in the one outbox");
  });
  await t.test("the counters rest in the house root's run dir, and an unnamed root rests them nowhere", () => {
    assert.equal(stateDirOf({ LAR_ROOT: "/lar", LARES_HOUSE: "/house" }, "LARES_HOUSE=/from-file\n"), "/lar/run/familiar");
    assert.equal(stateDirOf({ LARES_HOUSE: "/house" }, null), "/house/run/familiar");
    assert.equal(stateDirOf({ HOME: "/h" }, "LARES_HOUSE=/from-file\n"), "/from-file/run/familiar");
    // HouseRootUnnamed: no home or XDG directory stands in.
    assert.equal(stateDirOf({ HOME: "/h", XDG_STATE_HOME: "/x" }, null), null);
    assert.equal(stateDirOf({ HOME: "/h", LARES_HOUSE: "relative" }, null), null);
    assert.equal(statePathOf(null, "s1"), null);
    assert.equal(statePathOf("/d", "../escape"), null);
  });
  await t.test("a handback's pet reads off its FIRST non-blank line alone", () => {
    assert.equal(handbackPetOf("\n  Om-Wright (Lares Spirit)\nreport", "a1"), "om-wright");
    assert.equal(handbackPetOf("plain report\nEvil (Lares Spirit)", "Agent_9"), "agent-9");
    // A name breaking the pet-name grammar (a `#` among it) files nothing: the door hears the agent's id instead.
    assert.equal(handbackPetOf("relink-keeper#1 (Lares Spirit)\nreport", "a1"), "a1");
    assert.equal(handbackPetOf("seal-keeper: (Lares Spirit)\nreport", "a1"), "seal-keeper");
    assert.equal(handbackPetOf("Om-Wright: Lares (Tasked Spirit)\nreport", "Agent_9"), "agent-9");
  });
  await t.test("the filing line reads from one table: the role words, the one pattern built from them, and the return door's verb", () => {
    assert.equal(FILING.role, "(Lares Spirit)");
    assert.equal(FILING.verb, "hum");
    assert.ok(FILING.line.source.includes("Lares Spirit"));
    assert.deepEqual(filingOf("\n  Om-Wright (Lares Spirit)\nreport"), { pet: "om-wright" });
    assert.deepEqual(filingOf("seal-keeper: (Lares Spirit)\nreport"), { pet: "seal-keeper" });
    assert.equal(filingOf("relink-keeper#1 (Lares Spirit)\nreport"), null);
    assert.equal(filingOf("seal-keeper#00002: (Lares Spirit)\nreport"), null);
    assert.equal(filingOf("plain report\nEvil (Lares Spirit)"), null);
  });
  await t.test("the return door hears the pet the filing line names, else the agent's id; a name holding `#` files nothing", () => {
    assert.equal(handbackWho("norton#1 (Lares Spirit)\nreport", "a1"), "a1");
    assert.equal(handbackWho("norton (Lares Spirit)\nreport", "a1"), "norton");
    assert.equal(handbackWho("Om-Wright (Lares Spirit)\nreport", "a1"), "om-wright");
    assert.equal(handbackWho("plain report", "Agent_9"), "agent-9");
    assert.equal(handbackWho("plain report", ""), "spirit");
  });
  await t.test("no hook reads the filing line by a pattern of its own", () => {
    for (const name of readdirSync(sourceDir).filter((n) => n.endsWith(".mjs") && n !== "lares-spirit-core.mjs")) {
      assert.doesNotMatch(readFileSync(join(sourceDir, name), "utf8"), /Lares Spirit\\\)/, name);
    }
  });
  await t.test("a working directory reads inside the house only under the checkout or a bound workspace", () => {
    const root = mkdtempSync(join(tmpdir(), "in-house-"));
    try {
      for (const d of ["repo/sub", "ws", "elsewhere"]) mkdirSync(join(root, d), { recursive: true });
      assert.equal(inHouse(join(root, "repo/sub"), join(root, "repo"), []), true);
      assert.equal(inHouse(join(root, "ws"), join(root, "repo"), [join(root, "ws")]), true);
      assert.equal(inHouse(join(root, "elsewhere"), join(root, "repo"), [join(root, "ws")]), false);
      assert.equal(inHouse(undefined, join(root, "repo"), []), false);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});

test("a read hands its child the argv whole: no budget word rides it and no environment name carries one", async () => {
  const { spawnRead } = await import(resolve(sourceDir, "lares-wake-core.mjs"));
  // The child prints the words after its own script: the argv a door would read.
  const echo = ["-e", `process.stdout.write(process.argv.slice(1).join(" ") || "none")`, "--"];
  assert.equal((await spawnRead(process.execPath, [...echo, "vessel", "read"]).done).stdout, "vessel read");
  const env = ["-e", `process.stdout.write(Object.keys(process.env).filter((k) => /ASK_BUDGET/.test(k)).join(",") || "none")`, "--"];
  assert.equal((await spawnRead(process.execPath, env).done).stdout, "none");
});

test("the hooks, spawned whole", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "spirit-hooks-"));
  const hooks = join(root, "packages/lares-cli/.claude-plugin/hooks");
  const tools = join(root, "tools");
  const counters = join(root, "house/run/familiar");
  mkdirSync(hooks, { recursive: true });
  mkdirSync(join(root, "packages/lares-cli/bin"), { recursive: true });
  mkdirSync(tools, { recursive: true });
  mkdirSync(counters, { recursive: true });
  for (const name of readdirSync(sourceDir)) if (name.endsWith(".mjs")) copyFileSync(join(sourceDir, name), join(hooks, name));
  // The one outbox's writer, as built: a hook rests an unlanded carry through it (lar:///iris.keeps.an-outbox).
  mkdirSync(join(root, "packages/lares-cli/dist/src"), { recursive: true });
  // It stands here with no house package beside it: a writer that needs one rests no carry.
  for (const name of ["outbox.js", "house-reading.js"]) copyFileSync(resolve(import.meta.dirname, "..", "dist", "src", name), join(root, "packages/lares-cli/dist/src", name));
  const log = join(root, "argv.log");
  const fed = join(root, "stdin.log");
  const shim = join(tools, "lares-container.sh");
  const UP = JSON.stringify({ data: { node: { up: true } } });
  const DOWN = JSON.stringify({ data: { node: { up: false } } });
  /** A shim that logs each argv, keeps a hum's stdin (the one road a breath's words ride), and answers by the argv's leading words (a key matches a prefix). */
  const plant = (answers) => writeFileSync(shim, [
    "#!/bin/sh",
    `printf '%s\\n' "$*" >> '${log}'`,
    `case " $* " in *" spirit hum "*) cat > '${fed}' ;; esac`,
    'case "$*" in',
    ...Object.entries(answers).map(([k, v]) => `"${k}"*) printf '%s\\n' '${v}' ;;`),
    "*) exit 2 ;;",
    "esac",
    "",
  ].join("\n"), { mode: 0o755 });
  const spawn = (name, args, input, named = true) => {
    // The test names its own house root: an inherited LAR_ROOT (vitest's scratch house) leads the resolver and would rest
    // the counters away from the ones this suite plants and reads.
    const env = { ...process.env, HOME: root, LAR_ROOT: join(root, "house"), LARES_HOUSE: join(root, "house") };
    if (!named) { delete env.LAR_ROOT; delete env.LARES_HOUSE; } // a live session's hook: the operator's env file alone names the house
    delete env.NODE_TEST_CONTEXT;
    delete env.LARES_WORKSPACES;
    delete env.LARES_FORGE_HOME; delete env.LARES_OUTBOX; // the outbox leads from these over the root the suite names
    // A familiar session carries no summons: the mark (here the running body's own) turns the om hook to the summoned wake.
    delete env.LARES_SUMMONED;
    const r = spawnSync(process.execPath, [join(hooks, name), ...args], { env, input, encoding: "utf8", timeout: 30000 });
    assert.equal(r.status, 0, r.error?.message ?? r.stderr);
    return r.stdout;
  };
  const calls = () => (existsSync(log) ? readFileSync(log, "utf8") : "");
  const reset = () => { rmSync(log, { force: true }); rmSync(fed, { force: true }); rmSync(join(root, "house/run/outbox"), { recursive: true, force: true }); };
  const counter = (id) => JSON.parse(readFileSync(join(counters, `stop-${id}.json`), "utf8"));
  const outboxDir = join(root, "house/run/outbox");
  const outbox = () => (existsSync(outboxDir) ? readdirSync(outboxDir).filter((n) => n.endsWith(".json")).map((n) => JSON.parse(readFileSync(join(outboxDir, n), "utf8"))) : []);
  const om = (text, more = {}) => JSON.stringify({ ok: true, data: { text, ...more } });
  const STARTER = JSON.stringify({ ok: true, data: { starter: true, offer: true, pet: "lares-awakens", text: "the starter shrine" } });
  /** A hook input inside the house (the checkout), the harness's own shape. */
  const at = (fields) => JSON.stringify({ cwd: root, ...fields });
  try {
    await t.test("each door read rides its argv whole: no budget word reaches the door", () => {
      reset();
      // A shim that logs each argv whole: the gate's observation and the om's read end on their own words.
      writeFileSync(shim, [
        "#!/bin/sh",
        `printf '%s\\n' "$*" >> '${log}'`,
        'case "$*" in',
        `"vessel stand"*) printf '%s\\n' '${UP}' ;;`,
        `"spirit om lares-alpha"*) printf '%s\\n' '${om("Lares spirit om · lares-alpha: the card", { pet: "lares-alpha" })}' ;;`,
        "*) exit 2 ;;",
        "esac",
        "",
      ].join("\n"), { mode: 0o755 });
      spawn("lares-om-hook.mjs", ["lares-alpha"], at({ hook_event_name: "SessionStart", source: "startup", session_id: "s-budget", session_title: "lares-alpha" }));
      assert.match(calls(), /^vessel stand observe=true json=true$/m);
      assert.match(calls(), /^spirit om lares-alpha .*json=true$/m);
      for (const line of calls().split("\n").filter(Boolean)) assert.doesNotMatch(line, /ask-budget-ms/);
    });

    await t.test("om: with the vessel up, the seated familiar wakes in one read beside the title; the counter keeps the pet, cadence and title (no epoch: the presence record burned)", () => {
      reset();
      plant({ "vessel stand": UP, "spirit om lares-alpha": om("Lares spirit om · lares-alpha: the card", { pet: "lares-alpha", epoch: 4, every: 10, slotBase: "heads:0123456789abcdef" }) });
      const out = JSON.parse(spawn("lares-om-hook.mjs", ["lares-alpha"], at({ hook_event_name: "SessionStart", source: "startup", session_id: "s-om", session_title: "lares-alpha" })));
      assert.equal(out.hookSpecificOutput.hookEventName, "SessionStart");
      assert.equal(out.hookSpecificOutput.additionalContext, "Lares spirit om · lares-alpha: the card");
      assert.ok(calls().split("\n").includes("spirit om lares-alpha source=startup instance=s-om title=lares-alpha json=true"));
      assert.equal(calls().split("\n").filter((l) => l.startsWith("spirit om")).length, 1);
      assert.deepEqual([counter("s-om").pet, counter("s-om").every, counter("s-om").title], ["lares-alpha", 10, "lares-alpha"]);
      assert.equal("epoch" in counter("s-om"), false);
      assert.deepEqual(counter("s-om").slotBase, "heads:0123456789abcdef");
    });
    await t.test("om: a fresh titled session hands the seated pet and the title to the door; its starter offer records the offer, no pet, and no later hook falls back to the seated", () => {
      reset();
      plant({ "vessel stand": UP, "spirit om lares-alpha": STARTER });
      const out = JSON.parse(spawn("lares-om-hook.mjs", ["lares-alpha"], at({ source: "startup", session_id: "s-aw", session_title: "Lares-Awakens" })));
      assert.equal(out.hookSpecificOutput.additionalContext, "the starter shrine");
      assert.ok(calls().split("\n").includes("spirit om lares-alpha source=startup instance=s-aw title=Lares-Awakens json=true"));
      assert.equal(counter("s-aw").pet, null);
      assert.equal(counter("s-aw").title, "Lares-Awakens");
      assert.equal(counter("s-aw").offer, "lares-awakens");
      // The offer's session never falls back to the seated familiar: the true-up, precompact and postcompact skip it.
      writeFileSync(join(counters, "stop-s-aw.json"), JSON.stringify({ ...counter("s-aw"), turns: 24 }));
      reset();
      plant({ "vessel stand": UP, "spirit om": om("the card"), "get filter=": JSON.stringify({ ok: true, data: { entries: [], total: 0, next: null } }), "spirit hum": "{}" });
      assert.equal(spawn("lares-true-up-hook.mjs", ["lares-alpha"], at({ session_id: "s-aw" })), "");
      spawn("lares-compact-hook.mjs", ["lares-alpha"], at({ session_id: "s-aw" }));
      spawn("lares-postcompact-hook.mjs", ["--landing", "lares-alpha"], at({ session_id: "s-aw", compact_summary: "s" }));
      assert.ok(!calls().includes("lares-alpha"), calls());
    });
    await t.test("om: a pet whose shrine holds no intent refuses; the hook records no pet and hands the refusal with the om that seeds it", () => {
      reset();
      const why = "spirit-intent-unseeded: no shrine stands for fresh-pet, so it holds no #/intent; nothing woke and nothing founded. Seed the intent on the founding om: `lares spirit om fresh-pet intent=<what this spirit wants>`";
      // (The shim prints its answer inside single quotes, so this stand-in for the door's words carries none.)
      plant({ "vessel stand": UP, "spirit om fresh-pet": JSON.stringify({ ok: false, error: { code: "spirit-intent-unseeded", message: why } }) });
      const out = JSON.parse(spawn("lares-om-hook.mjs", ["fresh-pet"], at({ source: "startup", session_id: "s-fnd", session_title: "fresh-pet" })));
      assert.ok(out.hookSpecificOutput.additionalContext.includes("lares spirit om fresh-pet intent=<what this spirit wants>"), out.hookSpecificOutput.additionalContext);
      assert.equal(existsSync(join(counters, "stop-s-fnd.json")) ? counter("s-fnd").pet ?? null : null, null);
    });
    await t.test("om: the door's turn (the title's own record) names the pet the counter keeps", () => {
      reset();
      plant({ "vessel stand": UP, "spirit om lares-alpha": om("the awakens card", { pet: "lares-awakens" }) });
      spawn("lares-om-hook.mjs", ["lares-alpha"], at({ source: "startup", session_id: "s-aw2", session_title: "Lares-Awakens" }));
      assert.equal(counter("s-aw2").pet, "lares-awakens");
    });
    await t.test("om: a fresh untitled session wakes the seated default", () => {
      reset();
      plant({ "vessel stand": UP, "spirit om lares-alpha": om("the alpha card", { pet: "lares-alpha" }) });
      const out = JSON.parse(spawn("lares-om-hook.mjs", ["lares-alpha"], at({ source: "startup", session_id: "s-untitled" })));
      assert.equal(out.hookSpecificOutput.additionalContext, "the alpha card");
      assert.ok(calls().includes("spirit om lares-alpha source=startup instance=s-untitled json=true"));
    });
    await t.test("om: a held session names itself held to the door, so a retitle reads as its rename", () => {
      reset();
      writeFileSync(join(counters, "stop-s-held.json"), JSON.stringify({ turns: 3, pet: "lares-alpha", title: "lares-alpha" }));
      plant({ "vessel stand": UP, "spirit om lares-alpha": om("the alpha card", { pet: "lares-alpha" }) });
      // The frame crosses the fold: the last yield a stop heard leads the card, and a bare stop since leaves it standing.
      const last = "<<~ set lares=`yield` drift-ward=`the clue` ooda-ha=`closed 1↺` from=`lar:///a.b.c` to=`?`>>";
      for (const said of [`the work\n\n${last}`, "Noted."]) spawn("lares-true-up-hook.mjs", ["lares-alpha"], at({ session_id: "s-held", last_assistant_message: said }));
      const woke = JSON.parse(spawn("lares-om-hook.mjs", ["lares-alpha"], at({ source: "compact", session_id: "s-held", session_title: "Lares-Awakens" }))).hookSpecificOutput.additionalContext;
      assert.ok(woke.startsWith(last) && woke.includes("the alpha card"));
      assert.ok(calls().includes("spirit om lares-alpha source=compact instance=s-held held=true title=Lares-Awakens json=true"));
    });
    await t.test("PARITY: a familiar whose title names its bearing wakes on that stream and rests it at its end, by the road a summoned body rides; one already hummed hums nothing twice", async () => {
      reset();
      plant({ "vessel stand": UP, "spirit om ferry": om("the card", { pet: "ferry" }) });
      const title = "ferry:familiar/ferry.crosses.cold", stream = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.cold";
      spawn("lares-om-hook.mjs", ["lares-alpha"], at({ source: "startup", session_id: "s-par", session_title: title }));
      assert.match(calls(), /^spirit om ferry bearing=ferry\.crosses\.cold source=startup instance=s-par /m);
      assert.equal(counter("s-par").pet, "ferry");
      writeFileSync(join(root, "packages/lares-cli/bin/lares.mjs"), "");
      const hand = join(root, "hand.mjs"), ended = join(root, "ended.log");
      const end = async (returned) => {
        rmSync(ended, { force: true });
        writeFileSync(hand, `import { appendFileSync } from "node:fs"; const a = process.argv.slice(2);\n`
          + `if (a[0] === "get") console.log(JSON.stringify({ ok: true, data: { fields: ${JSON.stringify({ breath: returned ? "hum" : "om", ...(returned ? { returned: "2026-12-17T00:00:00Z" } : {}) })} } }));\n`
          + `appendFileSync(${JSON.stringify(ended)}, a.join(" ") + "\\n");\n`);
        writeFileSync(join(counters, "stop-s-par.json"), JSON.stringify({ turns: 1, pet: "ferry", title }));
        process.env.LARES_BIN = hand;
        try { spawn("lares-hum-hook.mjs", ["lares-alpha"], at({ hook_event_name: "SessionEnd", session_id: "s-par", reason: "other" })); } finally { delete process.env.LARES_BIN; }
        for (let i = 0; i < 100 && !(existsSync(ended) && (returned || readFileSync(ended, "utf8").includes("spirit hum"))); i++) await new Promise((r) => setTimeout(r, 50));
        if (returned) await new Promise((r) => setTimeout(r, 600));
        return readFileSync(ended, "utf8");
      };
      const open = await end(false);
      assert.ok(open.includes(`get title=${stream} json=true`), open);
      assert.match(open, /^spirit hum ferry bearing=ferry\.crosses\.cold$/m);
      assert.doesNotMatch(await end(true), /spirit hum/);
    });
    await t.test("om: any source but a startup keeps the pet the session already wears", () => {
      reset();
      writeFileSync(join(counters, "stop-s-keep.json"), JSON.stringify({ turns: 3, pet: "lares-awakens" }));
      plant({ "vessel stand": UP, "spirit om lares-awakens": om("the awakens card", { pet: "lares-awakens" }) });
      spawn("lares-om-hook.mjs", ["lares-alpha"], at({ source: "compact", session_id: "s-keep" }));
      assert.ok(calls().includes("spirit om lares-awakens source=compact instance=s-keep held=true json=true"));
      assert.ok(!calls().includes("spirit om lares-alpha"));
    });
    await t.test("om: with no familiar seated or held, the title's slug proposes itself", () => {
      reset();
      plant({ "vessel stand": UP, "spirit om lares-awakens": STARTER });
      const out = JSON.parse(spawn("lares-om-hook.mjs", [], at({ source: "startup", session_id: "s-new", session_title: "Lares-Awakens" })));
      assert.equal(out.hookSpecificOutput.additionalContext, "the starter shrine");
    });
    await t.test("om: a refusal records no pet in the counter", () => {
      reset();
      plant({ "vessel stand": UP, "spirit om lares-alpha": JSON.stringify({ ok: false, error: { code: "spirit-ambiguous", message: "spirit-ambiguous: both" } }) });
      const out = JSON.parse(spawn("lares-om-hook.mjs", ["lares-alpha"], at({ source: "startup", session_id: "s-ref" })));
      assert.match(out.hookSpecificOutput.additionalContext, /spirit-ambiguous: both/);
      assert.equal(existsSync(join(counters, "stop-s-ref.json")), false);
    });
    await t.test("om: a resume and a fork name their source to the door", () => {
      for (const source of ["resume", "fork"]) {
        reset();
        plant({ "vessel stand": UP, "spirit om": om(`a ${source}`) });
        const out = JSON.parse(spawn("lares-om-hook.mjs", ["lares-alpha"], at({ source, session_id: `s-${source}` })));
        assert.equal(out.hookSpecificOutput.additionalContext, `a ${source}`);
        assert.ok(calls().includes(`spirit om lares-alpha source=${source} instance=s-${source} json=true`));
      }
    });
    await t.test("compact: an epoch a stale door still answers lands nowhere; the true-up never carries one to the door", () => {
      reset();
      writeFileSync(join(counters, "stop-s-ep.json"), JSON.stringify({ turns: 24, pet: "lares-alpha" }));
      plant({ "vessel stand": UP, "spirit om lares-alpha source=precompact": om("the card", { epoch: 7 }), "get filter=": JSON.stringify({ ok: true, data: { entries: [], total: 0, next: null } }) });
      spawn("lares-compact-hook.mjs", [], at({ session_id: "s-ep" }));
      assert.equal("epoch" in counter("s-ep"), false);
      const out = JSON.parse(spawn("lares-true-up-hook.mjs", [], at({ session_id: "s-ep" })));
      assert.doesNotMatch(out.hookSpecificOutput.additionalContext, /epoch=/);
    });
    await t.test("om: with the vessel down, the wake reads nothing and names the stand", () => {
      reset();
      plant({ "vessel stand": DOWN });
      const out = JSON.parse(spawn("lares-om-hook.mjs", ["lares-alpha"], at({ source: "startup" })));
      assert.match(out.hookSpecificOutput.additionalContext, /the vessel answers no up, so the wake read nothing/);
      assert.ok(!calls().includes("spirit om"));
    });
    await t.test("om: outside the house, or with no pet at all, the hook prints nothing and reads nothing", () => {
      const elsewhere = mkdtempSync(join(tmpdir(), "elsewhere-"));
      try {
        reset();
        plant({ "vessel stand": UP, "spirit om": om("x") });
        assert.equal(spawn("lares-om-hook.mjs", ["lares-alpha"], JSON.stringify({ cwd: elsewhere, source: "startup" })), "");
        assert.equal(spawn("lares-om-hook.mjs", [], at({ source: "startup" })), "");
        assert.equal(calls(), "");
      } finally { rmSync(elsewhere, { recursive: true, force: true }); }
    });
    await t.test("compact: the card reads first, the fixed-slot ask follows naming the inherited hash (no carry-shape: era A sunset), a manual /compact's instructions echo, the crossing marks", () => {
      reset();
      writeFileSync(join(counters, "stop-s-c.json"), JSON.stringify({ turns: 0, pet: "lares-awakens" }));
      plant({ "vessel stand": UP, "spirit om lares-awakens source=precompact": om("the card read out", { carryShape: "keep what only this instance knew", inherits: "0123456789ab" }), "get filter=": JSON.stringify({ ok: true, data: { entries: [], total: 0, next: null } }) });
      const text = spawn("lares-compact-hook.mjs", ["lares-alpha"], at({ hook_event_name: "PreCompact", trigger: "manual", session_id: "s-c", custom_instructions: "focus on the tests" }));
      assert.ok(text.startsWith("The card, read to the outgoing instance before it folds (the record outranks this summary):\nthe card read out"));
      assert.ok(text.includes(`End the summary with a section headed "${COMPACTION_DISPLAY} (lares-awakens)", in these fixed slots`));
      assert.ok(text.includes("inherits: 0123456789ab"));
      assert.ok(!text.includes("keep what only this instance knew"));
      assert.ok(text.includes("The operator's own instructions for this compaction: focus on the tests"));
      assert.ok(text.indexOf("focus on the tests") < text.indexOf("Lares compaction carry"));
      assert.ok(calls().includes("spirit om lares-awakens source=precompact instance=s-c json=true"));
      assert.throws(() => JSON.parse(text));
    });
    await t.test("postcompact: the summary rides whole on stdin bearing the instance alone; a landed carry leaves the counter unmarked", () => {
      reset();
      writeFileSync(join(counters, "stop-s-1.json"), JSON.stringify({ turns: 0, pet: "lares-alpha", epoch: 4 }));
      plant({ "vessel stand": UP, "spirit hum": JSON.stringify({ ok: true, data: { title: "t", landed: "put" } }) });
      const summary = `the summary\n${"x".repeat(70_000)}\nclosing (lares-alpha)`;
      spawn("lares-postcompact-hook.mjs", ["--landing"], at({ hook_event_name: "PostCompact", session_id: "s-1", compact_summary: summary }));
      assert.ok(calls().split("\n").includes("spirit hum lares-alpha end=compaction instance=s-1 json=true"));
      assert.equal(readFileSync(fed, "utf8"), summary);
      assert.equal(outbox().length, 0, "a landed carry rests nowhere");
      // A title spelling its stream whole hands the carry its bearing, as a summoned body's does.
      writeFileSync(join(counters, "stop-s-2.json"), JSON.stringify({ turns: 0, pet: "ferry", title: "ferry:familiar/ferry.crosses.cold" }));
      spawn("lares-postcompact-hook.mjs", ["--landing"], at({ hook_event_name: "PostCompact", session_id: "s-2", compact_summary: "s" }));
      assert.ok(calls().split("\n").includes("spirit hum ferry end=compaction bearing=ferry.crosses.cold instance=s-2 json=true"));
    });
    await t.test("RED (the-hook.owes-in-the.house): with the vessel down nothing lands and nothing runs offline; the carry rests whole in the one outbox, and the next wake names it", () => {
      reset();
      plant({ "vessel stand": DOWN });
      spawn("lares-postcompact-hook.mjs", ["--landing", "lares-alpha"], at({ session_id: "s-6", compact_summary: "the whole summary" }));
      assert.ok(!calls().includes("spirit hum"));
      const [entry] = outbox();
      assert.deepEqual(entry.intent, { kind: "line", argv: ["spirit", "hum", "lares-alpha", "end=compaction", "instance=s-6"], stdin: "the whole summary" });
      assert.match(entry.why, /the vessel answered no up/);
      const told = JSON.parse(spawn("lares-om-hook.mjs", ["lares-alpha"], at({ source: "startup", session_id: "s-next", session_title: "lares-alpha" }))).hookSpecificOutput.additionalContext;
      assert.match(told, /^Lares outbox · 1 entry rests at .*run\/outbox; the rest pour at the next lares call\./);
      assert.match(told, /the vessel answers no up/, "the down line still rides beside it");
    });
    await t.test("a carry rested by a hook whose process names no house still keeps the pet name of the face it was written under", () => {
      reset();
      plant({ "vessel stand": DOWN });
      const config = join(root, "house/config");
      mkdirSync(join(config, "face-labels"), { recursive: true }); mkdirSync(join(root, ".lares"), { recursive: true });
      writeFileSync(join(root, ".lares/lares-surface.env"), `LARES_HOUSE=${join(root, "house")}\n`);
      writeFileSync(join(config, "last-worn-face"), "1\n");
      writeFileSync(join(config, "face-labels/heron.json"), JSON.stringify({ petname: "heron", handleIndex: 1 }));
      spawn("lares-postcompact-hook.mjs", ["--landing", "lares-alpha"], at({ session_id: "s-hat", compact_summary: "words under a hat" }), false);
      assert.equal(outbox().at(0)?.intent.who, "heron");
      rmSync(config, { recursive: true, force: true }); rmSync(join(root, ".lares"), { recursive: true, force: true });
    });
    await t.test("RED (the-hook.owes-in-the.house): a carry the door refuses rests in the outbox with the refusal's words", () => {
      reset();
      plant({ "vessel stand": UP, "spirit hum": JSON.stringify({ ok: false, error: { message: "spirit-slot-over-budget: trim it" } }) });
      spawn("lares-postcompact-hook.mjs", ["--landing", "lares-alpha"], at({ session_id: "s-8", compact_summary: "words" }));
      assert.ok(outbox().some((e) => e.why === "spirit-slot-over-budget: trim it" && e.intent.stdin === "words"));
    });
    await t.test("postcompact: the hook leaves while the door still works, and the landing ends by the door's word alone", async () => {
      reset();
      const open = join(root, "door-opens"), landed = join(root, "door-landed");
      for (const f of [open, landed]) rmSync(f, { force: true });
      writeFileSync(shim, `#!/bin/sh\ncase "$*" in *"vessel stand"*) printf '%s' '${UP}';; *) while [ ! -e "${open}" ]; do sleep 0.05; done; cat > "${landed}"; printf '{"ok":true}';; esac\n`, { mode: 0o755 });
      spawn("lares-postcompact-hook.mjs", ["lares-alpha"], at({ session_id: "s-late", compact_summary: "late words" }));
      assert.equal(existsSync(landed), false, "the hook left first");
      writeFileSync(open, "");
      while (!existsSync(landed) || readFileSync(landed, "utf8") === "") await new Promise((look) => setTimeout(look, 20));
      assert.equal(readFileSync(landed, "utf8"), "late words");
    });
    await t.test("postcompact: an empty summary lands nothing", () => {
      reset();
      spawn("lares-postcompact-hook.mjs", ["--landing", "lares-alpha"], at({ session_id: "s-2", compact_summary: "" }));
      assert.equal(calls(), "");
    });
    await t.test("true-up: steps aside while a stop already continues, and while background work runs", () => {
      reset();
      writeFileSync(join(counters, "stop-s-3.json"), JSON.stringify({ turns: 24 }));
      assert.equal(spawn("lares-true-up-hook.mjs", ["lares-alpha"], at({ session_id: "s-3", stop_hook_active: true })), "");
      assert.equal(spawn("lares-true-up-hook.mjs", ["lares-alpha"], at({ session_id: "s-3", background_tasks: [{ id: "t" }] })), "");
      assert.equal(calls(), "");
    });
    await t.test("true-up: with the vessel down the stop passes silently", () => {
      reset();
      plant({ "vessel stand": DOWN });
      writeFileSync(join(counters, "stop-s-4.json"), JSON.stringify({ turns: 24 }));
      assert.equal(spawn("lares-true-up-hook.mjs", ["lares-alpha"], at({ session_id: "s-4" })), "");
    });
    await t.test("true-up: the cadence the counter carries from the record decides when it fires", () => {
      reset();
      plant({ "vessel stand": UP });
      writeFileSync(join(counters, "stop-s-7.json"), JSON.stringify({ turns: 2, pet: "lares-awakens", every: 3 }));
      const out = JSON.parse(spawn("lares-true-up-hook.mjs", [], at({ session_id: "s-7" })));
      assert.match(out.hookSpecificOutput.additionalContext, /lares spirit ah lares-awakens/);
    });
    await t.test("RED (the-hook.owes-in-the.house): a busy stop still counts, nudging nothing; a session that always runs background work still reaches its cadence", () => {
      reset();
      plant({ "vessel stand": UP });
      writeFileSync(join(counters, "stop-s-busy.json"), JSON.stringify({ turns: 2, pet: "lares-alpha", every: 3 }));
      assert.equal(spawn("lares-true-up-hook.mjs", ["lares-alpha"], at({ session_id: "s-busy", background_tasks: [{ id: "t" }] })), "");
      assert.equal(counter("s-busy").turns, 3);
      spawn("lares-true-up-hook.mjs", ["lares-alpha"], at({ session_id: "s-first", background_tasks: [{ id: "t" }] }));
      assert.equal(counter("s-first").turns, 1, "a busy session's first stop lays its counter");
    });
    await t.test("RED (the-hook.owes-in-the.house): a session's end takes its own counter, keyed on its id; another session's stands", () => {
      reset();
      writeFileSync(join(counters, "stop-s-end.json"), JSON.stringify({ turns: 4, pet: "lares-alpha" }));
      writeFileSync(join(counters, "stop-s-other.json"), JSON.stringify({ turns: 4, pet: "lares-alpha" }));
      spawn("lares-hum-hook.mjs", ["lares-alpha"], at({ hook_event_name: "SessionEnd", session_id: "s-end" }));
      assert.equal(existsSync(join(counters, "stop-s-end.json")), false);
      assert.equal(counter("s-other").turns, 4);
    });
    await t.test("handback: inside the house, the report rides whole on stdin through the hum door under its first line's pet, keyed by session and agent", () => {
      reset();
      plant({ "vessel stand": UP, "spirit hum": JSON.stringify({ ok: true, data: {} }) });
      const message = "Om-Wright (Lares Spirit)\nreport";
      spawn("lares-handback-hook.mjs", ["--landing", "lares-alpha"], at({ tool_name: "SubagentHandback", session_id: "s-h", agent_id: "a-1", tool_input: { message } }));
      assert.ok(calls().split("\n").includes("spirit hum om-wright key=s-h:a-1 json=true"));
      assert.equal(readFileSync(fed, "utf8"), message);
    });
    await t.test("handback: a filing line whose name holds `#` files nothing, so the door hears the agent's id; no filing line falls back the same way", () => {
      reset();
      plant({ "vessel stand": UP, "spirit hum": JSON.stringify({ ok: true, data: {} }) });
      spawn("lares-handback-hook.mjs", ["--landing", "lares-alpha"], at({ tool_name: "SubagentHandback", session_id: "s-h", agent_id: "a-2", tool_input: { message: "norton#1 (Lares Spirit)\nreport" } }));
      assert.ok(calls().split("\n").includes("spirit hum a-2 key=s-h:a-2 json=true"));
      assert.ok(!calls().includes("norton#1"));
      reset();
      plant({ "vessel stand": UP, "spirit hum": JSON.stringify({ ok: true, data: {} }) });
      spawn("lares-handback-hook.mjs", ["--landing", "lares-alpha"], at({ tool_name: "SubagentHandback", session_id: "s-h", agent_id: "Agent_9", tool_input: { message: "a report with no filing line" } }));
      assert.ok(calls().split("\n").includes("spirit hum agent-9 key=s-h:Agent_9 json=true"));
    });
    await t.test("handback: outside the house, with no familiar at all, or for another tool, nothing lands", () => {
      const elsewhere = mkdtempSync(join(tmpdir(), "elsewhere-"));
      try {
        for (const [args, input] of [
          [["lares-alpha"], { tool_name: "SubagentHandback", cwd: elsewhere, tool_input: { message: "m" } }],
          [[], { tool_name: "SubagentHandback", cwd: root, session_id: "s-none", tool_input: { message: "m" } }],
          [["lares-alpha"], { tool_name: "Bash", cwd: root, tool_input: { message: "m" } }],
        ]) {
          reset();
          plant({ "vessel stand": UP, "spirit hum": "{}" });
          spawn("lares-handback-hook.mjs", ["--landing", ...args], JSON.stringify(input));
          assert.ok(!calls().includes("spirit hum"), JSON.stringify(input));
        }
      } finally { rmSync(elsewhere, { recursive: true, force: true }); }
    });
    await t.test("rename: a retitle surfaces once as a rename that never retargets; the same title again stays quiet; no vessel read", () => {
      reset();
      writeFileSync(join(counters, "stop-s-r.json"), JSON.stringify({ turns: 0, pet: "lares-alpha", title: "lares-alpha" }));
      const out = JSON.parse(spawn("lares-rename-hook.mjs", [], at({ hook_event_name: "UserPromptSubmit", session_id: "s-r", session_title: "Kahu Night" })));
      assert.equal(out.hookSpecificOutput.hookEventName, "UserPromptSubmit");
      assert.match(out.hookSpecificOutput.additionalContext, /never retargets/);
      assert.equal(counter("s-r").title, "Kahu Night");
      assert.equal(spawn("lares-rename-hook.mjs", [], at({ session_id: "s-r", session_title: "Kahu Night" })), "");
      assert.equal(calls(), "");
    });
    await t.test("rename: a fresh session (no held pet) reads its title as its own familiar, never as the seated default's rename", () => {
      reset();
      const out = JSON.parse(spawn("lares-rename-hook.mjs", ["lares-alpha"], at({ hook_event_name: "UserPromptSubmit", session_id: "s-fresh", session_title: "Lares-Awakens" })));
      assert.match(out.hookSpecificOutput.additionalContext, /names lares-awakens/);
      assert.doesNotMatch(out.hookSpecificOutput.additionalContext, /never retargets/);
      assert.equal(counter("s-fresh").title, "Lares-Awakens");
      assert.equal(calls(), "");
    });
    /**
     * The summoned wake, EVERY HAND (one `lares-om-hook.mjs` for Claude, Codex and Copilot; the Codex-only twin burned): Codex's
     * own SessionStart input (no title), the summons' mark riding the env alone, and the body's CLI hand (`lares` on PATH)
     * answering in the shim's stead: the stub `lares` runs the same planted script, so the log reads its argv.
     */
    const stubBin = join(root, "stub-bin");
    mkdirSync(stubBin, { recursive: true });
    writeFileSync(join(stubBin, "lares"), `#!/bin/sh\nexec '${shim}' "$@"\n`, { mode: 0o755 });
    const codexOm = (summoned, input) => {
      const env = { ...process.env, HOME: root, PATH: `${stubBin}:${process.env.PATH}` };
      delete env.NODE_TEST_CONTEXT;
      delete env.LARES_WORKSPACES;
      delete env.LARES_FORGE_HOME; delete env.LARES_OUTBOX; // the outbox leads from these over the root the suite names
      delete env.LARES_SUMMONED;
      delete env.LARES_HOUSE;
      delete env.LAR_ROOT;
      if (summoned !== null) env.LARES_SUMMONED = summoned;
      const r = spawnSync(process.execPath, [join(hooks, "lares-om-hook.mjs")], { env, input, encoding: "utf8", timeout: 30000 });
      assert.equal(r.status, 0, r.error?.message ?? r.stderr);
      return r.stdout;
    };
    const STREAM = "lar://forge/ha.ka.ba/shrine/spirit/iris-sprite-awakens/codex.om-hook.seats";
    const CODEX_IN = JSON.stringify({ session_id: "01a2801e-61ae", transcript_path: null, cwd: join(tmpdir(), "elsewhere"), hook_event_name: "SessionStart", model: "m", permission_mode: "default", source: "startup" });
    await t.test("codex om: a summoned body wakes the stream its mark names through its own `lares`, with no LARES_HOUSE and wherever its cwd stands; the fold rides back as SessionStart context", () => {
      reset();
      plant({ "spirit om iris-sprite-awakens": om("Lares spirit om · iris-sprite-awakens: the card", { pet: "iris-sprite-awakens" }) });
      const out = JSON.parse(codexOm(`iris-sprite-awakens@${STREAM}`, CODEX_IN));
      assert.deepEqual(out, { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "Lares spirit om · iris-sprite-awakens: the card" } });
      assert.deepEqual(calls().split("\n").filter(Boolean), [`spirit om iris-sprite-awakens stream=${STREAM} source=startup instance=01a2801e-61ae json=true`]);
    });
    await t.test("codex om: ONE CARD: the hook hands om's render byte for byte (the card carries the stream's orders and words) and reads nothing beside it", () => {
      reset();
      const TITLE = "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/codex.om-hook.seats";
      const card = `Your stream: ${STREAM}\nyour orders: lares get title=${STREAM} face=1\nyour stream words, read whole:\ncarry the realm read\nhum: lares spirit hum iris-sprite-awakens bearing=codex.om-hook.seats file=- face=1`;
      plant({ "spirit om iris-sprite-awakens": om(card, { pet: "iris-sprite-awakens" }), [`get title=${TITLE} recipe=forge face=1 json=true`]: JSON.stringify({ ok: true, data: { title: TITLE } }) });
      assert.equal(JSON.parse(codexOm(`iris-sprite-awakens@${STREAM}`, CODEX_IN)).hookSpecificOutput.additionalContext, card);
      assert.deepEqual(calls().split("\n").filter(Boolean), [`spirit om iris-sprite-awakens stream=${STREAM} source=startup instance=01a2801e-61ae json=true`]);
    });
    await t.test("codex om: a bare pet mark wakes the pet alone; a refusal comes back naming the read by hand, the stream included", () => {
      reset();
      plant({ "spirit om ferry": om("the ferry card") });
      assert.equal(JSON.parse(codexOm("ferry", CODEX_IN)).hookSpecificOutput.additionalContext, "the ferry card");
      assert.deepEqual(calls().split("\n").filter(Boolean), ["spirit om ferry source=startup instance=01a2801e-61ae json=true"]);
      reset();
      plant({ "spirit om iris-sprite-awakens": JSON.stringify({ ok: false, error: { message: "vessel-down: the vessel answers no up" } }) });
      const told = JSON.parse(codexOm(`iris-sprite-awakens@${STREAM}`, CODEX_IN)).hookSpecificOutput.additionalContext;
      assert.match(told, /vessel-down: the vessel answers no up; read it by hand: lares spirit om iris-sprite-awakens stream=lar:\/\/forge\//);
    });
    await t.test("codex om: no summons, or a mark that reads malformed, prints nothing and reads nothing (a host session stays quiet)", () => {
      reset();
      plant({ "spirit om": om("x") });
      for (const mark of [null, "", "Bad Pet", `ferry@${STREAM}`, "ferry@lar://forge/ha.ka.ba/shrine/spirit/ferry/x y", "ferry@lar://forge/ha.ka.ba/shrine/spirit/ferry/a@b"]) {
        assert.equal(codexOm(mark, CODEX_IN), "", String(mark));
      }
      assert.equal(calls(), "");
    });
    await t.test("every hand: a Claude-shaped and a Copilot-shaped SessionStart wake the same summoned stream through the same script, each answered in its own host's shape", () => {
      const CLAUDE_IN = JSON.stringify({ session_id: "c-1", transcript_path: "/t", cwd: join(tmpdir(), "elsewhere"), hook_event_name: "SessionStart", permission_mode: "default", source: "startup" });
      const COPILOT_IN = JSON.stringify({ timestamp: 1, cwd: join(tmpdir(), "elsewhere"), source: "new", initialPrompt: "go" });
      reset();
      plant({ "spirit om iris-sprite-awakens": om("the card", { pet: "iris-sprite-awakens" }) });
      assert.deepEqual(JSON.parse(codexOm(`iris-sprite-awakens@${STREAM}`, CLAUDE_IN)), { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "the card" } });
      assert.deepEqual(calls().split("\n").filter(Boolean), [`spirit om iris-sprite-awakens stream=${STREAM} source=startup instance=c-1 json=true`]);
      reset();
      plant({ "spirit om iris-sprite-awakens": om("the card", { pet: "iris-sprite-awakens" }) });
      assert.deepEqual(JSON.parse(codexOm(`iris-sprite-awakens@${STREAM}`, COPILOT_IN)), { additionalContext: "the card" });
      assert.deepEqual(calls().split("\n").filter(Boolean), [`spirit om iris-sprite-awakens stream=${STREAM} source=startup json=true`]);
    });
    await t.test("RED (ah.lands.everywhere): a forge Claude body wakes through the checkout's `--summoned` seat, and the home seat beside it stays silent, so the body reads one card", () => {
      const CLAUDE_IN = JSON.stringify({ session_id: "c-2", transcript_path: "/t", cwd: join(tmpdir(), "elsewhere"), hook_event_name: "SessionStart", permission_mode: "bypassPermissions", source: "startup" });
      const project = join(root, "checkout");
      mkdirSync(join(project, ".claude"), { recursive: true });
      writeFileSync(join(project, ".claude", "settings.json"), JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: "command", command: 'node "$CLAUDE_PROJECT_DIR/packages/lares-cli/.claude-plugin/hooks/lares-om-hook.mjs" --summoned', timeout: 14 }] }] } }));
      const seat = (args) => {
        const env = { ...process.env, HOME: root, PATH: `${stubBin}:${process.env.PATH}`, CLAUDE_PROJECT_DIR: project, LARES_SUMMONED: `iris-sprite-awakens@${STREAM}` };
        delete env.NODE_TEST_CONTEXT;
        delete env.LARES_WORKSPACES;
        delete env.LARES_FORGE_HOME; delete env.LARES_OUTBOX; // the outbox leads from these over the root the suite names
        delete env.LARES_HOUSE;
        delete env.LAR_ROOT;
        const r = spawnSync(process.execPath, [join(hooks, "lares-om-hook.mjs"), ...args], { env, input: CLAUDE_IN, encoding: "utf8", timeout: 30000 });
        assert.equal(r.status, 0, r.error?.message ?? r.stderr);
        return r.stdout;
      };
      reset();
      plant({ "spirit om iris-sprite-awakens": om("the card", { pet: "iris-sprite-awakens" }) });
      assert.deepEqual(JSON.parse(seat(["--summoned"])), { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "the card" } });
      assert.deepEqual(calls().split("\n").filter(Boolean), [`spirit om iris-sprite-awakens stream=${STREAM} source=startup instance=c-2 json=true`]);
      reset();
      plant({ "spirit om iris-sprite-awakens": om("the card", { pet: "iris-sprite-awakens" }) });
      assert.equal(seat(["lares-alpha"]), "", "the home seat yields to the checkout's");
      assert.equal(calls(), "");
    });
    await t.test("every hook exits 0 where the shim answers nothing at all", () => {
      reset();
      writeFileSync(shim, "#!/bin/sh\nexit 127\n", { mode: 0o755 });
      for (const [name, args, input] of [
        ["lares-om-hook.mjs", ["p"], at({})], ["lares-compact-hook.mjs", ["p"], at({})],
        ["lares-postcompact-hook.mjs", ["p"], at({ session_id: "s-5", compact_summary: "s" })],
        ["lares-true-up-hook.mjs", ["p"], at({ session_id: "s-5" })],
        ["lares-handback-hook.mjs", ["p"], at({ tool_name: "SubagentHandback", tool_input: { message: "m" } })],
        ["lares-rename-hook.mjs", ["p"], at({ session_id: "s-5", session_title: "t" })],
      ]) spawn(name, args, input);
      assert.match(JSON.parse(codexOm("p", at({}))).hookSpecificOutput.additionalContext, /exited 127 with no answer; read it by hand: lares spirit om p/, "the Codex wake names the read by hand where its CLI answers nothing at all");
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("RED: a counter's hold ends by its holder alone: a waiter outlasts any count of looks, and a hold whose process left comes off", async () => {
  const { spawn } = await import("node:child_process"); const { once } = await import("node:events"); const fs = await import("node:fs"); const os = await import("node:os"); const { join: at } = await import("node:path");
  const dir = fs.mkdtempSync(at(os.tmpdir(), "counter-hold-")); const path = at(dir, "stop-s.json"); const hold = `${path}.hold`;
  try {
    const gone = spawn(process.execPath, ["-e", ""]); await once(gone, "exit");
    fs.writeFileSync(hold, String(gone.pid));
    assert.equal(updateState(path, (cur) => ({ ...cur, turns: cur.turns + 1 })).turns, 1);
    assert.deepEqual(fs.readdirSync(dir), ["stop-s.json"], "neither the hold nor the breaker's own stays");
    // A live holder, its hold dated long ago: no age takes it, and the write waits until it lets go.
    fs.writeFileSync(hold, String(process.pid)); fs.utimesSync(hold, 1, 1);
    const core = new URL("../.claude-plugin/hooks/lares-spirit-core.mjs", import.meta.url).href;
    const waiter = spawn(process.execPath, ["--input-type=module", "-e", `import { updateState } from ${JSON.stringify(core)}; console.log("waits"); updateState(${JSON.stringify(path)}, (cur) => ({ ...cur, turns: cur.turns + 1 }));`], { stdio: ["ignore", "pipe", "inherit"] });
    const left = once(waiter, "exit"); await once(waiter.stdout, "data");
    await new Promise((resolve) => setTimeout(resolve, 1500));
    assert.equal(fs.readFileSync(hold, "utf8"), String(process.pid)); assert.equal(readState(path).turns, 1, "nothing wrote past the holder");
    fs.rmSync(hold);
    assert.equal((await left)[0], 0); assert.equal(readState(path).turns, 2);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
