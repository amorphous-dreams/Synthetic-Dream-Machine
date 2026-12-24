import { describe, expect, test } from "vitest";
import { askLaunch, askStanding, launchAnswerOf } from "../src/commands/spirit-summon.js";

const WAKE = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.east";
const ask = { wiki: "forge", cap: "claude-cli", prompt: "wake line", model: null, cwd: "/home/forge", log: null, on: WAKE };

/** A forge wiki of one door: tiddler-get answers the record, tiddler-put patches its fields. */
function wiki() {
  const records = new Map<string, Record<string, string>>();
  const calls: Array<{ verb: string; args: Record<string, unknown> }> = [];
  const door = async (_label: string, verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    calls.push({ verb, args });
    const title = String(args["title"]);
    if (verb === "tiddler-get") { const fields = records.get(title); return fields ? { tiddler: { title, fields, hash: `h${JSON.stringify(fields).length}` } } : { tiddler: null }; }
    if (verb === "tiddler-put") {
      const next = { ...(records.get(title) ?? { title }), ...(args["fields"] as Record<string, string>) };
      for (const key of (args["unset"] as string[] | undefined) ?? []) delete next[key];
      records.set(title, next);
      return { decision: "put" };
    }
    throw new Error(`unexpected verb ${verb}`);
  };
  return { records, calls, door };
}

describe("the launch seam lands a breathing record in the forge wiki (the shore is the door)", () => {
  test("a launch lands breath=ask on its stream tiddler in the forge wiki (wake.burns.into-the-stream), and answers asked; the forge's om reads back off the record", async () => {
    const w = wiki();
    const first = await askLaunch(w.door)(ask);
    expect(first).toMatchObject({ ok: true, pid: null, state: "asked" });
    const title = (first as { ask: string }).ask;
    expect(title).toBe(WAKE);
    expect(w.calls.every((c) => c.args["recipe"] === "forge")).toBe(true);
    expect(w.records.get(title)).toMatchObject({ breath: "ask", cap: "claude-cli", cwd: "/home/forge" });
    expect(w.records.get(title)).not.toHaveProperty("tags");
    // No prompt rides the record: the forge speaks the one line from the wake's nouns (wake.speaks.the-nouns).
    expect(w.records.get(title)).not.toHaveProperty("prompt");
    expect(w.records.get(title)!["asked"]).toMatch(/^\d{4}-\d\d-\d\dT/);
    // THE YANG RESIDUE BURNS: no ask-*, round, launched-* field rides the record.
    expect(Object.keys(w.records.get(title)!).filter((k) => /^(ask-|launched|answered-|refused-)/.test(k))).toEqual([]);
    // The same ask again takes no second write while the record breathes ask.
    const puts = w.calls.filter((c) => c.verb === "tiddler-put").length;
    expect(await askLaunch(w.door)(ask)).toMatchObject({ state: "asked", ask: title });
    expect(w.calls.filter((c) => c.verb === "tiddler-put").length).toBe(puts);
    // The forge answers om on the record.
    Object.assign(w.records.get(title)!, { breath: "om", pid: "42", bench: "/forge/benches/b", branch: "bench/ferry/ferry.crosses.east" });
    expect(await askLaunch(w.door)(ask)).toEqual({ ok: true, pid: 42, state: "spawned", ask: title, bench: "/forge/benches/b", branch: "bench/ferry/ferry.crosses.east" });
    expect(w.calls.filter((c) => c.verb === "tiddler-put").length).toBe(puts);
    // A body that hummed re-arms: the same ask, asked again, wakes it again.
    Object.assign(w.records.get(title)!, { breath: "hum", exit: "code=0 signal=none", returned: "2026-01-01T00:00:00.000Z" });
    expect(launchAnswerOf(title, w.records.get(title)!)).toMatchObject({ ok: true, state: "ended", pid: 42 });
    expect(await askLaunch(w.door)(ask)).toMatchObject({ state: "asked", ask: title });
    expect(askStanding(w.records.get(title)!)).toEqual({ state: "open" });
    // The last body's end marks lift with the new ask, so the next body's own end reads by itself; the bench it left stays named.
    expect(w.records.get(title)).not.toHaveProperty("returned");
    expect(w.records.get(title)).not.toHaveProperty("exit");
    expect(w.records.get(title)).toMatchObject({ bench: "/forge/benches/b" });
  });

  test("a refusal answers once read, and the next ask re-arms at a new moment naming it", async () => {
    const w = wiki();
    const title = (await askLaunch(w.door)({ ...ask, on: "lar:///ha.ka.ba/memory/wake/0123456789abcdef" }) as { ask: string }).ask;
    expect(title).toBe("lar:///ha.ka.ba/memory/wake/0123456789abcdef");
    Object.assign(w.records.get(title)!, { breath: "refused", refused: "forge-body-broken", why: "forge-body-broken: claude did not answer", asked: "2026-01-01T00:00:00.000Z" });
    expect(launchAnswerOf(title, w.records.get(title)!)).toEqual({ ok: false, code: "forge-body-broken", message: "forge-body-broken: claude did not answer" });
    const again = await askLaunch(w.door)({ ...ask, on: title });
    expect(again).toMatchObject({ ok: true, state: "asked", prior: "forge-body-broken: forge-body-broken: claude did not answer" });
    expect(askStanding(w.records.get(title)!)).toEqual({ state: "open" });
    expect(w.records.get(title)!["asked"]).not.toBe("2026-01-01T00:00:00.000Z");
  });

  test("a wake msg keeps its own fields and tags beside the breath", async () => {
    const w = wiki();
    w.records.set("e", { title: "e", tags: "wake", to: "ferry", bearing: "ferry.road.reads" });
    await askLaunch(w.door)({ ...ask, on: "e" });
    expect(w.records.get("e")).toMatchObject({ tags: "wake", to: "ferry", bearing: "ferry.road.reads", breath: "ask" });
  });
});
