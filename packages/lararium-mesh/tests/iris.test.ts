/**
 * iris — the messenger core that holds a client's MCP seat across its child's sleep (road L45a).
 *
 * The pure frame machine alone runs here: client frames in, child frames in, child-state events in; frames and spawn/kill
 * intents out. No process spawns and no clock ticks. A scripted child answers the frames the seat hands it.
 */
import { describe, expect, test } from "vitest";
import { readShelf, HEARTH_SLEEPS, OUTCOME_UNKNOWN, VESSEL_LOCKED, iris, type IrisEffect, type IrisEvent, type IrisFrame, type IrisShelf } from "../src/iris.js";

const INIT_PARAMS = { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "fixture-client", version: "1" } };
const tool = (name: string) => ({ name, description: `the ${name} door`, inputSchema: { type: "object" } });

/** A seat with a scripted child beside it. The child answers `initialize` and `tools/list`, and holds every other request open. */
function fixture(firstTools: readonly string[] = ["status", "recall"], shelf: IrisShelf | null = null) {
  const seat = iris(shelf);
  const seen = { client: [] as IrisFrame[], child: [] as IrisFrame[], effects: [] as IrisEffect[] };
  let tools = firstTools, up = false;
  const answer = (frame: IrisFrame): IrisFrame | null => {
    if (frame["method"] === "initialize") return { jsonrpc: "2.0", id: frame["id"], result: { protocolVersion: "2025-06-18", capabilities: { tools: { listChanged: false } }, serverInfo: { name: "fixture-surface", version: "7" }, instructions: "read the house" } };
    if (frame["method"] === "tools/list") return { jsonrpc: "2.0", id: frame["id"], result: { tools: tools.map(tool) } };
    return null;
  };
  const step = (event: IrisEvent): IrisEffect[] => {
    const out: IrisEffect[] = [], queue: IrisEvent[] = [event];
    while (queue.length > 0) {
      for (const effect of seat.step(queue.shift()!)) {
        out.push(effect); seen.effects.push(effect);
        if (effect.type === "to-client") seen.client.push(effect.frame);
        if (effect.type === "to-child") {
          seen.child.push(effect.frame);
          const reply = up ? answer(effect.frame) : null;
          if (reply) queue.push({ type: "child-frame", frame: reply });
        }
      }
    }
    return out;
  };
  const api = {
    seat, seen, step,
    client: (frame: IrisFrame) => step({ type: "client-frame", frame }),
    child: (frame: IrisFrame) => step({ type: "child-frame", frame }),
    up: (next?: readonly string[]) => { if (next) tools = next; up = true; return step({ type: "child-up" }); },
    down: () => { up = false; return step({ type: "child-down" }); },
    /** The whole opening: the seat starts, its first child stands, the client initializes and reads the tools. */
    open: () => {
      step({ type: "start" });
      api.up();
      api.client({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS });
      api.client({ jsonrpc: "2.0", method: "notifications/initialized" });
      return api;
    },
  };
  return api;
}

const toClient = (effects: readonly IrisEffect[]): IrisFrame[] => effects.flatMap((e) => (e.type === "to-client" ? [e.frame] : []));
const toChild = (effects: readonly IrisEffect[]): IrisFrame[] => effects.flatMap((e) => (e.type === "to-child" ? [e.frame] : []));
const kinds = (effects: readonly IrisEffect[]): string[] => effects.map((e) => e.type);
const errorText = (frame: IrisFrame | undefined): unknown => ((frame?.["result"] as { content?: { text?: string }[] } | undefined)?.content ?? [])[0]?.text;

