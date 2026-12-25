import { describe, it, expect, afterEach } from "vitest";
import { fileURLToPath } from "node:url";
import { MempalaceClient } from "../src/mempalace-client.js";

const FAKE_HOLDER = fileURLToPath(new URL("./fixtures/fake-holder.mjs", import.meta.url));

const CAPPED_HOLDER = fileURLToPath(new URL("./fixtures/fake-holder-capped.mjs", import.meta.url));

function newClient(): MempalaceClient {
  // Drive the real client against a node fake holder — exercises spawn,
  // NDJSON framing, handshake, id correlation, and the double-parse.
  return new MempalaceClient({ submoduleRoot: process.cwd(), command: "node", args: [FAKE_HOLDER] });
}

describe("mempalace-client (read leg, against a fake NDJSON holder)", () => {
  let client: MempalaceClient;
  afterEach(async () => {
    await client?.stop();
  });

  it("handshakes and lists drawers", async () => {
    client = newClient();
    await client.start();
    const res = await client.listDrawers({ limit: 20 });
    expect(res.total).toBe(1);
    expect(res.drawers[0]?.drawer_id).toBe("sweep_s1_m1");
  });

  it("fetches verbatim drawer content (double-parse)", async () => {
    client = newClient();
    await client.start();
    const drawer = await client.getDrawer("sweep_s1_m1");
    expect(drawer.drawer_id).toBe("sweep_s1_m1");
    expect(drawer.content).toContain("<<~ lares aim");
  });

  // The server refuses a `limit` past 100 (JSON-RPC -32602). The capped fake keeps that refusal and
  // holds 230 drawers, so the read lands only where every page stays at or under the cap.
  it("pages the where-filter under the server's 100 cap, by default and past an oversized pageSize", async () => {
    client = new MempalaceClient({ submoduleRoot: process.cwd(), command: "node", args: [CAPPED_HOLDER] });
    await client.start();
    await expect(client.listDrawers({ limit: 101 })).rejects.toThrow(/at most 100/); // the fake refuses like the server
    const byDefault = await client.drawersWhere({ lar_agent_handle: "sessABC.xyz" });
    expect(byDefault.length).toBe(77); // every third of 230, across three pages
    const oversized = await client.drawersWhere({ lar_agent_handle: "sessABC.xyz" }, { pageSize: 200 });
    expect(oversized.map((d) => d.drawer_id)).toEqual(byDefault.map((d) => d.drawer_id));
    expect((await client.turnsForHandle("sessABC.xyz")).length).toBe(77);
  });
});
