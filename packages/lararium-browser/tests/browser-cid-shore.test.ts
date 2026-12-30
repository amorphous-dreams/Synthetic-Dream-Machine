/**
 * browser-cid-shore — the browser island's CID shore (road step-5b §B). REDS:
 *   · a blob this vessel's OPFS lacks resolves from the house (`<origin>/cas/<cid>`), so a floor accepted after the island
 *     booted swaps live;
 *   · a house answer whose bytes hash to another CID reads absent, never trusted;
 *   · a house that takes the ask for a floor's lacking pages and never answers keeps no island waiting: each page reads as lacking, and
 *     the island hears it once the pack lands; a house that answers no pack hands each page over by its own ask;
 *   · CONTROLS: a local blob never reaches the house; no origin reads local alone; a silent house reads absent.
 */
import { describe, expect, test } from "vitest";
import type { PackGathered } from "@lararium/mesh/cas-pack";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { hearCasArrivals, sayCasArrived } from "../src/browser-cas-arrivals.js";
import { browserCidShore } from "../src/browser-cid-shore.js";

const BYTES = new TextEncoder().encode("a floor envelope");
const CID = sha256HexBytesSync(BYTES);
const ORIGIN = "https://hearth.example";

const land = async (): Promise<void> => {};

function house(answer: Uint8Array | null, asked: string[]): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    asked.push(String(input));
    return answer ? new Response(new Uint8Array(answer), { status: 200 }) : new Response("route unavailable", { status: 404 });
  }) as typeof fetch;
}