describe("seat-outlives-child", () => {
  test("a failed first list triggers a notice when a later catalog arrives", () => {
    const s = iris();
    s.step({ type: "start" });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS } });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", method: "notifications/initialized" } });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 2, method: "tools/list" } });
    const init = toChild(s.step({ type: "child-up" }))[0]!;
    const list = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: init["id"], result: {} } })).find(x => x["method"] === "tools/list")!;
    s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], error: { message: "unavailable" } } });
    s.step({ type: "child-down" });
    const init2 = toChild(s.step({ type: "child-up" }))[0]!;
    const list2 = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: init2["id"], result: {} } })).find(x => x["method"] === "tools/list")!;
    expect(toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list2["id"], result: { tools: [tool("status")] } } }))).toContainEqual({ jsonrpc: "2.0", method: "notifications/tools/list_changed" });
  });

  test("a respawn whose list fails gets killed even with a cached catalog", () => {
    const f = fixture().open();
    f.down();
    const init = toChild(f.step({ type: "child-up" }))[0]!;
    const list = toChild(f.child({ jsonrpc: "2.0", id: init["id"], result: {} })).find(x => x["method"] === "tools/list")!;
    expect(kinds(f.child({ jsonrpc: "2.0", id: list["id"], error: { message: "unavailable" } }))).toContain("kill");
  });

  test("RED: a first child falling reports the sleeping door instead of a successful empty catalog", () => {
    const f = fixture();
    f.step({ type: "start" });
    f.client({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    expect(toClient(f.down())).toContainEqual(expect.objectContaining({ id: 2, error: expect.objectContaining({ message: expect.stringContaining("hearth-sleeps") }) }));
  });

  test("RED: a child's failed first list does not masquerade as a successful empty catalog", () => {
    const s = iris();
    s.step({ type: "start" });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS } });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 2, method: "tools/list" } });
    const init = toChild(s.step({ type: "child-up" }))[0]!;
    const list = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: init["id"], result: { protocolVersion: "2025-06-18", capabilities: {}, serverInfo: { name: "surface", version: "1" } } } })).find((x) => x["method"] === "tools/list")!;
    const answer = toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], error: { code: -32000, message: "vessel unavailable" } } }));
    expect(answer).toContainEqual(expect.objectContaining({ id: 2, error: expect.objectContaining({ message: expect.stringContaining("vessel unavailable") }) }));
  });

  test("RED: a failed later page does not publish a partial catalog as complete", () => {
    const s = iris();
    s.step({ type: "start" });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS } });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 2, method: "tools/list" } });
    const init = toChild(s.step({ type: "child-up" }))[0]!;
    const list = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: init["id"], result: { protocolVersion: "2025-06-18", capabilities: {}, serverInfo: { name: "surface", version: "1" } } } })).find((x) => x["method"] === "tools/list")!;
    const next = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], result: { tools: [tool("status")], nextCursor: "next" } } }))[0]!;
    const answer = toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: next["id"], error: { code: -32000, message: "page unavailable" } } }));
    expect(answer).toContainEqual(expect.objectContaining({ id: 2, error: expect.objectContaining({ message: expect.stringContaining("page unavailable") }) }));
  });
  test("RED: a child's death draws a spawn intent and no exit, through three deaths; CONTROL: the client's close ends the seat", () => {
    const f = fixture();
    expect(kinds(f.step({ type: "start" }))).toContain("spawn");
    f.up();
    f.client({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS });
    for (let i = 0; i < 3; i++) {
      const died = f.down();
      expect(kinds(died)).toContain("spawn");
      expect(kinds(died)).not.toContain("exit");
      // The seat still answers while none stands.
      expect(toClient(f.client({ jsonrpc: "2.0", id: 100 + i, method: "ping" }))).toEqual([{ jsonrpc: "2.0", id: 100 + i, result: {} }]);
      f.up();
    }
    const closed = f.step({ type: "client-closed" });
    expect(kinds(closed)).toEqual(expect.arrayContaining(["kill", "exit"]));
    // A seat that closed asks for no further child.
    expect(kinds(f.down())).not.toContain("spawn");
  });

  test("RED: an initialize that arrives before the first child stands waits for that child's own answer; CONTROL: it reads the child's serverInfo", () => {
    const f = fixture();
    f.step({ type: "start" });
    // The client writes at once; the first spawn has neither stood nor fallen.
    expect(toClient(f.client({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS }))).toEqual([]);
    const stood = toClient(f.up());
    expect(stood).toHaveLength(1);
    expect(stood[0]).toMatchObject({ id: 1, result: { serverInfo: { name: "fixture-surface" }, instructions: "read the house" } });
  });

  test("RED: a tools/list that arrives before the first child stands waits for that child's own list; CONTROL: a headless body reading the list once reads the tools", () => {
    const f = fixture();
    f.step({ type: "start" });
    // A headless body writes initialize, initialized and tools/list at once, and reads the list a single time.
    f.client({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS });
    f.client({ jsonrpc: "2.0", method: "notifications/initialized" });
    expect(toClient(f.client({ jsonrpc: "2.0", id: 2, method: "tools/list" }))).toEqual([]);
    const stood = toClient(f.up());
    expect(stood.find((x) => x["id"] === 2)).toMatchObject({ id: 2, result: { tools: [{ name: "status" }, { name: "recall" }] } });
    expect(stood.filter((x) => x["method"] === "notifications/tools/list_changed")).toEqual([]);
  });

  test("RED: a first child that falls with the initialize unanswered leaves the client a plain answer, never silence", () => {
    const f = fixture();
    f.step({ type: "start" });
    f.client({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS });
    const fell = toClient(f.down());
    expect(fell).toHaveLength(1);
    expect(fell[0]).toMatchObject({ id: 1, result: { serverInfo: { name: "iris" }, capabilities: { tools: { listChanged: true } } } });
  });

  test("RED: a child that never stood leaves the client an answered initialize and an empty tool list, and the first real list draws one list_changed", () => {
    const f = fixture();
    f.step({ type: "start" });
    // The first spawn failed: the seat knows no child stands.
    f.down();
    const init = toClient(f.client({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS }));
    expect(init).toHaveLength(1);
    expect(init[0]).toMatchObject({ id: 1, result: { protocolVersion: "2025-06-18", capabilities: { tools: { listChanged: true } } } });
    f.client({ jsonrpc: "2.0", method: "notifications/initialized" });
    expect(toClient(f.client({ jsonrpc: "2.0", id: 2, method: "tools/list" }))).toContainEqual(expect.objectContaining({ id: 2, error: expect.objectContaining({ message: expect.stringContaining("hearth-sleeps") }) }));
    expect(toClient(f.up())).toEqual([{ jsonrpc: "2.0", method: "notifications/tools/list_changed" }]);
    expect(toClient(f.client({ jsonrpc: "2.0", id: 3, method: "tools/list" }))[0]).toMatchObject({ id: 3, result: { tools: [{ name: "status" }, { name: "recall" }] } });
  });
});

