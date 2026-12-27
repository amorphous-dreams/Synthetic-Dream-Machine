/**
 * promote-wiring — the glue a vessel hands `promoteBoot`: the board read off the repo's document, each wiki's own items, a watcher that calls
 * `arrive` when the board changes, and the fail-closed rule for a face that pins no board.
 *
 * Platform-blind: node and browser run this one module over their own stores. Every red pairs with a CONTROL.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/memory-stage
 */
import { openRepo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { describe, expect, test } from "vitest";
import {
  EMPTY_KAPAE_LOCAL, EMPTY_LEDGER, ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed, ledgerCommit, signPromotionWard,
  materializeSharedLarDoc, promoteBoardDocUrl, promoteDigest, signPromoteKapae, writePromoteAct,
  type KapaeLocal, type LarDoc, type PromotionLedger,
} from "../src/index.js";
import { promoteWiring } from "../src/promote-wiring.js";

const GROUP = "face-group", GARDEN = "garden";
const RITE = { title: "rites/a", text: "exports.startup = function(){}", fields: { "module-type": "startup" } };
const D = promoteDigest(RITE);
const HAND = { kind: "hand", id: "hand-1" } as const;

async function world(opts: { boardPinned?: boolean } = {}) {
  const root = { key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(1)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(1)) };
  // This device's atom: the ledger's owner the ward bytes bind (road L23).
  const atom = { key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(2)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(2)) };
  const repo = openRepo({ backend: new MemoryBackend() });
  const board = await materializeSharedLarDoc(repo, promoteBoardDocUrl(GROUP), "promote:board");
  const st = {
    // The daemon record carries the face root's ward signature (seat-harness#/the-ward): a bound record without one voids at boot.
    ledger: await [["daemon", RITE], [GARDEN, RITE]].reduce(async (prior, [wiki, item]) => {
      const l = await prior as PromotionLedger, digest = promoteDigest(item as typeof RITE);
      const wardSig = wiki === "daemon" ? await signPromotionWard({ wiki: wiki as string, digest, seq: l.seq + 1, owner: atom.key }, root) : undefined;
      return ledgerCommit(l, { wiki: wiki as string, digest, item: item as typeof RITE, revision: "r1", ...(wardSig ? { wardSig } : {}) }, HAND);
    }, Promise.resolve(EMPTY_LEDGER as PromotionLedger)) as PromotionLedger,
    local: EMPTY_KAPAE_LOCAL as KapaeLocal, cas: new Map<string, Uint8Array>(), restarts: [] as string[],
    // What each wiki holds of its own: the daemon wiki carries the rite, the garden nothing.
    items: new Map([["daemon", [{ ...RITE, revision: "r1", origin: { seat: root.key, device: root.key, session: "s" } }]]]),
  };
  const wiring = promoteWiring({
    repo, group: GROUP, boardUrl: opts.boardPinned === false ? null : promoteBoardDocUrl(GROUP),
    foldFace: () => ({ group: GROUP, grant: (k: string) => k === root.key }),
    boardFace: () => ({ group: GROUP, grant: (k: string) => k === root.key, device: () => false, ward: { accepts: () => true } }),
    stores: { ledger: { read: async () => st.ledger, write: async (l) => { st.ledger = l; } }, local: { read: async () => st.local, write: async (l) => { st.local = l; } } },
    cas: { put: (d, b) => { st.cas.set(d, b); }, pin: () => {} },
    wikiItems: async (wiki) => st.items.get(wiki) ?? [],
    restart: async (wiki) => { st.restarts.push(wiki); },
    atom, epoch: () => 0,
  });
  const raise = (wiki: string) => signPromoteKapae({ group: GROUP, epoch: 0, wiki, digest: D, raised: true, parents: [] }, root);
  return { wiring, st, board, raise };
}

describe("each wiki reads its own items", () => {
  test("RED: promotedFor(daemon) finds the rite among the daemon wiki's own items and loads it; CONTROL: a wiki that holds no item of its own still loads the item its record carries", async () => {
    const w = await world();
    expect(await w.wiring.boot.promotedFor("daemon")).toEqual([D]);
    expect([...w.st.cas.keys()]).toEqual([D]);
    expect((await w.wiring.boot.promotedFor(GARDEN)).length).toBe(1);
  });

  test("RED: a face that pins no board loads NO promoted code and names the fault; CONTROL: the pinned face loads", async () => {
    const w = await world({ boardPinned: false });
    expect(await w.wiring.boot.promotedFor("daemon")).toEqual([]);
    expect(w.st.cas.size).toBe(0);
  });
});

describe("the board watcher", () => {
  test("RED: a raise written to the board doc restarts the wiki it names once, through the watcher; CONTROL: a raise over a wiki that loaded nothing restarts nothing", async () => {
    const w = await world();
    await w.wiring.boot.promotedFor("daemon");
    const stop = w.wiring.watch();
    const restarted = new Promise<void>((resolve) => { const t = setInterval(() => { if (w.st.restarts.length) { clearInterval(t); resolve(); } }, 5); });
    const other = await w.raise("not-loaded");
    await w.board.change((d: LarDoc) => writePromoteAct(d, other));
    await w.wiring.settle();
    expect(w.st.restarts).toEqual([]);
    const act = await w.raise("daemon");
    await w.board.change((d: LarDoc) => writePromoteAct(d, act));
    await restarted;
    await w.wiring.settle();
    expect(w.st.restarts).toEqual(["daemon"]);
    stop();
  });
});

describe("a wiki that booted before its approvals could read", () => {
  test("RED: the watcher restarts it once to load them; CONTROL: a wiki that holds none stands on", async () => {
    const w = await world();
    const stop = w.wiring.watch(["daemon", "holds-none"]);
    await w.wiring.settle();
    expect(w.st.restarts).toEqual(["daemon"]);
    stop();
  });
});

describe("the watcher reconciles at attach (Sol #3)", () => {
  test("RED: a raise that landed between the boot preload and the listener restarts that wiki once the watcher attaches; CONTROL: a board with no raise restarts nothing", async () => {
    const quiet = await world();
    await quiet.wiring.boot.promotedFor("daemon");
    const stopQuiet = quiet.wiring.watch();
    await quiet.wiring.settle();
    expect(quiet.st.restarts).toEqual([]);
    stopQuiet();
    const w = await world();
    expect(await w.wiring.boot.promotedFor("daemon")).toEqual([D]);
    const act = await w.raise("daemon");
    await w.board.change((d: LarDoc) => writePromoteAct(d, act));
    const stop = w.wiring.watch();
    await w.wiring.settle();
    expect(w.st.restarts).toEqual(["daemon"]);
    stop();
  });
});
