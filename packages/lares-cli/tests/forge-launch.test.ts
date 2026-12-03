import { describe, expect, test, vi } from "vitest";
import { forgeBench, forgeLaunch } from "../src/commands/spirit-summon.js";

const ask = { cap: "claude-cli", prompt: "wake line", model: null, allowedTools: "Bash", cwd: "/forge/benches/a", log: null };

describe("forge launch seam", () => {
  test("carries the whole ask to the forge and reads its receipt", async () => {
    const send = vi.fn(async () => new Response(JSON.stringify({ ok: true, pid: 42 })));
    expect(await forgeLaunch(send)(ask)).toEqual({ ok: true, pid: 42 });
    expect(send).toHaveBeenCalledWith("http://forge:4789/launch", expect.objectContaining({ method: "POST", body: JSON.stringify(ask) }));
  });
  test("sends the ask to the selected forge without forwarding its place", async () => {
    const send = vi.fn(async () => new Response(JSON.stringify({ ok: true, pid: 42 })));
    await forgeLaunch(send)({ ...ask, place: "http://another-forge:4789" });
    expect(send).toHaveBeenCalledWith("http://another-forge:4789/launch", expect.objectContaining({ body: JSON.stringify(ask) }));
  });
  test("names the held log the forge answers beside the seat", async () => {
    const send = vi.fn(async () => new Response(JSON.stringify({ ok: true, pid: 42, log: "/forge/benches/a/.lares/body-ferry-1.log" })));
    expect(await forgeLaunch(send)(ask)).toEqual({ ok: true, pid: 42, log: "/forge/benches/a/.lares/body-ferry-1.log" });
  });
  test("carries the forge's state and evidence: spawned reads apart from running", async () => {
    const spawned = new Response(JSON.stringify({ ok: true, pid: 42, state: "spawned", evidence: null }));
    expect(await forgeLaunch(async () => spawned)(ask)).toEqual({ ok: true, pid: 42, state: "spawned", evidence: null });
    const running = new Response(JSON.stringify({ ok: true, pid: 42, log: "/l/b.log", state: "running", evidence: "log-line" }));
    expect(await forgeLaunch(async () => running)(ask)).toEqual({ ok: true, pid: 42, log: "/l/b.log", state: "running", evidence: "log-line" });
  });
  test("keeps an explicit refusal and treats a lost receipt as unknown", async () => {
    expect(await forgeLaunch(async () => new Response(JSON.stringify({ ok: false, code: "launch-workdir-absent", message: "nothing started" })))(ask)).toEqual({ ok: false, code: "launch-workdir-absent", message: "nothing started" });
    expect(await forgeLaunch(async () => { throw new Error("disconnected"); })(ask)).toMatchObject({ ok: false, code: "launch-cap-failed" });
    expect(await forgeLaunch(async () => new Response("bad"))(ask)).toMatchObject({ ok: false, code: "launch-cap-failed" });
  });
});

describe("forge bench seam", () => {
  test("asks the forge to cut one branch and reads the bench path it answers", async () => {
    const send = vi.fn(async () => new Response(JSON.stringify({ ok: true, bench: "/forge/benches/bench-1" })));
    expect(await forgeBench(send)("spirit/ferry")).toEqual({ ok: true, bench: "/forge/benches/bench-1" });
    expect(send).toHaveBeenCalledWith("http://forge:4789/bench", expect.objectContaining({ method: "POST", body: JSON.stringify({ branch: "spirit/ferry" }) }));
  });
  test("keeps the forge's refusal and reads a lost answer as no bench", async () => {
    expect(await forgeBench(async () => new Response(JSON.stringify({ ok: false, code: "launch-bench-refused", message: "no" })))("spirit/x")).toEqual({ ok: false, code: "launch-bench-refused", message: "no" });
    expect(await forgeBench(async () => { throw new Error("down"); })("spirit/x")).toMatchObject({ ok: false, code: "forge-bench-unanswered" });
  });
});