describe("seat-resumes-without-reinit", () => {
  test("RED: the seat replays the client's own initialize and the initialized notice to a new child, and the client sees no frame; CONTROL: the first child read the same params", () => {
    const f = fixture().open();
    const firstInit = f.seen.child.find((x) => x["method"] === "initialize")!;
    expect(firstInit["params"]).toEqual(INIT_PARAMS);
    const clientFramesBefore = f.seen.client.length;
    f.down();
    const woke = f.up();
    const sent = toChild(woke);
    expect(sent.map((x) => x["method"])).toEqual(["initialize", "notifications/initialized", "tools/list"]);
    expect(sent[0]!["params"]).toEqual(INIT_PARAMS);
    expect(kinds(woke)).toContain("standing");
    // The same tools came back, so the respawn reaches the client as nothing at all.
    expect(f.seen.client.length).toBe(clientFramesBefore);
    expect(f.seen.client.filter((x) => (x["result"] as { serverInfo?: unknown } | undefined)?.serverInfo !== undefined)).toHaveLength(1);
  });

  test("RED: a call after the respawn reaches the new child and answers under the client's own id", () => {
    const f = fixture().open();
    f.down(); f.up();
    const forwarded = toChild(f.client({ jsonrpc: "2.0", id: "call-9", method: "tools/call", params: { name: "status", arguments: {} } }));
    expect(forwarded).toHaveLength(1);
    expect(forwarded[0]).toMatchObject({ method: "tools/call", params: { name: "status", arguments: {} } });
    const back = toClient(f.child({ jsonrpc: "2.0", id: forwarded[0]!["id"], result: { content: [{ type: "text", text: "ok" }] } }));
    expect(back).toEqual([{ jsonrpc: "2.0", id: "call-9", result: { content: [{ type: "text", text: "ok" }] } }]);
  });
});

describe("seat-in-flight-unknown", () => {
  test("RED: a call in flight at the child's death answers `outcome-unknown` once, and no later child receives it; CONTROL: a call the child answered returns its answer", () => {
    const f = fixture().open();
    const done = toChild(f.client({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "status", arguments: {} } }))[0]!;
    f.child({ jsonrpc: "2.0", id: done["id"], result: { content: [{ type: "text", text: "answered" }] } });
    f.client({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "pour", arguments: { text: "one" } } });
    const died = toClient(f.down());
    expect(died).toHaveLength(1);
    expect(died[0]).toMatchObject({ jsonrpc: "2.0", id: 6, result: { isError: true } });
    expect(errorText(died[0])).toBe(OUTCOME_UNKNOWN);
    expect(OUTCOME_UNKNOWN).toBe("outcome-unknown: re-read before re-trying");
    const before = f.seen.child.length;
    f.up();
    expect(f.seen.child.slice(before).filter((x) => x["method"] === "tools/call")).toEqual([]);
    // A second death answers nothing more for the call the first one closed.
    f.down();
    expect(f.seen.client.filter((x) => x["id"] === 6)).toHaveLength(1);
    expect(f.seen.client.find((x) => x["id"] === 5)).toMatchObject({ result: { content: [{ text: "answered" }] } });
  });

  test("RED: a call that arrives while no child stands answers `hearth-sleeps` at once and never reaches a later child", () => {
    const f = fixture().open();
    f.down();
    const said = f.client({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "pour", arguments: { text: "two" } } });
    expect(toChild(said)).toEqual([]);
    expect(toClient(said)).toHaveLength(1);
    expect(toClient(said)[0]).toMatchObject({ id: 7, result: { isError: true } });
    expect(String(errorText(toClient(said)[0]))).toMatch(/^hearth-sleeps\b/);
    expect(HEARTH_SLEEPS).toMatch(/^hearth-sleeps\b/);
    const before = f.seen.child.length;
    f.up();
    expect(f.seen.child.slice(before).filter((x) => x["method"] === "tools/call")).toEqual([]);
  });

  test("RED: a request of another method in flight at the death answers a JSON-RPC error naming `outcome-unknown`", () => {
    const f = fixture().open();
    f.client({ jsonrpc: "2.0", id: 8, method: "resources/read", params: { uri: "x:y" } });
    const died = toClient(f.down());
    expect(died).toEqual([{ jsonrpc: "2.0", id: 8, error: { code: -32000, message: OUTCOME_UNKNOWN } }]);
  });
});

describe("seat-lists-from-cache", () => {
  test("RED: with no child standing, `tools/list` and `initialize` answer from the child's cached answers; CONTROL: the standing child's list read the same", () => {
    const f = fixture().open();
    const live = toClient(f.client({ jsonrpc: "2.0", id: 2, method: "tools/list" }))[0]!;
    expect(live).toEqual({ jsonrpc: "2.0", id: 2, result: { tools: [tool("status"), tool("recall")] } });
    f.down();
    const cold = f.client({ jsonrpc: "2.0", id: 3, method: "tools/list" });
    expect(toChild(cold)).toEqual([]);
    expect(toClient(cold)).toEqual([{ ...live, id: 3 }]);
    const init = toClient(f.client({ jsonrpc: "2.0", id: 4, method: "initialize", params: INIT_PARAMS }))[0]!;
    expect(init).toMatchObject({ id: 4, result: { serverInfo: { name: "fixture-surface", version: "7" }, instructions: "read the house", capabilities: { tools: { listChanged: true } } } });
  });

  test("RED: the client's initialize answer carries the child's own answer, with the seat's list_changed vow added", () => {
    const f = fixture().open();
    expect(f.seen.client[0]).toEqual({ jsonrpc: "2.0", id: 1, result: { protocolVersion: "2025-06-18", capabilities: { tools: { listChanged: true } }, serverInfo: { name: "fixture-surface", version: "7" }, instructions: "read the house" } });
  });
});

