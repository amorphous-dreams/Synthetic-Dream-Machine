/**
 * vessel-host-late-keeper — A TAB WHOSE FACE STANDS OPEN ASKS NOTHING, HOWEVER LATE THE KEEPER SPEAKS
 * (lar:///ha.ka.ba/memory/rulings/a-reloaded-tab-keeps-its-open-face). One tab takes the vessel over from another: its fresh host dials
 * the keeper that holds the open face, and the keeper's words reach that host late.
 *
 *   LK1 RED the tab that opened the face comes back unasked. CONTROL: a tab the keeper never met gets asked once.
 */
import { afterEach, expect, test } from "vitest";
import { boundFace, fakeVessel, hostOver, nameFaces, until } from "./vessel-host.rig.js";

const workers: Worker[] = [];
afterEach(() => { for (const w of workers.splice(0)) w.terminate(); });

/** A port to the keeper whose every word back arrives `late` milliseconds after the keeper said it. */
function dial(keeper: Worker, late = 0): MessagePort {
  const near = new MessageChannel(), far = new MessageChannel();
  keeper.postMessage({ t: "vessel" }, [far.port2]);
  near.port2.onmessage = (e) => far.port1.postMessage(e.data, [...e.ports]);
  far.port1.onmessage = (e) => { const ports = [...e.ports]; setTimeout(() => near.port2.postMessage(e.data, ports), late); };
  return near.port1;
}
/** A house in a vessel worker of its own: one test page never ends, so each asks for locks under names of its own. */
const house = (idbName: string, keeper: MessagePort) => {
  const own = crypto.randomUUID();
  return hostOver(idbName, fakeVessel(), { keeper: Promise.resolve(keeper), locks: { request: (name: string, ...rest: [never]) => navigator.locks.request(`${own}:${name}`, ...rest) } });
};

test("LK1 RED a tab that opened the face takes the vessel over unasked while the keeper answers late — CONTROL a new tab gets asked", async () => {
  const idbName = `host-late-${crypto.randomUUID()}`, face = await boundFace(idbName);
  await nameFaces(idbName, [face]);
  const worker = new Worker(new URL("./fixtures/keeper-stand-in-roots.worker.ts", import.meta.url), { type: "module" });
  workers.push(worker);
  const first = house(idbName, dial(worker))({ face, hello: { tabSession: "the same tab" } });
  await until("the tab opens its face", first.admitted);
  expect(first.asks()).toHaveLength(1);

  const again = house(idbName, dial(worker, 300))({ face, hello: { tabSession: "the same tab" } });
  await until("the tab stands on its own vessel", again.admitted);
  expect(again.asks(), "its face stood open at the keeper").toEqual([]);

  const stranger = house(idbName, dial(worker, 300))({ face, hello: { tabSession: "another tab" } });
  await until("the new tab stands", stranger.admitted);
  expect(stranger.asks()).toHaveLength(1);
});
