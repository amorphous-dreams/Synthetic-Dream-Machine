/* SharedWorker: one instance serves every tab of the origin. Invariants:
 *   - instanceId is minted once, from crypto.getRandomValues, when the script first runs;
 *   - the instance holds the Web Lock "probe-instance-<instanceId>" for the rest of its life, so a page that saw this
 *     instance learns of its end by acquiring that lock (the browser grants it once the instance's agent ends);
 *   - ownerEpoch is an IndexedDB counter this worker increments once, while holding the Web Lock
 *     "probe-owner-lifetime" for the rest of its life; a new instance cannot count until the prior holder releases it.
 *     A reply carries the epoch record as it stands (`epochState` pending|counted|refused); `epoch` holds until it
 *     leaves pending, so a page compares records and never times the count;
 *   - `ticks` counts setInterval firings: testimony of how long this worker ran unfrozen, read by a person, never
 *     deciding anything (PACING kept: it ends nothing and gates nothing);
 *   - `events` holds a sequence-numbered log posted by pages. */
"use strict";
importScripts("worker-common.js");
const instanceId = PCHex(crypto.getRandomValues(new Uint8Array(8)));
let ticks = 0, connects = 0, open = 0, seq = 0;
const events = [];
// clockless: T — the worker's own tick counts as testimony a person reads; it ends and gates nothing.
setInterval(() => { ticks++; }, 1000);
let lastBroadcast = null;
const broadcastWaiters = new Map();
try {
  const bc = new BroadcastChannel("probe-bc");
  bc.onmessage = (e) => { lastBroadcast = e.data; const w = broadcastWaiters.get(e.data); if (w) { broadcastWaiters.delete(e.data); w.forEach((f) => f()); } };
} catch (e) { lastBroadcast = "BroadcastChannel refused: " + e.name; }

const instanceHeld = new Promise((resolve) => {
  navigator.locks.request("probe-instance-" + instanceId, () => { resolve(true); return new Promise(() => {}); })
    .catch((e) => resolve(e.name + ": " + e.message));
});

let epoch = null, epochError = null, epochState = "pending";
const epochReady = new Promise((resolve) => {
  navigator.locks.request("probe-owner-lifetime", async () => {
    try { epoch = (await PC.bumpCounter("owner-epoch")).evidence.value; epochState = "counted"; } catch (e) { epochError = e.name + ": " + e.message; epochState = "refused"; }
    resolve(epoch);
    await new Promise(() => {}); // the lock lasts as long as this worker
  }).catch((e) => { epochError = e.name + ": " + e.message; epochState = "refused"; resolve(null); });
});
const epochRecord = () => ({ ownerEpoch: epoch, epochState, epochError });

self.onconnect = (ev) => {
  const port = ev.ports[0]; connects++; open++;
  port.onmessage = async (e) => {
    const m = e.data;
    const reply = (o) => port.postMessage({ id: m.id, ...o });
    const held = await instanceHeld;
    switch (m.cmd) {
      case "ping": return reply({ ok: true, instanceId, instanceLock: held, ...epochRecord(), connectedPorts: open, connects, ticks, scope: "SharedWorkerGlobalScope" in self });
      case "epoch": await epochReady; return reply({ ok: true, instanceId, ...epochRecord() });
      case "echo": return reply({ ok: true, nonce: m.nonce, instanceId, ...epochRecord(), ticks });
      // The reply posts before close: postMessage queues it on the page's port, which close() leaves alone.
      case "kill": reply({ ok: true, instanceId }); self.close(); return;
      case "bye": open = Math.max(0, open - 1); return reply({ ok: true });
      case "back": open++; return reply({ ok: true });
      case "event": events.push({ seq: ++seq, tab: m.tab, name: m.name, detail: m.detail ?? null }); return reply({ ok: true, seq });
      case "lifecycle": return reply({ ok: true, instanceId, ...epochRecord(), connectedPorts: open, connects, ticks, events });
      case "chain": m.toD.postMessage({ cmd: "adopt", port: m.pagePort }, [m.pagePort]); return reply({ ok: true });
      case "broadcastSeen": return reply({ ok: true, last: lastBroadcast });
      // Holds until this worker's channel carries the token (or already did); the page names the wait for a person to end.
      case "awaitBroadcast":
        if (lastBroadcast !== m.token) await new Promise((res) => { const w = broadcastWaiters.get(m.token) ?? []; w.push(res); broadcastWaiters.set(m.token, w); });
        return reply({ ok: true, last: lastBroadcast });
      default: return reply(await PCRun(m.cmd, m.args));
    }
  };
  port.start?.();
};
