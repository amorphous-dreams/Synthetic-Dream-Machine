import { describe, expect, test } from "vitest";
import { askBench, askLaunch, askStanding, launchAnswerOf } from "../src/commands/spirit-summon.js";

const ask = { cap: "claude-cli", prompt: "wake line", model: null, cwd: "/home/forge", log: null };

/** A forge wiki of one door: tiddler-get answers the record, tiddler-put patches its fields. */
function wiki() {
  const records = new Map<string, Record<string, string>>();
  const calls: Array<{ verb: string; args: Record<string, unknown> }> = [];
  const door = async (_label: string, verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    calls.push({ verb, args });
    const title = String(args["title"]);
    if (verb === "tiddler-get") { const fields = records.get(title); return fields ? { tiddler: { title, fields, hash: `h${JSON.stringify(fields).length}` } } : { tiddler: null }; }
    if (verb === "tiddler-put") { records.set(title, { ...(records.get(title) ?? { title }), ...(args["fields"] as Record<string, string>) }); return { decision: "put" }; }
    throw new Error(`unexpected verb ${verb}`);
  };
  return { records, calls, door };
}

describe("the launch seam lands an ask record in the forge wiki (the shore is the door)", () => {
  test("a launch lands its ask, tagged for the forge, and answers asked; the forge's answer reads back off the record", async () => {
    const w = wiki();
    const first = await askLaunch(w.door)(ask);
    expect(first).toMatchObject({ ok: true, pid: null, state: "asked" });
    const title = (first as { ask: string }).ask;
    expect(title).toMatch(/^lar:\/\/\/ha\.ka\.ba\/forge\/launch\/[0-9a-f]{16}$/);
    expect(w.calls.every((c) => c.args["recipe"] === "forge")).toBe(true);
    expect(w.records.get(title)).toMatchObject({ tags: "launch", "ask-kind": "launch", "ask-round": "1", "ask-cap": "claude-cli", "ask-prompt": "wake line", "ask-cwd": "/home/forge" });
    expect(w.records.get(title)).not.toHaveProperty("ask-allowed-tools");
    // The same ask again takes no second write while the round stands open.
    const puts = w.calls.filter((c) => c.verb === "tiddler-put").length;
    expect(await askLaunch(w.door)(ask)).toMatchObject({ state: "asked", ask: title });
    expect(w.calls.filter((c) => c.verb === "tiddler-put").length).toBe(puts);
    // The forge answers on the record.
    Object.assign(w.records.get(title)!, { "answered-round": "1", "launched-pid": "42", "launched-state": "spawned", "launched-in": "/forge/benches/b", "launched-branch": "spirit/ferry.2" });
    expect(await askLaunch(w.door)(ask)).toEqual({ ok: true, pid: 42, state: "spawned", ask: title, bench: "/forge/benches/b", branch: "spirit/ferry.2" });
  });

  test("a refused round answers the refusal once read, and the next ask re-arms the round naming it", async () => {
    const w = wiki();
    const title = (await askLaunch(w.door)({ ...ask, on: "lar:///ha.ka.ba/memory/summons/0123456789abcdef" }) as { ask: string }).ask;
    expect(title).toBe("lar:///ha.ka.ba/memory/summons/0123456789abcdef");
    Object.assign(w.records.get(title)!, { "answered-round": "1", refused: "forge-body-broken", "refused-round": "1", "refused-why": "forge-body-broken: claude did not answer" });
    expect(launchAnswerOf(title, w.records.get(title)!)).toEqual({ ok: false, code: "forge-body-broken", message: "forge-body-broken: claude did not answer" });
    const again = await askLaunch(w.door)({ ...ask, on: title });
    expect(again).toMatchObject({ ok: true, state: "asked", prior: "forge-body-broken: forge-body-broken: claude did not answer" });
    expect(askStanding(w.records.get(title)!)).toEqual({ round: "2", state: "open" });
  });

  test("an edge keeps its own tags beside the launch tag", async () => {
    const w = wiki();
    w.records.set("e", { title: "e", tags: "summons", instance: "ferry#1" });
    await askLaunch(w.door)({ ...ask, on: "e" });
    expect(w.records.get("e")).toMatchObject({ tags: "summons launch", instance: "ferry#1" });
  });

  test("a bench cut asks once per branch; the forge's path answers the same seat line run again", async () => {
    const w = wiki();
    const first = await askBench(w.door)("spirit/ferry");
    expect(first).toMatchObject({ ok: false, code: "forge-bench-asked" });
    const [title] = [...w.records.keys()];
    expect(title).toMatch(/^lar:\/\/\/ha\.ka\.ba\/forge\/bench\/[0-9a-f]{16}$/);
    expect(w.records.get(title!)).toMatchObject({ "ask-kind": "bench", "ask-branch": "spirit/ferry", tags: "launch" });
    Object.assign(w.records.get(title!)!, { "answered-round": "1", bench: "/forge/benches/bench-1" });
    expect(await askBench(w.door)("spirit/ferry")).toEqual({ ok: true, bench: "/forge/benches/bench-1" });
    Object.assign(w.records.get(title!)!, { "ask-round": "2", "answered-round": "2", "refused-round": "2", refused: "launch-bench-refused", "refused-why": "held" });
    // A refused round re-arms on the next ask and names the refusal it answered.
    const rearmed = await askBench(w.door)("spirit/ferry");
    expect(rearmed).toMatchObject({ ok: false, code: "forge-bench-asked" });
    expect((rearmed as { message: string }).message).toMatch(/refused the last round: launch-bench-refused: held/);
    expect(askStanding(w.records.get(title!)!)).toEqual({ round: "3", state: "open" });
  });
});
