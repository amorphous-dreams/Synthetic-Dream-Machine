/**
 * THE CARRIER NAMES EVERY WORD ITS DOOR READS: `lares wear N` rides the act `face.mount.wears`, whose `#/takes` the vessel binds
 * each param against (an unnamed one refuses `param-unknown`). Each flag the wear command reads stands named there, so a word the
 * command learns (`pour=true`) reaches it through the act's door too.
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";

const carrier = readFileSync(new URL("../../../bags/lares/face.mount.wears.mem", import.meta.url), "utf8");
const command = readFileSync(new URL("../src/commands/wear.ts", import.meta.url), "utf8");
const takes = carrier.slice(carrier.indexOf("slot=`#/takes`"), carrier.indexOf("<<~/ahu>>", carrier.indexOf("slot=`#/takes`")));

describe("face.mount.wears #/takes names every flag `lares wear` reads", () => {
  const flags = [...command.matchAll(/args\.flags\["([a-z-]+)"\]/g)].map((m) => m[1]!).filter((f) => f !== "json");
  test("the command reads the flags this law expects (yes, pour)", () => {
    expect(new Set(flags)).toEqual(new Set(["yes", "pour"]));
  });
  test.each(["yes", "pour"])("RED: %s stands as an arg of the carrier", (flag) => {
    expect(takes).toMatch(new RegExp(`<<has entity=\`arg\` name=\`${flag}\``));
  });
});
