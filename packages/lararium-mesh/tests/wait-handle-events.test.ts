import { expect, test } from "vitest";
import { resolveBootDoc, isStillJoining } from "../src/boot-resolver.js";
test("a shared unavailable observation returns typed pending with a live later-ready subscription", async () => {
  let see = (_state: any) => {};
  const q = { subscribe: (f: typeof see) => { see = f; return () => {}; }, peek: () => ({ state: "loading" }), whenReady: () => new Promise<any>(() => {}) };
  const read = resolveBootDoc({ findWithProgress: () => q } as any, "automerge:real" as any, { tideline: "mesh-shared", label: "canon" });
  see({ state: "unavailable" });
  const pending = await read;
  expect(isStillJoining(pending)).toBe(true);
  expect("waitedMs" in pending).toBe(false);
});
