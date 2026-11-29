/**
 * edge-cosign-act-cid — `lares edge cosign` takes the act id as `act-cid=`; a bare `act=` names no param there, so it refuses
 * by name with the act-cid cure before the store door, never falling silently to the read.
 */
import { describe, expect, test, vi } from "vitest";
import { cmdEdge } from "../src/commands/edge.js";
import type { ParsedArgs } from "../src/parse-args.js";

const run = (options: Record<string, string>): ParsedArgs =>
  ({ command: "edge", positional: ["cosign", "{}"], options, flags: { json: true } } as unknown as ParsedArgs);

describe("edge cosign reads its act id from act-cid=", () => {
  test("RED: a bare act= refuses naming act-cid=, before the store door", async () => {
    const said: string[] = [];
    const out = vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => { said.push(String(chunk)); return true; });
    try {
      const code = await cmdEdge(run({ act: "bafyact" }));
      expect(code).not.toBe(0);
      expect(JSON.parse(said.join(""))).toMatchObject({ ok: false, error: { code: "usage", message: expect.stringMatching(/act-cid=bafyact/) } });
    } finally {
      out.mockRestore();
    }
  });
});
