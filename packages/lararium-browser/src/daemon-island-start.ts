import { runBrowserSovereignWorker, type BrowserIslandScope } from "./browser-sovereign-island-model.js";
import { makeOperatorDaemonBehavior } from "@lararium/keyhive/operator-daemon-behavior";
import { HULLS_TS_ONLY } from "@lararium/mesh/flow";
import { islandDyadAsker, islandPluginsAsker } from "@lararium/mesh/capability-record";
import { faceRealmsOfLabels, type FaceLabel } from "@lararium/mesh/face-label";
import { readBrowserFaceLabels } from "./browser-face-labels.js";

// The daemon island renders no page, as a pool wiki island renders none (`browserWikiIslandOnBoot`, @lararium/tw5): the page
// boots its own engine over a real document and reads no `lar:frame`, and a worker's fake document carries no DOM for
// page-chrome widgets. The inherited render cap (hasProjection) stands inert with no onBoot.
export function startIsland(scope?: BrowserIslandScope): void {
const port = scope
  ? { post: (msg: unknown) => scope.post(msg as never), listen: (cb: (msg: unknown) => void) => scope.listen(cb) }
  : { post: (msg: unknown) => self.postMessage(msg), listen: (cb: (msg: unknown) => void) => self.addEventListener("message", (e: MessageEvent) => cb(e.data)) };
const dyadOnVessel = islandDyadAsker(port, { idPrefix: `dyad-${crypto.randomUUID()}` });
const pluginsOnVessel = islandPluginsAsker(port, { idPrefix: `plugins-${crypto.randomUUID()}` });
// THE FACES' REALMS, off the label shelf this origin's OPFS keeps (`browser-face-labels`), decided as the node decides them
// (`faceRealmsOfLabels`): each call reads the shelf as last read and asks it again, so a label a boot writes reaches the next call.
let labels: readonly FaceLabel[] = [];
let rereading = false;
const rereadLabels = (): void => {
  if (rereading) return;
  rereading = true;
  void readBrowserFaceLabels().then((read) => { labels = read; }, () => {}).finally(() => { rereading = false; });
};
rereadLabels();
runBrowserSovereignWorker((manifest) => {
  const extra = {
    hivePort: (manifest as typeof manifest & { hivePort: MessagePort }).hivePort,
    // The vessel answers each gate's dyad ask off the fleet board it folds; the island reads no edge ledger of its own.
    dyadReading: dyadOnVessel,
    recipePlugins: pluginsOnVessel,
    faceRealms: (faces: Parameters<typeof faceRealmsOfLabels>[1]) => { rereadLabels(); return faceRealmsOfLabels(labels, faces); },
    // ONE SEED SITE: `makeDaemonBehavior` runs the cap-gated `seedDaemonProtocol` in onEa, so the daemon
    // protocol seed (Ui+Persona+Circle+Flow) stands identically on either boot. This ts-only browser vessel
    // passes HULLS_TS_ONLY → it seeds crystal alone, and it mounts no story camera.
    runnableHulls: HULLS_TS_ONLY,
  };
  return makeOperatorDaemonBehavior(manifest, extra);
}, scope);
}
