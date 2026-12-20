/*
 * The waking hook's own read keeps its budget while the CLI's om waits for a dark door: a read that outlasts the budget gets
 * killed, and the fold answers the read-by-hand line without hanging.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { summonedFold } from "../.claude-plugin/hooks/lares-spirit-core.mjs";

test("a read that waits on a dark door ends at the budget, the child killed, and the fold names the hand line", async () => {
  let killed = 0;
  let release;
  const done = new Promise((resolve) => { release = resolve; });
  const run = () => ({ done, kill: () => { killed += 1; release({ stdout: "", code: null, signal: "SIGTERM" }); } });
  const wake = { pet: "pueo", stream: "lar://forge/ha.ka.ba/shrine/spirit/pueo/s", instance: "i1" };
  const began = Date.now();
  const text = await summonedFold(wake, {}, run, 150);
  assert.equal(killed, 1);
  assert.ok(Date.now() - began < 3_000, "the fold returns near its budget, never past the CLI's own wait");
  assert.match(text, /lares spirit om pueo stream=lar:\/\/forge\/ha\.ka\.ba\/shrine\/spirit\/pueo\/s/);
  assert.doesNotMatch(text, /lares found/);
});
