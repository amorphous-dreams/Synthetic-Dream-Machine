// The shared keeper's entry (lar:///ha.ka.ba/lararium/browser/browser-custody): one keeper per origin, each tab at its own
// connect port, so the store's keys outlive the tab that built the keeper for as long as another tab stays connected. The
// thread ends once its last tab closes: a warm hearth, never a store. The serve loop stands in `keeper-doors.ts`.
import { registerWorkerErrorRelay } from "./worker-boot.js";
import { standKeeperDoors } from "./keeper-doors.js";
import { pageWards } from "@lararium/browser/page-ward";

registerWorkerErrorRelay("keeper-shared-worker");

// Chromium offers a shared worker no `Worker`, so each ward act's worker starts through a page that stands here.
const wards = pageWards(navigator.locks);
const attach = standKeeperDoors({ spawnWard: wards.spawn });
self.addEventListener("connect", (event: Event) => {
  const port = (event as MessageEvent).ports[0];
  if (!port) return;
  wards.attach(port);
  attach(port);
  port.start();
});
