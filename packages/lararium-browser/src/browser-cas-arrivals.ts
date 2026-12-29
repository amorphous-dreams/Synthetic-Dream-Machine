/**
 * browser-cas-arrivals — A BODY THAT LANDS IN THIS ORIGIN'S STORE SAYS SO. Every realm of the origin shares one store, and a page that
 * waits for a body has no other way to hear that a second tab, another wiki or a new floor brought it. Whoever rests a body posts its hash
 * on one channel; an island that missed that hash hears `cas:arrived`, as the node's islands do, and asks again.
 *
 * DAM: no clock and no poll. An island hears of the hashes it missed alone, each once per miss. The genesis fill posts nothing: no island
 * stands before it ends.
 */
import type { CidReader } from "@lararium/mesh/floor-manifest";

const CHANNEL = "lares:cas-arrived";

let speaks: BroadcastChannel | undefined;
/** Say that `cids` rest in this origin's store now. */
export function sayCasArrived(cids: readonly string[]): void {
  if (cids.length === 0 || typeof BroadcastChannel === "undefined") return;
  // Node keeps a process up for an open channel; a page's own ends with it.
  if (!speaks) { speaks = new BroadcastChannel(CHANNEL); (speaks as unknown as { unref?(): void }).unref?.(); }
  speaks.postMessage(cids);
}

/** This island's hearing: `through` reads by hash and keeps each one it missed, and `arrived` runs once for each landing that brings a missed one. */
export function hearCasArrivals(arrived: () => void): { through(read: CidReader): CidReader; stop(): void } {
  const missing = new Set<string>();
  const hears = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL);
  (hears as unknown as { unref?(): void } | null)?.unref?.();
  hears?.addEventListener("message", ({ data }: MessageEvent<readonly string[]>) => {
    let came = false;
    for (const cid of data) came = missing.delete(cid) || came;
    if (came) arrived();
  });
  return {
    through(read) {
      const heard = async (cid: string): Promise<Uint8Array | null> => {
        // The mark stands before the look, so a body that lands meanwhile still sounds.
        const owed = missing.has(cid);
        missing.add(cid);
        const bytes = await read(cid);
        // Another page of this island may wait since the read that missed.
        if (bytes !== null && missing.delete(cid) && owed) arrived();
        return bytes;
      };
      return read.gather ? Object.assign(heard, { gather: read.gather }) : heard;
    },
    stop() { hears?.close(); },
  };
}