describe("seat-list-changed-on-new-tools", () => {
  const changed = (frames: readonly IrisFrame[]) => frames.filter((x) => x["method"] === "notifications/tools/list_changed");

  test("RED: a new child with another tool list draws exactly one list_changed, and the cache turns; CONTROL: a mere respawn draws none", () => {
    const f = fixture().open();
    f.down();
    expect(changed(toClient(f.up()))).toEqual([]);
    f.down();
    expect(changed(toClient(f.up(["get", "put", "act"])))).toEqual([{ jsonrpc: "2.0", method: "notifications/tools/list_changed" }]);
    expect((toClient(f.client({ jsonrpc: "2.0", id: 9, method: "tools/list" }))[0]!["result"] as { tools: unknown[] }).tools).toHaveLength(3);
    f.down();
    expect(changed(toClient(f.up()))).toEqual([]);
    expect(changed(f.seen.client)).toHaveLength(1);
  });

  test("RED: a tool whose schema alone moved reads as a new list; CONTROL: the same tools in another order read as the same list", () => {
    const f = fixture(["a", "b"]).open();
    f.down();
    expect(changed(toClient(f.up(["b", "a"])))).toEqual([]);
    f.down();
    // The next child lists `a` under a new description; the test answers for it by hand.
    f.step({ type: "child-up" });
    const init = f.seen.child.filter((x) => x["method"] === "initialize").at(-1)!;
    f.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: init["id"], result: { protocolVersion: "2025-06-18", capabilities: {}, serverInfo: { name: "s", version: "8" } } } });
    const list = f.seen.child.filter((x) => x["method"] === "tools/list").at(-1)!;
    const out = f.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], result: { tools: [{ ...tool("a"), description: "moved" }, tool("b")] } } });
    expect(changed(toClient(out))).toHaveLength(1);
  });

  test("RED: a client that never sent its initialized notice draws no list_changed", () => {
    const f = fixture();
    f.step({ type: "start" }); f.up();
    f.client({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS });
    f.down();
    expect(changed(toClient(f.up(["other"])))).toEqual([]);
  });
});

describe("seat-logs-no-payload", () => {
  test("RED: no log effect carries a byte of any frame: ids, params, results, tool names; CONTROL: the frames themselves carry the marker", () => {
    const MARK = "s3cr3t-payload-marker";
    const f = fixture([`${MARK}-tool`]);
    f.step({ type: "start" }); f.up();
    f.client({ jsonrpc: "2.0", id: `${MARK}-init`, method: "initialize", params: { ...INIT_PARAMS, clientInfo: { name: MARK, version: "1" } } });
    f.client({ jsonrpc: "2.0", method: "notifications/initialized" });
    const call = toChild(f.client({ jsonrpc: "2.0", id: `${MARK}-1`, method: "tools/call", params: { name: `${MARK}-tool`, arguments: { text: MARK } } }))[0]!;
    f.child({ jsonrpc: "2.0", id: call["id"], result: { content: [{ type: "text", text: MARK }] } });
    f.client({ jsonrpc: "2.0", id: `${MARK}-2`, method: "tools/call", params: { name: `${MARK}-tool`, arguments: { text: MARK } } });
    f.client({ jsonrpc: "2.0", id: `${MARK}-3`, method: `${MARK}/method`, params: {} });
    f.down();
    f.client({ jsonrpc: "2.0", id: `${MARK}-4`, method: "tools/call", params: { name: `${MARK}-tool`, arguments: { text: MARK } } });
    f.client(MARK as unknown as IrisFrame);
    f.child([MARK] as unknown as IrisFrame);
    f.up([`${MARK}-tool`, `${MARK}-other`]);
    f.step({ type: "client-closed" });
    const logs = f.seen.effects.filter((e) => e.type === "log");
    expect(logs.length).toBeGreaterThan(4);
    expect(JSON.stringify(logs)).not.toContain(MARK);
    // A log names an event from the seat's own list, and counts; nothing else rides it.
    for (const log of logs) {
      expect(Object.keys(log).sort()).toEqual(["event", "generation", "pending", "type"]);
      expect(typeof (log as { generation: unknown }).generation).toBe("number");
      expect(typeof (log as { pending: unknown }).pending).toBe("number");
    }
    expect(JSON.stringify(f.seen.client)).toContain(MARK);
    expect(JSON.stringify(f.seen.child)).toContain(MARK);
  });
});

describe("the seat keeps the two id spaces apart", () => {
  test("RED: a client id that equals one of the seat's own child-side ids never crosses an answer; a cancel names the child-side id", () => {
    const f = fixture().open();
    const a = toChild(f.client({ jsonrpc: "2.0", id: 0, method: "tools/call", params: { name: "status" } }))[0]!;
    const b = toChild(f.client({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "recall" } }))[0]!;
    expect(a["id"]).not.toBe(b["id"]);
    const cancel = toChild(f.client({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 1, reason: "r" } }));
    expect(cancel).toEqual([{ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: b["id"], reason: "r" } }]);
    expect(toClient(f.child({ jsonrpc: "2.0", id: b["id"], result: { content: [] } }))).toEqual([{ jsonrpc: "2.0", id: 1, result: { content: [] } }]);
    expect(toClient(f.child({ jsonrpc: "2.0", id: a["id"], error: { code: -1, message: "no" } }))).toEqual([{ jsonrpc: "2.0", id: 0, error: { code: -1, message: "no" } }]);
    // An answer naming no request the seat forwarded reaches nobody.
    expect(toClient(f.child({ jsonrpc: "2.0", id: 424242, result: {} }))).toEqual([]);
  });

  test("RED: a request the child sends the client answers back to that child alone, and a dead child's request answers to nobody", () => {
    const f = fixture().open();
    const asked = toClient(f.child({ jsonrpc: "2.0", id: 3, method: "roots/list" }));
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ method: "roots/list" });
    expect(toChild(f.client({ jsonrpc: "2.0", id: asked[0]!["id"], result: { roots: [] } }))).toEqual([{ jsonrpc: "2.0", id: 3, result: { roots: [] } }]);
    const stale = toClient(f.child({ jsonrpc: "2.0", id: 4, method: "roots/list" }))[0]!;
    f.down(); f.up();
    expect(toChild(f.client({ jsonrpc: "2.0", id: stale["id"], result: { roots: [] } }))).toEqual([]);
  });
});

