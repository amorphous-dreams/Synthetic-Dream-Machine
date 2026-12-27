/** lares-tick-hook — a tick prompt hears one line naming its render door, off no house; any other prompt hears nothing. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { tick } from "../.claude-plugin/hooks/lares-tick-hook.mjs";

const prompt = (words) => ({ hook_event_name: "UserPromptSubmit", prompt: words });

test("a tick hears one line naming the render; other prompts and events hear nothing", () => {
  const line = tick(prompt("<<~ tick title=`lar:///ha.ka.ba/memory/tick/it's`>> go"), []);
  assert.equal(line, "Tick · lar:///ha.ka.ba/memory/tick/it's: `lares wiki render 'lar:///ha.ka.ba/memory/tick/it'\\''s' form=text`");
  for (const words of ["fix the tests", "say <<~ tick title=`x`>> later", "<<~ tick title=` `>>"]) assert.equal(tick(prompt(words), []), null, words);
  assert.equal(tick({ hook_event_name: "Stop", prompt: "<<~ tick title=`x`>>" }, []), null);
});
