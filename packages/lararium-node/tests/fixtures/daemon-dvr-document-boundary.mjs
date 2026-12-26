/**
 * D-VR-C boundary probe: the island owns no document.
 *
 * The fixture stands the island's Repo as the kernel does, from the manifest alone: no store behind it, one crossing,
 * the vessel's Repo its one peer. It reads one ordinary document (O) and writes the daemon document (P, the grant's
 * `wikiUrl`), then reports what its manifest named: the rest grant, and whether any document store or owned scope rode it.
 */
import { parentPort } from "node:worker_threads";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";

const ORDINARY_MARKER = "lar:///ha.ka.ba/dvr-boundary/ordinary";
const PINNED_MARKER = "lar:///ha.ka.ba/dvr-boundary/pinned";

let repo = null;
let wikiUri = null;

function event(payload) {
  parentPort.postMessage({ type: "event", wikiUri, listenable: "daemon:dvr-document-boundary", payload });
}

async function open(msg) {
  wikiUri = msg.wikiUri;
  repo = makeIslandRepo({ docsPort: msg.docsPort });
  try {
    const ordinary = await repo.find(msg.grants.islandUrl);
    const pinned = await repo.find(msg.grants.wikiUrl);
    await pinned.change((doc) => { doc.tiddlers[PINNED_MARKER] = { title: PINNED_MARKER, text: "island-authored" }; });
    event({
      pinnedUrl: pinned.url,
      ordinaryPresent: Boolean(ordinary.doc()?.tiddlers?.[ORDINARY_MARKER]),
      rest: msg.rest ?? null,
      namesStore: "storage" in msg,
      namesOwnedDocument: "ownedDocument" in msg,
    });
    parentPort.postMessage({ type: "ea", wikiUri });
  } catch (error) {
    parentPort.postMessage({ type: "fault", wikiUri, error: String(error) });
  }
}

parentPort.on("message", (msg) => {
  if (!msg) return;
  if (msg.type === "manifest") { void open(msg); return; }
  if (msg.type === "teardown") parentPort.postMessage({ type: "teardown:ack" });
});
