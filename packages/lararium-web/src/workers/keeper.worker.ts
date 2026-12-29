// The keeper worker's entry (lar:///ha.ka.ba/lararium/browser/browser-custody): the browser's keeper stands here, beside the
// vessel worker and never nested in it, so the store's keys outlive a vessel worker the page rebuilds. The page builds it where
// the browser offers no SharedWorker; its life ends with the page's. The serve loop stands in `keeper-doors.ts`.
import { registerWorkerErrorRelay } from "./worker-boot.js";
import { standKeeperDoors } from "./keeper-doors.js";

registerWorkerErrorRelay("keeper-worker");

const attach = standKeeperDoors();
attach(self);
