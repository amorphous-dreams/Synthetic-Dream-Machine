import { beforeEach, describe, expect, test, vi } from "vitest";
const fake = vi.hoisted(() => ({ run: vi.fn(), list: vi.fn(), apply: vi.fn(), emit: vi.fn() }));
vi.mock("../src/env.js", () => ({ vesselDid: async () => "did:test" }));
vi.mock("../src/verb-call.js", () => ({ runVerb: fake.run }));
vi.mock("../src/render.js", () => ({ wantsJson: () => true, emit: fake.emit }));
vi.mock("../src/shore-core.js", async (orig) => ({ isShoreIsland: (await orig<typeof import("../src/shore-core.js")>()).isShoreIsland, askShore: vi.fn(), askIsland: fake.apply, readShoreList: fake.list }));
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { cmdShoreSettlement } from "../src/commands/shore-settlement.js";
import type { ParsedArgs } from "../src/parse-args.js";
const entry = { island: "wiki:works", bagId: "work", uri: "lar:///ha.ka.ba/probe/a", path: "/a", base: { observed: "h" }, settlement: { reason: "deletion-unobserved" } };
const args = (yes = true) => ({ positional: ["settle"], options: { settle: "unobserved" }, flags: { yes, json: true } }) as unknown as ParsedArgs;
const done = (output: Record<string, unknown>) => ({ status: "done", requestId: "r", results: { [VERB_RESULT_KEY]: { ok: true, output } } });
beforeEach(() => vi.resetAllMocks());
describe("the keeper's command journals through the real receipt reader before acting", () => {
  test("one yes journals all evidence, applies, records the result and skips it on retry", async () => {
    let text: string | undefined, revision = 0;
    fake.run.mockImplementation(async (verb, a) => {
      if (verb === "tiddler-get") return done({ tiddler: text ? { fields: { text }, hash: `sha256-${revision}` } : null });
      expect(verb).toBe("tiddler-put");
      if (text) expect(a.base).toBe(`sha256-${revision}`); else expect(a.create).toBe(true);
      text = a.text; revision++;
      return done({ decision: "put" });
    });
    fake.list.mockResolvedValueOnce({ ok: true, pending: [entry] }).mockResolvedValue({ ok: true, pending: [] });
    fake.apply.mockImplementation(async () => {
      expect(JSON.parse(text!).runs[0].entries[0]).toMatchObject({ ...entry, status: "applying" });
      return { ok: true };
    });
    expect(await cmdShoreSettlement(args())).toBe(0);
    expect(JSON.parse(text!).runs[0].entries[0].status).toBe("applied");
    expect(JSON.parse(text!).runs[0].words).toBe("settle=unobserved yes=true");
    expect(await cmdShoreSettlement(args())).toBe(0);
    expect(fake.apply).toHaveBeenCalledTimes(1);
    expect(fake.emit.mock.calls.at(-1)?.[1].data).toMatchObject({ band: "standing", pending: 0 });
  });
  test("an unsealed approval and missing confirmation each open no removal door", async () => {
    fake.run.mockResolvedValueOnce(done({ tiddler: null })).mockResolvedValueOnce({ ...done({ decision: "put" }), rest: { band: "owed", documents: [{ documentId: "doc", refusal: "unsealed" }] } });
    fake.list.mockResolvedValue({ ok: true, pending: [entry] });
    expect(await cmdShoreSettlement(args())).toBe(4);
    expect(fake.apply).not.toHaveBeenCalled();
    fake.run.mockResolvedValue(done({ tiddler: null }));
    expect(await cmdShoreSettlement(args(false))).toBe(2);
    expect(fake.apply).not.toHaveBeenCalled();
  });
  test("unobserved entries without testimony stand pending with a reason and write no journal", async () => {
    fake.run.mockResolvedValue(done({ tiddler: null }));
    fake.list.mockResolvedValue({ ok: true, pending: [entry] });
    const plain = { ...args(), options: {} };
    expect(await cmdShoreSettlement(plain)).toBe(0);
    expect(fake.run).toHaveBeenCalledTimes(1);
    expect(fake.apply).not.toHaveBeenCalled();
    expect(fake.emit.mock.calls.at(-1)?.[1].data).toMatchObject({ band: "standing", pending: 1 });
    expect(fake.emit.mock.calls.at(-1)?.[1].data.preview.join("\n")).toContain("deletion-unobserved");
  });
});
