import { runBrowserSovereignWorker, type BrowserIslandScope } from "./browser-sovereign-island-model.js";
import { islandSessionDoor, makeOperatorDaemonBehavior } from "@lararium/keyhive/operator-daemon-behavior";
import { mountProjection } from "@lararium/tw5";
import { HULLS_TS_ONLY } from "@lararium/mesh/flow";
import { freshBasePort } from "@lararium/mesh/sealed-doc-store";
import { islandCustodyWriter } from "@lararium/mesh/capability-record";
import { islandLiveDocDoor } from "@lararium/mesh/sealed-rest";
import { edgeLedgerDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { Repo } from "@automerge/automerge-repo";
import { IndexedDBStorageAdapter } from "@automerge/automerge-repo-storage-indexeddb";
import { shoreStorage } from "@lararium/mesh/prototype-key-shore-door";
import { idbSealedStoreShore, sealedStoreDbName } from "./browser-sealed-store.js";
import { browserVeilArchiveWriters } from "./browser-veil-archive-route.js";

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
// THE CUSTODY WRITE (the node island's `persistVeilArchive`, isomorphic by intent): the key shore rests the face's Archive
// before any wrap it seals can open again, and this island holds no vessel key, so it hands the bytes to the vessel worker,
// whose record answers through the lift's `custodyWrite`. A vessel at its floor seats none and the write refuses by name.
const custodyOnVessel = islandCustodyWriter(port, { idPrefix: `custody-${crypto.randomUUID()}` });
runBrowserSovereignWorker((manifest) => {
  // Same-origin writes are accepted within one custody context: api/pono/session-contract.mem #/the-trust-line.
  const key = manifest.daemonAuth?.atom?.key;
  // THE ISLAND'S REST GRANT (custody follows the keys): the holder's shelves and the face's edge ledger stand beneath the prefix
  // the vessel granted, apart from every document. A manifest granting none stands no rest, and its `sealed-*` verbs refuse.
  const restPrefix = manifest.rest?.type === "idb" ? manifest.rest.prefix : null;
  const ledgerRepo = key && restPrefix ? new Repo({ storage: shoreStorage(new IndexedDBStorageAdapter(`${restPrefix}:island-edge-ledger:${key}`)) }) : null;
  const dyadLedger = key && ledgerRepo ? materializeSharedLarDoc(ledgerRepo, edgeLedgerDocUrl(key), "ledger:edge") : undefined;
  return makeOperatorDaemonBehavior(manifest, {
    // The island reads its signed fleet board through its own Repo; an absent edge reads clear until the signed frontier stands.
    readDyadFromBoard: true,
    ...(dyadLedger ? { dyadLedger } : {}),
    ...(ledgerRepo ? { restDyadLedger: () => ledgerRepo.flush() } : {}),
    // THE SEALED STORE'S REST (sealed-store#/the-store): the content-key holder stands beside this island's Keyhive
    // identities, over IndexedDB shelves of its own, and its roll takes this island's seat rolls.
    ...(key && restPrefix ? { sealedStore: idbSealedStoreShore(sealedStoreDbName(restPrefix, key)) } : {}),
    sessionProof: sessionsOnVessel,
    // THE DOCUMENT STORE'S DOOR (sealed-store#/owed): the vessel worker's Repo seals each save through the holder here,
    // under the ask its book holds for the session that booked the change, and opens each value it hydrates.
    docStoreDoor: docStorePort,
    freshBase: freshBasePort(liveOnVessel),
    // A BROWSER VESSEL RESTS THE WORN FACE'S ARCHIVE ALONE, and says so before any export: the writer and the floor's routing
    // word read one predicate (`browser-veil-archive-route.ts`), so a sibling's light mints no card no row keeps.
    ...browserVeilArchiveWriters(manifest.daemonAuth?.personaGroupId, (bytes, face) => custodyOnVessel("veil", bytes, face)),
    // ONE SEED SITE: `makeDaemonBehavior` runs the cap-gated `seedDaemonProtocol` in onEa, so the daemon
    // protocol seed (Ui+Persona+Circle+Flow) stands identically on either boot. This ts-only browser vessel
    // passes HULLS_TS_ONLY → it seeds crystal alone, and its onBoot carries the projection mount.
    onBoot: (ctx) => mountProjection(ctx),
    runnableHulls: HULLS_TS_ONLY,
  });
}, scope, { caps: { receipt: true } });
}