describe("the browser island's CID shore", () => {
  test("RED: a blob OPFS lacks resolves from the house by its CID", async () => {
    const asked: string[] = [];
    const shore = browserCidShore({ readLocal: async () => null, land, origin: ORIGIN, fetchFn: house(BYTES, asked) });
    expect(await shore(CID)).toEqual(BYTES);
    expect(asked).toEqual([`${ORIGIN}/cas/${CID}`]);
  });

  test("RED: house bytes that hash to another CID read absent", async () => {
    const shore = browserCidShore({ readLocal: async () => null, land, origin: ORIGIN, fetchFn: house(new TextEncoder().encode("forged"), []) });
    expect(await shore(CID)).toBeNull();
  });

  test("RED: two islands that want one page ask the house once, and a return visit asks for none", async () => {
    const asked: string[] = [], store = new Map<string, Uint8Array>();
    const island = () => browserCidShore({ readLocal: async (cid) => store.get(cid) ?? null, land: async (cid, bytes) => { store.set(cid, bytes); }, origin: ORIGIN, fetchFn: house(BYTES, asked) });
    expect(await Promise.all([island()(CID), island()(CID)])).toEqual([BYTES, BYTES]);
    expect(asked).toHaveLength(1);
    expect(await island()(CID)).toEqual(BYTES);
    expect(asked).toHaveLength(1);
  });

  test("a store with no room still hands the page over, and forged bytes never rest in it", async () => {
    const landed: string[] = [];
    expect(await browserCidShore({ readLocal: async () => null, land: async () => { throw new Error("QuotaExceededError"); }, origin: ORIGIN, fetchFn: house(BYTES, []) })(CID)).toEqual(BYTES);
    expect(await browserCidShore({ readLocal: async () => null, land: async (cid) => { landed.push(cid); }, origin: ORIGIN, fetchFn: house(new TextEncoder().encode("forged"), []) })(CID)).toBeNull();
    expect(landed).toEqual([]);
  });

  test("CONTROLS: local first; no origin reads local alone; a silent house reads absent", async () => {
    const asked: string[] = [];
    expect(await browserCidShore({ readLocal: async () => BYTES, land, origin: ORIGIN, fetchFn: house(null, asked) })(CID)).toEqual(BYTES);
    expect(asked).toEqual([]);
    expect(await browserCidShore({ readLocal: async () => null, land, origin: null, fetchFn: house(BYTES, asked) })(CID)).toBeNull();
    expect(asked).toEqual([]);
    expect(await browserCidShore({ readLocal: async () => null, land, origin: ORIGIN, fetchFn: house(null, asked) })(CID)).toBeNull();
    // A local read that throws (a corrupt OPFS blob) falls to the house rather than failing the island.
    expect(await browserCidShore({ readLocal: async () => { throw new Error("corrupt-bytes"); }, land, origin: ORIGIN, fetchFn: house(BYTES, []) })(CID)).toEqual(BYTES);
  });

  test("an island that missed a body hears once as another realm lands it, and hears nothing of a body it never asked for", async () => {
    const store = new Map<string, Uint8Array>(), heard: number[] = [];
    const hearing = hearCasArrivals(() => { heard.push(store.size); });
    const read = hearing.through(browserCidShore({ readLocal: async (cid) => store.get(cid) ?? null, land, origin: null }));
    expect(await read(CID)).toBeNull();
    sayCasArrived(["f".repeat(64)]);
    store.set(CID, BYTES);
    sayCasArrived([CID]);
    await expect.poll(() => heard).toEqual([1]);
    expect(await read(CID)).toEqual(BYTES);
    sayCasArrived([CID]);
    await new Promise((next) => setTimeout(next, 20));
    expect(heard).toEqual([1]);
    hearing.stop();
  });

  test("a second page's ask that brings a missed body tells the first page of the same island", async () => {
    let answer: Uint8Array | null = null, heard = 0;
    const hearing = hearCasArrivals(() => { heard += 1; });
    const read = hearing.through(async () => answer);
    await read(CID); expect(heard).toBe(0);
    answer = BYTES;
    expect(await read(CID)).toEqual(BYTES);
    expect(heard).toBe(1);
    hearing.stop();
  });

  describe("a floor's pages travel beside the mount", () => {
    const other = new TextEncoder().encode("another floor envelope"), OTHER = sha256HexBytesSync(other);
    const rig = (bring: (store: Map<string, Uint8Array>) => Promise<PackGathered>, fetchFn: typeof fetch = house(null, [])) => {
      const store = new Map<string, Uint8Array>([[OTHER, other]]);
      let heard = 0;
      const hearing = hearCasArrivals(() => { heard += 1; });
      const read = hearing.through(browserCidShore({ readLocal: async (cid) => store.get(cid) ?? null, origin: ORIGIN, fetchFn,
        land: async (cid, bytes) => { store.set(cid, bytes); sayCasArrived([cid]); },
        pack: { lacks: async (cids) => cids.filter((cid) => !store.has(cid)), bring: () => bring(store) } }));
      return { store, read, heard: () => heard, stop: () => hearing.stop() };
    };

    test("RED: a silent house holds no island back, and the island hears the page once the pack lands", async () => {
      let answers!: () => void;
      const answered = new Promise<void>((go) => { answers = go; });
      const r = rig(async (store) => { await answered; store.set(CID, BYTES); sayCasArrived([CID]); return { lacks: new Set(), whole: true }; });
      expect(await r.read.gather!([CID, OTHER]), "the held page waits for nothing").toEqual(new Set([CID]));
      expect(r.heard()).toBe(0);
      answers();
      await expect.poll(() => r.heard()).toBe(1);
      expect(await r.read(CID)).toEqual(BYTES);
      r.stop();
    });

    test("RED: a house that answers no pack hands each lacking page over by its own ask", async () => {
      const asked: string[] = [], r = rig(async () => ({ lacks: new Set<string>(), whole: false }), house(BYTES, asked));
      expect(await r.read.gather!([CID, OTHER])).toEqual(new Set([CID]));
      await expect.poll(() => r.heard()).toBe(1);
      expect(asked).toEqual([`${ORIGIN}/cas/${CID}`]);
      r.stop();
    });

    test("a whole answer that leaves a page out says the house lacks it, once, until an answer brings it; one cut short says nothing", async () => {
      let answer: { lacks: Set<string>; whole: boolean } = { lacks: new Set([CID]), whole: false };
      let asks = 0;
      const r = rig(async (store) => { asks += 1; if (!answer.lacks.has(CID)) store.set(CID, BYTES); return answer; });
      await r.read.gather!([CID]);
      await expect.poll(() => asks).toBe(1);
      expect([r.read.lacked!(CID), r.heard()], "cut short: it may still travel").toEqual([false, 0]);
      answer = { lacks: new Set([CID]), whole: true };
      await r.read.gather!([CID]);
      await expect.poll(() => r.read.lacked!(CID)).toBe(true);
      expect(r.heard()).toBe(1);
      await r.read.gather!([CID]);
      await expect.poll(() => asks).toBe(3);
      expect(r.heard(), "the same answer moves nothing").toBe(1);
      answer = { lacks: new Set(), whole: true };
      await r.read.gather!([CID]);
      await expect.poll(() => r.read.lacked!(CID)).toBe(false);
      r.stop();
    });

    test("CONTROL: a page the house's whole pack left out gets no second ask", async () => {
      const asked: string[] = [];
      let brought = false;
      const r = rig(async () => { brought = true; return { lacks: new Set([CID]), whole: true }; }, house(BYTES, asked));
      expect(await r.read.gather!([CID])).toEqual(new Set([CID]));
      await expect.poll(() => brought).toBe(true);
      await new Promise((next) => setTimeout(next, 20));
      expect([asked, r.heard()], "no second ask, and one word that the house lacks it").toEqual([[], 1]);
      r.stop();
    });
  });
});
