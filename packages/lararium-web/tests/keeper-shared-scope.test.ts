/**
 * keeper-shared-scope — EVERY PLATFORM CALL THE KEEPER MAKES, run inside a real SharedWorker.
 *
 * The keeper's graph (from `keeper.worker.ts` down) holds its records in IndexedDB under Web Locks, digests with SubtleCrypto,
 * reads its bundle by fetch, imports its chain dynamically, and spawns one ward worker per ward act. A scope that refuses one of
 * these breaks the act that needs it.
 */
import { expect, test } from "vitest";

test("a SharedWorker runs every platform call the keeper's graph makes", async () => {
  const shared = new SharedWorker(new URL("./fixtures/keeper-scope-probe.worker.ts", import.meta.url), { type: "module" });
  const readings = await new Promise<Record<string, string>>((done, fail) => {
    shared.port.onmessage = (e) => done(e.data as Record<string, string>);
    shared.addEventListener("error", () => fail(new Error("the probe worker failed to load")));
    shared.port.start();
  });
  const { syncAccessHandle, ...calls } = readings;
  console.log(`[keeper-shared-scope] ${navigator.userAgent.match(/(Firefox|Chrome|Version)\/[\d.]+/)?.[0]} ${JSON.stringify(readings)}`);
  expect(syncAccessHandle).toBe("absent");
  expect(calls).toEqual({ indexedDB: "works", webLocks: "works", subtleDigest: "works", randomValues: "works", fetchSameOrigin: "works", dynamicImport: "works", nestedWorker: "works" });
});
