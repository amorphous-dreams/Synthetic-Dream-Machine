import { runBrowserSovereignWorker, type BrowserIslandScope } from "./browser-sovereign-island-model.js";
import { islandSessionDoor, makeOperatorDaemonBehavior } from "@lararium/keyhive/operator-daemon-behavior";
import { mountProjection } from "@lararium/tw5";
import { HULLS_TS_ONLY } from "@lararium/mesh/flow";
import { freshBasePort } from "@lararium/mesh/sealed-doc-store";
import { islandDyadAsker, islandPluginsAsker, islandReceiptAsker } from "@lararium/mesh/capability-record";
import { islandLiveDocDoor, vesselRestAsker } from "@lararium/mesh/sealed-rest";
import { faceRealmsOfLabels, type FaceLabel } from "@lararium/mesh/face-label";
import { readBrowserFaceLabels } from "./browser-face-labels.js";
import { idbSealedStoreShore, sealedStoreDbName } from "./browser-sealed-store.js";
import { browserRoutesVeilArchive } from "./browser-veil-archive-route.js";

// The daemon INHERITS the wiki render cap (hasProjection). Mount its projection DORMANT at island-boot —
// exactly as a pool wiki mounts its camera — so summoning the daemon is a pure active-surface gate flip,
// never a worker re-manifest (the HA·BA braid: mount-then-flip, fully live, uniform across surfaces). The
// frames ride onFrame to the boot; the boot's active-surface gate decides whether they paint #projection.
export function startIsland(scope?: BrowserIslandScope): void {
// THE SESSION SIGN DOOR: this island holds no session key. It names the invocation a session placed, and the vessel
// worker answers through its capability record's `sessionSign`, which the lift seats on unlock and the lock takes back
// (`browser-island-caps.ts`). A vessel at its floor answers `signer-unavailable`, and every mint here refuses by it.
const port = scope
  ? { post: (msg: unknown) => scope.post(msg as never), listen: (cb: (msg: unknown) => void) => scope.listen(cb) }
  : { post: (msg: unknown) => self.postMessage(msg), listen: (cb: (msg: unknown) => void) => self.addEventListener("message", (e: MessageEvent) => cb(e.data)) };
const sessionsOnVessel = islandSessionDoor(port, { idPrefix: `session-sign-${crypto.randomUUID()}` });
// THE FRESH BASE (sealed-store#/owed, T6): a from-now admission cuts its fresh base off the bag's live document, which
// this island asks of the vessel worker across the document store's door, as the node's island does.
const docStorePort = { post: port.post, listen: (cb: (msg: unknown) => void) => { port.listen(cb); return () => {}; } };
const liveOnVessel = islandLiveDocDoor(docStorePort, { idPrefix: `docstore-live-${crypto.randomUUID()}` });
// THE VEIL ARCHIVE RESTS HERE (custody follows the keys, the node island's law, isomorphic by intent): the key shore rests the
// worn face's Archive at this island's own rest grant, sealed under the key that face's atom derives here, before any wrap it
// seals can open again. No Archive crosses to the vessel worker and none crosses back.
// THE DYAD ASK (the node island's `vesselDyadAsker`, isomorphic by intent): the vessel worker keeps the face's edge ledger in its
// own Repo and folds the fleet board into it, so this island keeps no ledger and asks the vessel for each device's standing
// through its capability record's `dyad` member.
const dyadOnVessel = islandDyadAsker(port, { idPrefix: `dyad-${crypto.randomUUID()}` });
// THE RECEIPT CAPABILITY (the node island's `vesselReceiptAsker`, isomorphic by intent): this island's Repo keeps no store for
// a slot document it mints, so each binding mint asks the vessel worker for a durability receipt and records its binding only
// on that acknowledgment. Without it a face's draft and personal documents lived in this island's memory alone, and the first
// plain reload after a fleet join found their bindings naming documents no store held.
const receiptFromVessel = islandReceiptAsker(port, { idPrefix: `receipt-${crypto.randomUUID()}` });
const pluginsOnVessel = islandPluginsAsker(port, { idPrefix: `plugins-${crypto.randomUUID()}` });
// THE VESSEL'S MAP, ASKED BEFORE A VISIT OPENS A DOCUMENT (the node island's `mapAtVessel`): does the vessel worker's own map name
// it, sealed or clear (`restsNamed`)? A visit to another lit face's named wiki opens its working layer only where the map names it.
const mapAtVessel = vesselRestAsker(docStorePort, { idPrefix: `visit-map-${crypto.randomUUID()}`, reads: "named" });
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
  // Same-origin writes are accepted within one custody context: api/pono/session-contract.mem #/the-trust-line.
  const key = manifest.daemonAuth?.atom?.key;
  // THE ISLAND'S REST GRANT (custody follows the keys): the holder's shelves stand beneath the prefix the vessel granted,
  // apart from every document. A manifest granting none stands no rest, and its `sealed-*` verbs refuse.
  const restPrefix = manifest.rest?.type === "idb" ? manifest.rest.prefix : null;
  return makeOperatorDaemonBehavior(manifest, {
    // The vessel answers each gate's dyad ask off the fleet board it folds; the island reads no edge ledger of its own.
    dyadReading: dyadOnVessel,
    askReceipt: receiptFromVessel,
    recipePlugins: pluginsOnVessel,
    restsAtVessel: mapAtVessel,
    faceRealms: (faces) => { rereadLabels(); return faceRealmsOfLabels(labels, faces); },
    // THE SEALED STORE'S REST (sealed-store#/the-store): the content-key holder stands beside this island's Keyhive
    // identities, over IndexedDB shelves of its own, and its roll takes this island's seat rolls.
    ...(key && restPrefix ? { sealedStore: idbSealedStoreShore(sealedStoreDbName(restPrefix, key)) } : {}),
    sessionProof: sessionsOnVessel,
    // THE DOCUMENT STORE'S DOOR (sealed-store#/owed): the vessel worker's Repo seals each save through the holder here,
    // under the ask its book holds for the session that booked the change, and opens each value it hydrates.
    docStoreDoor: docStorePort,
    freshBase: freshBasePort(liveOnVessel),
    // A BROWSER ISLAND RESTS THE WORN FACE'S ARCHIVE ALONE (its rest stands per worn atom), and says so before any export
    // (`browser-veil-archive-route.ts`), so a sibling's light mints no card no rest keeps.
    routesVeilArchive: browserRoutesVeilArchive(manifest.daemonAuth?.personaGroupId),
    // ONE SEED SITE: `makeDaemonBehavior` runs the cap-gated `seedDaemonProtocol` in onEa, so the daemon
    // protocol seed (Ui+Persona+Circle+Flow) stands identically on either boot. This ts-only browser vessel
    // passes HULLS_TS_ONLY → it seeds crystal alone, and its onBoot carries the projection mount.
    onBoot: (ctx) => mountProjection(ctx),
    runnableHulls: HULLS_TS_ONLY,
  });
}, scope, { caps: { receipt: true } });
}
