/** two-faces-wiki.worker — the page's wiki worker body (lararium-web `workers/wiki.worker.ts`) as the test runner serves it. */
import "./two-faces-daemon-shim.js";
import { answerOpfsRelease } from "../../src/opfs-hold.js";

answerOpfsRelease(self as unknown as Parameters<typeof answerOpfsRelease>[0]);
void (async () => {
  (await import("@lararium/keyhive")).ensureKeyhiveWasm();
  await import("../../src/browser-wiki-worker.js");
})().catch((e: unknown) => self.postMessage({ __laresC4BootTrace: "wiki:startup-error", detail: e instanceof Error ? e.stack ?? e.message : String(e) }));
