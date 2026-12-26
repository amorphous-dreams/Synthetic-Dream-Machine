/** One vessel as its own worker, over IndexedDB and message ports. A terminated worker leaves what its database holds; the next one stands from it. */
import { openHiveIdb } from "../../src/hive-idb.js";
// @ts-expect-error the acts stand as plain JavaScript, since a bare Node process runs them too.
import { standVessel } from "../../../lararium-keyhive/tests/hive-acts.mjs";

const [name, seed] = self.name.split("|") as [string, string];
const rest = await openHiveIdb(name), word = (key: string) => ({ read: async () => circleOf(await rest.pieces.read("$beside", key)), write: async (said: string) => rest.pieces.write("$beside", key, new TextEncoder().encode(said)) });
const circleOf = (bytes: Uint8Array | null): string | undefined => bytes ? new TextDecoder().decode(bytes) : undefined;
let made = "";
const vessel = await standVessel(Number(seed), { ...rest, pieces: { ...rest.pieces, write: async (store: string, piece: string, bytes: Uint8Array) => { made ||= store; await rest.pieces.write(store, piece, bytes); } }, circle: word("circle"), first: async () => made });

self.onmessage = async ({ data }: MessageEvent<{ n: number; act: string; args: unknown[]; port?: MessagePort }>) => {
  if (data.port) {
    const port = data.port;
    vessel.wired({
      send: (bytes: Uint8Array) => { port.postMessage(bytes); },
      hear: (frame: (bytes: Uint8Array) => void) => { port.onmessage = (event: MessageEvent<Uint8Array>) => { frame(event.data); }; },
      closed: (then: () => void) => { port.addEventListener("close", then); },
      close: () => { port.close(); },
    }, data.args[0]);
    self.postMessage({ n: data.n, ok: null });
    return;
  }
  try { self.postMessage({ n: data.n, ok: await vessel.acts[data.act](...data.args) ?? null }); } catch (error) { self.postMessage({ n: data.n, no: String((error as Error)?.stack ?? error) }); }
};
self.postMessage({ id: vessel.id });
