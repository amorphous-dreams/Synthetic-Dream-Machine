/**
 * wave-step-in — a hand act that needs the wave aside declares itself in one house record, and clears it when it ends
 * (lar:///ha.ka.ba/kahua/memory/work/step-in, act 1). A fake door records every write: no wave, no vessel, no rite.
 */
import { describe, expect, it } from "vitest";
import { STEP_IN_TITLE, stepInFields, withStepIn, type StepInDoor } from "../src/wave-step-in.js";

function door(fail = false): StepInDoor & { writes: Array<Record<string, string>> } {
  const writes: Array<Record<string, string>> = [];
  return { writes, put: async (fields) => { writes.push(fields); return !fail; } };
}

const who = { who: "the operator at a terminal", act: "lares rite kukulu", pid: 4242, boot: "boot-a", pidns: "pid:[1]", head: "a".repeat(40), since: "2026-12-03T23:00:00Z" };

describe("the step-in record", () => {
  it("names who, which act, pid, its pid namespace, head, since; it stands, and its beat starts at 0", () => {
    const f = stepInFields(who);
    expect(STEP_IN_TITLE).toBe("$:/config/lares/wave/step-in");
    expect(f).toMatchObject({ state: "standing", who: who.who, act: who.act, pid: "4242", boot: "boot-a", pidns: "pid:[1]", head: who.head, since: who.since, beat: "0" });
  });

  it("the act writes it on start and clears it on end, after the act ran", async () => {
    const d = door();
    const seen: string[] = [];
    const out = await withStepIn(d, who, async () => { seen.push(d.writes.at(-1)?.["state"] ?? "none"); return 7; });
    expect(out).toBe(7);
    expect(seen).toEqual(["standing"]);
    expect(d.writes.map((w) => w["state"])).toEqual(["standing", "ended"]);
    expect(d.writes[1]).toMatchObject({ who: who.who, act: who.act, ended: "the act ended" });
  });

  it("an act that throws still clears the record, naming the fault, and the fault rides out", async () => {
    const d = door();
    await expect(withStepIn(d, who, async () => { throw new Error("vessel fell"); })).rejects.toThrow("vessel fell");
    expect(d.writes.map((w) => w["state"])).toEqual(["standing", "ended"]);
    expect(d.writes[1]?.["ended"]).toMatch(/vessel fell/);
  });

  it("a door that refuses never stops the act: the pid it names lets the wave clear a record left standing", async () => {
    const said: string[] = [];
    const out = await withStepIn(door(true), who, async () => "ran", (l) => said.push(l));
    expect(out).toBe("ran");
    expect(said.join("\n")).toMatch(/step-in record could not land/);
  });
});