describe("seat-tells-locked-from-down", () => {
  const call = (f: ReturnType<typeof fixture>, id: number) => toChild(f.client({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "status", arguments: {} } }))[0]!;
  const answer = (f: ReturnType<typeof fixture>, rides: IrisFrame, text: string, isError = true) =>
    f.child({ jsonrpc: "2.0", id: rides["id"], result: { content: [{ type: "text", text }], isError } });
  const states = (effects: readonly IrisEffect[]) => effects.flatMap((e) => (e.type === "state" ? [e.state] : []));

  test("RED: a child that stands answers a call `vessel-locked`, and the seat's state reads `locked`, apart from `sleeps`", () => {
    const f = fixture();
    f.step({ type: "start" });
    expect(f.seat.state()).toBe("sleeps");
    f.up();
    f.client({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS });
    expect(f.seat.state()).toBe("standing");
    const out = answer(f, call(f, 2), "vessel-locked: run lares wear");
    expect(states(out)).toEqual(["locked"]);
    expect(f.seat.state()).toBe("locked");
    // The client still reads the surface's own answer, untouched.
    expect(errorText(toClient(out)[0])).toBe("vessel-locked: run lares wear");
    // A second locked answer changes nothing.
    expect(states(answer(f, call(f, 3), `${VESSEL_LOCKED}: again`))).toEqual([]);
  });

  test("RED: the child's fall reads `sleeps`, never `locked`; CONTROL: an ordinary answer after an unlock reads `standing` again", () => {
    const f = fixture().open();
    answer(f, call(f, 2), `${VESSEL_LOCKED}: run lares wear`);
    expect(f.seat.state()).toBe("locked");
    expect(states(f.down())).toEqual(["sleeps"]);
    // A call with no child answers `hearth-sleeps`, the down reading.
    expect(errorText(toClient(f.client({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "status" } }))[0])).toBe(HEARTH_SLEEPS);
    f.up();
    expect(f.seat.state()).toBe("standing");
    answer(f, call(f, 10), `${VESSEL_LOCKED}: run lares wear`);
    expect(f.seat.state()).toBe("locked");
    const open = toClient(answer(f, call(f, 11), "ok", false));
    expect(open).toHaveLength(1);
    expect(f.seat.state()).toBe("standing");
  });

  test("CONTROL: another tool error leaves the state `standing`", () => {
    const f = fixture().open();
    answer(f, call(f, 2), "no such page");
    expect(f.seat.state()).toBe("standing");
  });
});

describe("a call belongs to the child that took it", () => {
  test("RED: a cancel for a call a dead child took reaches no replacement child, and a late answer under that child's id reaches no client; CONTROL: a cancel for a live call reaches its child", () => {
    const f = fixture().open();
    const taken = toChild(f.client({ jsonrpc: "2.0", id: 41, method: "tools/call", params: { name: "pour" } }))[0]!;
    expect(toClient(f.down())).toHaveLength(1);
    f.up();
    // The client cancels the call it already read as outcome-unknown: the new child never hears of it.
    expect(toChild(f.client({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 41 } }))).toEqual([]);
    // An answer under the dead child's id arrives late: the seat already answered that call, once.
    expect(toClient(f.child({ jsonrpc: "2.0", id: taken["id"], result: { content: [{ type: "text", text: "late" }] } }))).toEqual([]);
    expect(f.seen.client.filter((x) => x["id"] === 41)).toHaveLength(1);
    // The same client id, asked again, rides a fresh child-side id that the dead child's never equals.
    const again = toChild(f.client({ jsonrpc: "2.0", id: 41, method: "tools/call", params: { name: "pour" } }))[0]!;
    expect(again["id"]).not.toBe(taken["id"]);
    expect(toChild(f.client({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 41 } }))).toEqual([{ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: again["id"] } }]);
    expect(toClient(f.child({ jsonrpc: "2.0", id: taken["id"], result: {} }))).toEqual([]);
  });

  test("RED: `hearth-sleeps` and `outcome-unknown` each ride a whole tools/call result, `isError: true`, under the caller's exact id, whatever its type", () => {
    for (const id of [0, -7, 3.5, "", "0", "call-x", 9007199254740991]) {
      const f = fixture().open();
      f.client({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "pour" } });
      const unknown = toClient(f.down());
      expect(unknown, String(id)).toEqual([{ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: OUTCOME_UNKNOWN }], isError: true } }]);
      const asleep = toClient(f.client({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "pour" } }));
      expect(asleep, String(id)).toEqual([{ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: HEARTH_SLEEPS }], isError: true } }]);
      for (const frame of [...unknown, ...asleep]) expect("error" in frame).toBe(false);
    }
  });
});


