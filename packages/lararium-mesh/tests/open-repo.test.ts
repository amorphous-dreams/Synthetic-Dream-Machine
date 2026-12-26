import { describe, expect, it } from "vitest";
import { backendOf, openRepo } from "../src/automerge-repo.js";
import type { Repo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";

describe("openRepo", () => {
  it("names each Repo's own backend for a port that serves the same documents", async () => {
    const a = new MemoryBackend(), b = new MemoryBackend();
    const one = openRepo({ backend: a }), two = openRepo({ backend: b });
    expect(backendOf(one)).toBe(a);
    expect(backendOf(two)).toBe(b);
    await Promise.all([one.shutdown(), two.shutdown()]);
  });

  it("refuses a Repo no door opened, by name", () => {
    expect(() => backendOf({} as Repo)).toThrow(/repo-opened-past-its-door/);
  });
});
