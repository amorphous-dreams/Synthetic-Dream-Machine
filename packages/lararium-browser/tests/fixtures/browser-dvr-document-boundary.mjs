// D-VR-C boundary probe, browser: the island owns no document. It stands its Repo as the kernel does, store-less over the
// one crossing, reads O, writes P (the grant's `wikiUrl`), and reports what its manifest named.
import { Repo } from "@automerge/automerge-repo";
import { MessageChannelNetworkAdapter } from "@automerge/automerge-repo-network-messagechannel";

const O_MARK = "lar:///ha.ka.ba/dvr-browser/ordinary";
const P_MARK = "lar:///ha.ka.ba/dvr-browser/pinned";
let primary = null;
let wikiUri = "";

const emit = (payload) => self.postMessage({ type: "event", wikiUri, listenable: "dvr:browser", payload });

self.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg) return;
  if (msg.type === "manifest") {
    wikiUri = msg.wikiUri;
    primary = new Repo({ network: [new MessageChannelNetworkAdapter(msg.syncPort)] });
    void (async () => {
      const ordinary = await primary.find(msg.grants.islandUrl);
      const daemon = await primary.find(msg.grants.wikiUrl);
      daemon.change((doc) => { doc.tiddlers[P_MARK] = { title: P_MARK, text: "island-authored" }; });
      emit({
        pinnedUrl: daemon.url,
        ordinaryPresent: Boolean(ordinary.doc()?.tiddlers?.[O_MARK]),
        rest: msg.rest ?? null,
        namesStore: "storage" in msg,
        namesOwnedDocument: "ownedDocument" in msg,
      });
      self.postMessage({ type: "ea", wikiUri });
    })().catch((error) => self.postMessage({ type: "fault", wikiUri, error: String(error) }));
    return;
  }
  if (msg.type === "teardown") self.postMessage({ type: "teardown:ack" });
});
self.postMessage({ type: "ready" });