describe("2026 discovery", () => {
  const meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientInfo": { name: "new-client", version: "1" }, "io.modelcontextprotocol/clientCapabilities": {}, extra: "kept" };
  test("a client that discovers and then falls back to initialize still reaches the modern child: each call carries the session's envelope", () => {
    const s = iris();
    s.step({ type: "start" });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "server/discover", params: { _meta: meta } } });
    const discover = toChild(s.step({ type: "child-up" }))[0]!;
    const answer = { resultType: "complete", supportedVersions: ["2026-07-28"], capabilities: { tools: { listChanged: true } } };
    const opened = s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: discover["id"], result: answer } });
    const list = toChild(opened).find(x => x["method"] === "tools/list")!;
    s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], result: { tools: [tool("a")] } } });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "old-road", version: "1" } } } });
    const call = toChild(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "a", arguments: {}, _meta: { progressToken: 7 } } } }))[0]!;
    expect(call).toMatchObject({ method: "tools/call", params: { name: "a", _meta: { progressToken: 7, "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} } } });
  });
  test("holds discovery for the first child, replays it after a fall, and preserves request metadata", () => {
    const s = iris();
    s.step({ type: "start" });
    expect(toClient(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "server/discover", params: { _meta: meta } } }))).toEqual([]);
    const discover = toChild(s.step({ type: "child-up" }))[0]!;
    expect(discover).toMatchObject({ method: "server/discover", params: { _meta: meta } });
    const answer = { resultType: "complete", supportedVersions: ["2026-07-28"], capabilities: { tools: { listChanged: true } }, ttlMs: 17, cacheScope: "private" };
    const opened = s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: discover["id"], result: answer } });
    expect(toClient(opened)[0]).toMatchObject({ id: 1, result: answer });
    const listen = toChild(opened).find(x => x["method"] === "subscriptions/listen")!;
    expect(listen).toMatchObject({ params: { notifications: { toolsListChanged: true } } });
    expect(toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", method: "notifications/subscriptions/acknowledged", params: { _meta: { "io.modelcontextprotocol/subscriptionId": listen["id"] }, notifications: { toolsListChanged: true } } } }))).toEqual([]);
    const list = toChild(opened).find(x => x["method"] === "tools/list")!;
    expect(list).toMatchObject({ method: "tools/list", params: { _meta: meta } });
    s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], result: { tools: [tool("a")] } } });
    expect(toClient(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 2, method: "tools/list", params: { _meta: meta } } }))[0]).toMatchObject({ result: { resultType: "complete", ttlMs: 0, cacheScope: "private", tools: [tool("a")] } });
    const ack = toClient(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 99, method: "subscriptions/listen", params: { notifications: { toolsListChanged: true } } } }));
    expect(ack).toMatchObject([{ method: "notifications/subscriptions/acknowledged", params: { _meta: { "io.modelcontextprotocol/subscriptionId": 99 }, notifications: { toolsListChanged: true } } }]);
    const call = toChild(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "a", _meta: meta } } }))[0]!;
    expect(call).toMatchObject({ params: { _meta: meta } });
    s.step({ type: "child-down" });
    const replay = toChild(s.step({ type: "child-up" }))[0]!;
    expect(replay).toMatchObject({ method: "server/discover", params: { _meta: meta } });
    const replayEffects = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: replay["id"], result: answer } }));
    expect(replayEffects.some(x => x["method"] === "subscriptions/listen")).toBe(true);
    const replayList = replayEffects.find(x => x["method"] === "tools/list")!;
    const changed = toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: replayList["id"], result: { tools: [tool("b")] } } }));
    expect(changed).toContainEqual({ jsonrpc: "2.0", method: "notifications/tools/list_changed", params: { _meta: { "io.modelcontextprotocol/subscriptionId": 99 } } });
  });
  test("answers discovery after a failed first spawn and signals the first catalog without initialized", () => {
    const s = iris(); s.step({ type: "start" }); s.step({ type: "child-down" });
    expect(toClient(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "server/discover", params: { _meta: meta } } }))[0]).toMatchObject({ result: { resultType: "complete", supportedVersions: ["2026-07-28"], capabilities: { tools: { listChanged: true } } } });
    expect(toClient(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 2, method: "tools/list", params: { _meta: meta } } }))[0]).toMatchObject({ error: { message: HEARTH_SLEEPS } });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 99, method: "subscriptions/listen", params: { notifications: { toolsListChanged: true } } } });
    const discover = toChild(s.step({ type: "child-up" }))[0]!;
    const list = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: discover["id"], result: { capabilities: {}, supportedVersions: ["2026-07-28"] } } })).find(x => x["method"] === "tools/list")!;
    expect(toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], result: { tools: [tool("a")] } } }))).toContainEqual({ jsonrpc: "2.0", method: "notifications/tools/list_changed", params: { _meta: { "io.modelcontextprotocol/subscriptionId": 99 } } });
  });
});

describe("discovery fallback and first request", () => {
  const meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientInfo": { name: "caller", version: "1" }, "io.modelcontextprotocol/clientCapabilities": {} };
  test("a legacy child declines discovery, receives initialize, and receives it again after respawn", () => {
    const s = iris(); s.step({ type: "start" });
    s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "server/discover", params: { _meta: meta } } });
    const disc = toChild(s.step({ type: "child-up" }))[0]!;
    const init = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: disc["id"], error: { code: -32601, message: "unknown" } } }))[0]!;
    expect(init).toMatchObject({ method: "initialize", params: { protocolVersion: "2025-06-18", clientInfo: meta["io.modelcontextprotocol/clientInfo"] } });
    const initialized = s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: init["id"], result: { capabilities: {} } } });
    expect(toClient(initialized)[0]).toMatchObject({ id: 1, result: { resultType: "complete", supportedVersions: ["2026-07-28"] } });
    expect(toChild(initialized).map(x => x["method"])).toEqual(["notifications/initialized", "tools/list"]);
    s.step({ type: "child-down" });
    expect(toChild(s.step({ type: "child-up" }))[0]).toMatchObject({ method: "server/discover" });
  });
  test("a modern tools/list without discovery establishes readiness and starts the child", () => {
    const s = iris(); s.step({ type: "start" });
    expect(toClient(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: meta } } }))).toEqual([]);
    const discover = toChild(s.step({ type: "child-up" }))[0]!;
    expect(discover).toMatchObject({ method: "server/discover", params: { _meta: meta } });
    const list = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: discover["id"], result: { supportedVersions: ["2026-07-28"], capabilities: {} } } })).find(x => x["method"] === "tools/list")!;
    expect(toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], result: { tools: [tool("one")] } } }))[0]).toMatchObject({ id: 1, result: { tools: [tool("one")], resultType: "complete", ttlMs: 0, cacheScope: "private" } });
  });
});


