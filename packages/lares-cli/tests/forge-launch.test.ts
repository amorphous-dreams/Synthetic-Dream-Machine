import { describe, expect, test, vi } from "vitest";
import { forgeLaunch } from "../src/commands/spirit-summon.js";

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
  test("keeps an explicit refusal and treats a lost receipt as unknown", async () => {
    expect(await forgeLaunch(async () => new Response(JSON.stringify({ ok: false, code: "launch-workdir-absent", message: "nothing started" })))(ask)).toEqual({ ok: false, code: "launch-workdir-absent", message: "nothing started" });
    expect(await forgeLaunch(async () => { throw new Error("disconnected"); })(ask)).toMatchObject({ ok: false, code: "launch-cap-failed" });
    expect(await forgeLaunch(async () => new Response("bad"))(ask)).toMatchObject({ ok: false, code: "launch-cap-failed" });
  });
});
