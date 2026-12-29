// A probe of one worker scope: it runs each platform call the browser keeper's graph makes and answers what each did. It
// stands as a SharedWorker (`onconnect`) or as the nested worker that probe asks for.
const said = async (call: () => unknown): Promise<string> => {
  try { await call(); return "works"; } catch (e) { return `${(e as Error).name}: ${(e as Error).message}`; }
};
const idb = (): Promise<void> => new Promise((done, fail) => {
  const open = indexedDB.open("lar-keeper-scope-probe", 1);
  open.onupgradeneeded = () => { open.result.createObjectStore("s"); };
  open.onerror = () => fail(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction("s", "readwrite");
    tx.objectStore("s").put(new Uint8Array([1]), "k");
    tx.oncomplete = () => { open.result.close(); done(); };
    tx.onerror = () => fail(tx.error);
  };
});

async function probe(): Promise<Record<string, string>> {
  return {
    indexedDB: await said(idb),
    webLocks: await said(() => navigator.locks.request("lar-probe", { mode: "exclusive" }, () => undefined)),
    subtleDigest: await said(() => crypto.subtle.digest("SHA-256", new Uint8Array([1]))),
    randomValues: await said(() => crypto.getRandomValues(new Uint8Array(4))),
    fetchSameOrigin: await said(() => fetch(self.location.href)),
    dynamicImport: await said(() => import("../../src/workers/worker-boot.js")),
    // `browser-ward.ts` spawns its per-act ward worker from the keeper's thread.
    nestedWorker: await said(() => new Promise<void>((done, fail) => {
      const nested = new Worker(new URL("./keeper-scope-echo.worker.ts", import.meta.url), { type: "module" });
      nested.onmessage = () => { nested.terminate(); done(); };
      nested.onerror = () => fail(new Error("the nested worker failed to load"));
    })),
    // The keeper's graph names no sync access handle; the reading stands here for the design card.
    syncAccessHandle: typeof (globalThis as { FileSystemFileHandle?: { prototype: object } }).FileSystemFileHandle?.prototype === "object"
      && "createSyncAccessHandle" in (globalThis as unknown as { FileSystemFileHandle: { prototype: object } }).FileSystemFileHandle.prototype ? "exposed" : "absent",
  };
}

self.addEventListener("connect", (event: Event) => {
  const port = (event as MessageEvent).ports[0]!;
  void probe().then((readings) => port.postMessage(readings));
});