test("discovery reaches a child already standing after legacy initialization", () => {
  const f = fixture().open();
  const ask = toChild(f.client({ jsonrpc: "2.0", id: 88, method: "server/discover", params: {} }))[0]!;
  expect(ask).toMatchObject({ method: "server/discover", params: {} });
  const own = { supportedVersions: ["2026-07-28"], capabilities: { tools: { listChanged: false } }, resultType: "complete", ttlMs: 123, cacheScope: "public" };
  expect(toClient(f.child({ jsonrpc: "2.0", id: ask["id"], result: own }))).toEqual([{ jsonrpc: "2.0", id: 88, result: own }]);
});

test("discovery followed by initialize answers both waiting clients", () => {
  const s = iris();
  s.step({ type: "start" });
  s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "server/discover", params: {} } });
  const greeting = toChild(s.step({ type: "child-up" }))[0]!;
  s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 2, method: "initialize", params: INIT_PARAMS } });
  const response = s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: greeting["id"], result: { capabilities: {}, supportedVersions: ["2026-07-28"] } } });
  expect(toClient(response).map(x => x["id"]).sort()).toEqual([1, 2]);
});

test("initialize after answered discovery becomes legacy and both greetings answer after a fall", () => {
  const s = iris(); s.step({ type: "start" });
  s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "server/discover", params: {} } });
  const discover = toChild(s.step({ type: "child-up" }))[0]!;
  const opened = s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: discover["id"], result: { capabilities: {} } } });
  expect(toClient(opened)).toMatchObject([{ id: 1 }]);
  expect(toClient(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 2, method: "initialize", params: INIT_PARAMS } }))).toMatchObject([{ id: 2, result: { protocolVersion: INIT_PARAMS.protocolVersion } }]);
  s.step({ type: "child-down" });
  expect(toClient(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 3, method: "server/discover", params: {} } }))).toMatchObject([{ id: 3 }]);
  expect(toClient(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 4, method: "initialize", params: INIT_PARAMS } }))).toMatchObject([{ id: 4 }]);
  expect(toChild(s.step({ type: "child-up" }))[0]).toMatchObject({ method: "initialize", params: INIT_PARAMS });
});

test("subscriptions filter changes, survive child fall, and end on cancellation while asleep", () => {
  const s = iris(); s.step({ type: "start" });
  s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "server/discover", params: {} } });
  const disc = toChild(s.step({ type: "child-up" }))[0]!;
  const opened = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: disc["id"], result: { capabilities: {} } } }));
  const list = opened.find(x => x["method"] === "tools/list")!;
  s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], result: { tools: [tool("a")] } } });
  for (const [id, enabled] of [[20, true], [21, true], [22, false]] as const) {
    const ack = toClient(s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id, method: "subscriptions/listen", params: { notifications: { toolsListChanged: enabled, promptsListChanged: true } } } }));
    expect(ack).toEqual([{ jsonrpc: "2.0", method: "notifications/subscriptions/acknowledged", params: { _meta: { "io.modelcontextprotocol/subscriptionId": id }, notifications: enabled ? { toolsListChanged: true } : {} } }]);
  }
  s.step({ type: "child-down" });
  s.step({ type: "client-frame", frame: { jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 20 } } });
  const disc2 = toChild(s.step({ type: "child-up" }))[0]!;
  const frames = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: disc2["id"], result: { capabilities: {} } } }));
  const list2 = frames.find(x => x["method"] === "tools/list")!;
  const changed = toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list2["id"], result: { tools: [tool("b")] } } }));
  expect(changed).toEqual([{ jsonrpc: "2.0", method: "notifications/tools/list_changed", params: { _meta: { "io.modelcontextprotocol/subscriptionId": 21 } } }]);
});

test("legacy greeting in flight answers later discovery and both waiters survive a first-child fall", () => {
  const s = iris(); s.step({ type: "start" });
  s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS } });
  const greeting = toChild(s.step({ type: "child-up" }))[0]!;
  s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 2, method: "server/discover", params: {} } });
  const answered = toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: greeting["id"], result: { protocolVersion: "2025-06-18", capabilities: {}, serverInfo: { name: "child", version: "1" } } } }));
  expect(answered.map(x => x["id"]).sort()).toEqual([1, 2]);
  s.step({ type: "child-down" });
  expect(toChild(s.step({ type: "child-up" }))[0]).toMatchObject({ method: "initialize", params: INIT_PARAMS });
  const t = iris(); t.step({ type: "start" });
  t.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 3, method: "server/discover", params: {} } });
  t.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 4, method: "initialize", params: INIT_PARAMS } });
  expect(toClient(t.step({ type: "child-down" })).map(x => x["id"]).sort()).toEqual([3, 4]);
});

test("a modern child list change refreshes the catalog and reaches the subscribed client", () => {
  const s = iris(); s.step({ type: "start" });
  s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "server/discover", params: {} } });
  s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 7, method: "subscriptions/listen", params: { notifications: { toolsListChanged: true } } } });
  const disc = toChild(s.step({ type: "child-up" }))[0]!;
  const frames = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: disc["id"], result: { capabilities: {} } } }));
  const sub = frames.find(x => x["method"] === "subscriptions/listen")!;
  const list = frames.find(x => x["method"] === "tools/list")!;
  s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], result: { tools: [tool("a")] } } });
  const refresh = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", method: "notifications/tools/list_changed", params: { _meta: { "io.modelcontextprotocol/subscriptionId": sub["id"] } } } }))[0]!;
  expect(refresh).toMatchObject({ method: "tools/list" });
  expect(toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: refresh["id"], result: { tools: [tool("b")] } } }))).toEqual([{ jsonrpc: "2.0", method: "notifications/tools/list_changed", params: { _meta: { "io.modelcontextprotocol/subscriptionId": 7 } } }]);
});

