/**
 * A production-boundary probe for the daemon VM's Repo persistence fork.
 *
 * It uses the same Node worker_threads + Automerge Repo + MessageChannel shape as the daemon island,
 * but replaces TW5/keyhive behavior with a tiny observation: report whether a named tiddler is present
 * after the worker Repo resolves the daemon document. The companion `-nosync` fixture deliberately
 * removes the relay peer, so a successful read can only come from the island's own persisted Repo.
 */
import { parentPort } from "node:worker_threads";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";

const MARKER = "lar:///ha.ka.ba/daemon-replay-probe/marker";
let repo = null;
let wikiUri = null;

function event(present) {
  parentPort.postMessage({
    type: "event",
    wikiUri,
    listenable: "daemon:replay-probe",
    payload: { present, sync: true },
  });
}

async function open(msg) {
  wikiUri = msg.wikiUri;
  repo = makeIslandRepo({ docsPort: msg.docsPort });
  try {
    const handle = await repo.find(msg.grants.wikiUrl);
    const report = () => event(Boolean(handle.doc()?.tiddlers?.[MARKER]));
    handle.on("change", report);
    report();
    parentPort.postMessage({ type: "ea", wikiUri });
  } catch (error) {
    parentPort.postMessage({ type: "fault", wikiUri, error: String(error) });
  }
}

parentPort.on("message", (msg) => {
  if (!msg) return;
  if (msg.type === "manifest") { void open(msg); return; }
  if (msg.type === "teardown") {
    void (async () => {
      try { await repo?.flush(); } catch { /* the probe's refusal is already visible */ }
      parentPort.postMessage({ type: "teardown:ack" });
    })();
  }
});
