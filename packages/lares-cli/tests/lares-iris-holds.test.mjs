/**
 * lares-iris-holds — an answer outlives the hook that asked for it: a scratch hook asks through a process of its own, held on a file
 * this test lays, so the order comes from the test and never from a clock.
 */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { dropLate, lateAnswer } from "../.claude-plugin/hooks/lares-iris-holds.mjs";

const HOLDS = new URL("../.claude-plugin/hooks/lares-iris-holds.mjs", import.meta.url).href;
const CORE = new URL("../.claude-plugin/hooks/lares-spirit-core.mjs", import.meta.url).href;
const HEAR = new URL("../.claude-plugin/hooks/lares-hear-hook.mjs", import.meta.url).pathname;
const look = async (seen) => { while (!seen()) await new Promise((next) => setTimeout(next, 10)); };

test("an answer outlives its hook, and one hearing hands it over", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "iris-holds-")), dir = join(root, "run", "familiar"), hook = join(root, "hook.mjs");
  const env = { ...process.env, HOME: root, LAR_ROOT: root, LARES_SUMMONED: "" };
  delete env.NODE_TEST_CONTEXT;
  // The asker waits for `gate-<word>`, then answers `<word>`; "silent" ends saying nothing.
  writeFileSync(hook, `import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { askPast, lay } from ${JSON.stringify(HOLDS)};
import { landingStarts } from ${JSON.stringify(CORE)};
const landing = landingStarts(process.argv), raw = readFileSync(0, "utf8"), input = JSON.parse(raw);
if (!landing) await askPast(import.meta.url, "card", { input, raw, leaveMs: Number(process.argv[3]), keeps: process.argv[4] !== "compact", late: (said) => said ?? "on its way", say: (words) => words });
else {
  const word = process.argv[2];
  while (!existsSync(${JSON.stringify(root)} + "/gate-" + word)) await new Promise((next) => setTimeout(next, 10));
  if (word !== "silent") lay(word);
  writeFileSync(${JSON.stringify(root)} + "/done-" + word, "");
}
process.exit(0);
`);
  const input = (id) => ({ session_id: id, hook_event_name: "PostToolUse" });
  const open = (word) => writeFileSync(join(root, `gate-${word}`), "");
  const ask = (id, word, leaveMs, more = []) => spawnSync(process.execPath, [hook, word, String(leaveMs), ...more], { env, input: JSON.stringify(input(id)), encoding: "utf8" }).stdout.trim();
  const done = (word) => look(() => existsSync(join(root, `done-${word}`)));
  const held = (id) => (existsSync(dir) ? readdirSync(dir).filter((n) => n.startsWith(`late-${id}-`)) : []);
  try {
    await t.test("an answer that comes while the hook waits goes out with it, and nothing stays behind", () => {
      open("prompt-card"); open("silent");
      assert.equal(ask("s-1", "prompt-card", 60_000), "prompt-card");
      assert.equal(ask("s-1", "silent", 60_000), "");
      assert.deepEqual(held("s-1"), []);
    });
    await t.test("the hook leaves first, the asker works on, and the hearing hook hands its answer over once", async () => {
      assert.equal(ask("s-2", "late-card", 1), "on its way");
      assert.equal(lateAnswer(input("s-2"), env), null, "nothing came yet");
      open("late-card"); await done("late-card");
      const hear = () => spawnSync(process.execPath, [HEAR], { env, input: JSON.stringify(input("s-2")), encoding: "utf8" }).stdout;
      assert.match(JSON.parse(hear()).hookSpecificOutput.additionalContext, /came after the hook .* had left\.\nlate-card$/s);
      assert.equal(hear(), "", "once");
    });
    await t.test("a hearing that died with the words in hand gives them back", async () => {
      ask("s-3", "dropped-card", 1); open("dropped-card"); await done("dropped-card");
      const dying = spawn(process.execPath, ["--input-type=module", "-e", `import { lateAnswer } from ${JSON.stringify(HOLDS)}; lateAnswer(${JSON.stringify(input("s-3"))});`], { env });
      await new Promise((left) => dying.on("close", left));
      const again = lateAnswer(input("s-3"), env);
      assert.match(again.text, /dropped-card$/);
      again.burn();
      assert.equal(lateAnswer(input("s-3"), env), null);
    });
    await t.test("a later ask takes the place of one still out; a session's end, or a hook that keeps nothing, takes it away", async () => {
      ask("s-4", "older", 1); ask("s-4", "newer", 1);
      open("newer"); await done("newer"); open("older"); await done("older");
      assert.match(lateAnswer(input("s-4"), env).text, /newer$/);
      ask("s-5", "ended", 1); dropLate(input("s-5"), env); open("ended"); await done("ended");
      ask("s-6", "folded", 1, ["compact"]); open("folded"); await done("folded");
      assert.deepEqual([...held("s-5"), ...held("s-6")], []);
      // The host may end the hook between its words landing and its leaving: a hearing still hands none of them over.
      writeFileSync(join(dir, "now-s-7-card.said"), "fold now");
      assert.equal(lateAnswer(input("s-7"), env), null);
    });
  } finally { rmSync(root, { recursive: true, force: true }); }
});