test("modern clients receive no tool-change notice without a matching subscription", () => {
  const s = iris(); s.step({ type: "start" });
  s.step({ type: "client-frame", frame: { jsonrpc: "2.0", id: 1, method: "server/discover", params: {} } });
  const disc = toChild(s.step({ type: "child-up" }))[0]!;
  const frames = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: disc["id"], result: { capabilities: {} } } }));
  const list = frames.find(x => x["method"] === "tools/list")!;
  s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], result: { tools: [tool("a")] } } });
  const refresh = toChild(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", method: "notifications/tools/list_changed" } }))[0]!;
  expect(toClient(s.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: refresh["id"], result: { tools: [tool("b")] } } }))).toEqual([]);
});

// iris-lays-the-pour-beside-her-answer: the surface lays the pour as a second content block, and the seat carries it as written.
describe("a second content block", () => {
  test("crosses the seat untouched", () => {
    const f = fixture().open();
    const sent = toChild(f.client({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "status" } }))[0]!;
    const content = [{ type: "text", text: "the answer" }, { type: "text", text: "Iris's ewer pours what moved" }];
    expect(toClient(f.child({ jsonrpc: "2.0", id: sent["id"], result: { content } }))).toEqual([{ jsonrpc: "2.0", id: 9, result: { content } }]);
  });
});

describe("the shelf: a new session reads its doors at once", () => {
  const shelf: IrisShelf = { greeting: { protocolVersion: "2025-06-18", capabilities: {}, serverInfo: { name: "kept", version: "1" } }, discovery: null, tools: ["status", "recall"].map(tool) };
  const hello = (f: ReturnType<typeof fixture>) => {
    f.step({ type: "start" });
    const greeted = toClient(f.client({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS }));
    f.client({ jsonrpc: "2.0", method: "notifications/initialized" });
    return [...greeted, ...toClient(f.client({ jsonrpc: "2.0", id: 2, method: "tools/list" }))];
  };
  const shelves = (effects: readonly IrisEffect[]) => effects.flatMap((e) => (e.type === "shelf" ? [e.shelf] : []));
  const pour = { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "status", arguments: {} } };

  test("greeting and tools answer before any child stands; CONTROL: a seat with no shelf holds both", () => {
    expect(hello(fixture(undefined, shelf))).toMatchObject([{ id: 1, result: { serverInfo: { name: "kept" } } }, { id: 2, result: { tools: [{ name: "status" }, { name: "recall" }] } }]);
    expect(hello(fixture())).toEqual([]);
  });

  test("a child already up when the shelved greeting answers still reads its own handshake", () => {
    const f = fixture(undefined, shelf);
    f.step({ type: "start" }); f.up();
    f.client({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT_PARAMS });
    expect(f.seat.state()).toBe("standing");
  });

  test("a child with other tools draws one notice and one shelf; the same child draws neither again", () => {
    const f = fixture(undefined, shelf);
    hello(f);
    const moved = f.up(["status", "weigh"]);
    expect(toClient(moved)).toEqual([{ jsonrpc: "2.0", method: "notifications/tools/list_changed" }]);
    expect(shelves(moved)).toHaveLength(1);
    const kept = readShelf(JSON.parse(JSON.stringify(shelves(moved)[0])));
    expect(kept?.tools).toMatchObject([{ name: "status" }, { name: "weigh" }]);
    f.down();
    expect(shelves(f.up())).toEqual([]);
    const next = fixture(["status", "weigh"], kept);
    hello(next);
    expect(shelves(next.up())).toEqual([]);
  });

  test("a call made while the first child rises reaches it once it stands; a cancelled one never does", () => {
    const f = fixture(undefined, shelf);
    hello(f);
    expect(toClient(f.client(pour))).toEqual([]);
    f.client({ ...pour, id: 8 });
    f.client({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 8 } });
    expect(toChild(f.up()).filter((x) => x["method"] === "tools/call")).toHaveLength(1);
  });

  test("the first child's fall answers the waiting call `hearth-sleeps`, and later calls never wait", () => {
    const f = fixture(undefined, shelf);
    hello(f);
    f.client(pour);
    expect(errorText(toClient(f.down())[0])).toBe(HEARTH_SLEEPS);
    expect(errorText(toClient(f.client({ ...pour, id: 9 }))[0])).toBe(HEARTH_SLEEPS);
  });

  test("a child whose house sleeps lists wordless tools: the seat keeps the words it holds, and such a shelf reads as none", () => {
    const f = fixture(["status", "recall"], shelf);
    hello(f);
    const asked = toChild(f.step({ type: "child-up" })).find((x) => x["method"] === "initialize")!;
    const wordless = [{ name: "status", description: "", inputSchema: { type: "object" } }];
    const init = toChild(f.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: asked["id"], result: { serverInfo: { name: "kept" } } } }));
    const list = init.find((x) => x["method"] === "tools/list")!;
    const out = f.step({ type: "child-frame", frame: { jsonrpc: "2.0", id: list["id"], result: { tools: wordless } } });
    expect(toClient(out)).toEqual([]);
    expect(f.seat.state()).toBe("standing");
    expect(toClient(f.client({ jsonrpc: "2.0", id: 3, method: "tools/list" }))).toMatchObject([{ result: { tools: [{ name: "status", description: "the status door" }, { name: "recall" }] } }]);
    expect(readShelf({ ...shelf, tools: wordless })).toBeNull();
  });

  test("bytes that hold no whole shelf read as none", () => {
    for (const bad of [null, [], {}, { tools: [] }, { tools: [{ name: "a" }] }, { greeting: {}, tools: [{}] }]) expect(readShelf(bad)).toBeNull();
  });
});
