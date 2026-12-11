/**
 * daemon-hand-tiddlers — the `hand-state` verb paints where one glass hand act stands as its `$:/temp/lares/hand/<act>` alert
 * tiddler (rulings/2026-12-10-hand-acts-at-terminal-or-glass): the wiki reads the outcome; the password never reaches it.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/daemon-hand-tiddlers
 */
import { expect, test } from "vitest";
import { makeHandStateReactor, HAND_STATE_PREFIX } from "../src/daemon-hand-tiddlers.js";

test("RED: each state lands as one alert tiddler per act, its code beside; CONTROL: an unnamed act or an unknown state refuses", async () => {
  const set: Record<string, string>[] = [];
  const reactor = makeHandStateReactor({ setTiddler: (fields: Record<string, string>) => { set.push(fields); } } as never);
  await reactor({ act: "shore remove", state: "asking", text: "waits on your passphrase" }, {} as never);
  await reactor({ act: "shore remove", state: "refused", text: "no slot opens", code: "no-slot-opens" }, {} as never);
  expect(set).toEqual([
    expect.objectContaining({ title: `${HAND_STATE_PREFIX}shore remove`, act: "shore remove", state: "asking", tags: "$:/tags/Alert" }),
    expect.objectContaining({ title: `${HAND_STATE_PREFIX}shore remove`, state: "refused", code: "no-slot-opens" }),
  ]);
  expect(set[0]).not.toHaveProperty("code");
  await expect(reactor({ state: "asking" }, {} as never)).rejects.toThrow(/act/);
  await expect(reactor({ act: "retire-wiki", state: "passed" }, {} as never)).rejects.toThrow(/state/);
});
