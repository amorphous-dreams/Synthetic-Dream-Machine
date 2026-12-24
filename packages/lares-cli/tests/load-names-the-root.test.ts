/** LOAD names a file that carries no head of its own by where it rests: a file in a mirror tree keeps its address, any other rides under the bag it loads into. */
import { expect, test } from "vitest";
import { addressTitleForLoad } from "../src/commands/act.js";

const BAG = "lar:///ha.ka.ba/bags/pool";
const named = (file: string) => addressTitleForLoad("/x/bags/lararium", `/x/bags/lararium/${file}`, BAG);

test("RED: a three-term root names the file, hyphens in its terms and a bare root included", () => {
  expect(named("breach-watch.names.the-fire/first.md")).toBe("lar:///breach-watch.names.the-fire/first");
  expect(named("vessel.wait.ends.md")).toBe("lar:///vessel.wait.ends");
});

test("CONTROL: `ha.ka.ba` names the file as before, and a folder of any other shape rides under the bag", () => {
  expect(named("ha.ka.ba/lares/x.md")).toBe("lar:///ha.ka.ba/lares/x");
  expect(named("notes/x.md")).toBe(`${BAG}/notes/x`);
  expect(named("Room 4.md")).toBe(`${BAG}/Room 4`);
});
