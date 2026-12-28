// The shared keeper's entry (lar:///ha.ka.ba/lararium/browser/browser-custody): one keeper per origin, each tab at its own
// connect port, so the store's keys outlive the tab that built the keeper for as long as another tab stays connected. The
// thread ends once its last tab closes: a warm hearth, never a store. The serve loop stands in `keeper-doors.ts`.
import { registerWorkerErrorRelay } from "./worker-boot.js";
import { standKeeperDoors } from "./keeper-doors.js";

registerWorkerErrorRelay("keeper-shared-worker");

const attach = standKeeperDoors();
self.addEventListener("connect", (event: Event) => {
  const port = (event as MessageEvent).ports[0];
  if (!port) return;
  attach(port);
  port.start();
});
