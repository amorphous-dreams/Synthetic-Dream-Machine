/**
 * hat-readers — each lit hat answers the gates with its own records, and boots its own islands with its own approvals.
 * The seated hat's answers never stand in for another's.
 */
import { describe, expect, test } from "vitest";
import { openRepo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { hatGateReaders, hatPromotes, hatPromoteWiring, hatWithdrawals, provedHats, type HatPromoteWiring } from "../src/hat-readers.js";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed, materializeSharedLarDoc, promoteBoardDocUrl, signPromoteKapae, writePromoteAct } from "../src/index.js";
import { hatOfMount, litHats } from "../src/lit-hat.js";
import type { FaceScope } from "../src/face-proof-subjects.js";
import type { FaceMount } from "../src/persona-vault.js";

const mount = (handleIndex: number, personaGroupId: string): FaceMount => ({ handleIndex, personaGroupId }) as unknown as FaceMount;
const LIT = { place: null };
const world = () => {
  const hats = litHats();
  for (const [n, group] of [[0, "heron"], [1, "egret"], [2, "moth"]] as const) hats.stand(hatOfMount(mount(n, group)));
  hats.dress("heron", { session: LIT }); hats.dress("egret", { session: LIT });
  hats.wear("egret");
  return hats;
};

describe("the gates read every lit hat", () => {
  test("RED: a hat lit beside the seat answers with its own record and holdings; CONTROL: one named by custody alone answers nothing", async () => {
    const hats = world(), asked: string[][] = [];
    const readers = hatGateReaders({
      hats, record: async (hat) => (hat.group === "moth" ? "never" : `record of ${hat.group}`),
      holdings: async (lit) => { asked.push(lit.map((hat) => hat.group)); return lit.map((hat) => hat.ordinal); },
    });
    expect(provedHats(hats).map((hat) => hat.group)).toEqual(["egret", "heron"]);
    expect(await readers.records()).toEqual(["record of egret", "record of heron"]);
    expect(await readers.rootHoldings()).toEqual([1, 0]);
    hats.leave("heron");
    expect(await readers.records()).toEqual(["record of egret"]);
    hats.leave("egret");
    expect([await readers.records(), await readers.rootHoldings(), asked.length]).toEqual([[], [], 1]);
  });

  test("RED: a withdrawal rests in the book of the hat its scope belongs to, whichever hat sits; one nobody owns rests with the seat", async () => {
    const hats = world(), kept: string[] = [];
    const memory = hatWithdrawals({
      hats, floor: 0, ownerOf: async (scope) => (scope.faceKey === "h" ? "heron" : null),
      book: (ordinal) => ({ read: () => { kept.push(`read ${ordinal}`); return null; }, keep: () => { kept.push(`keep ${ordinal}`); } }),
    });
    const scope = (faceKey: string): FaceScope => ({ faceKey, nexus: "n" }) as unknown as FaceScope;
    await memory.read(scope("h")); await memory.keep({ scope: scope("h") } as never);
    await memory.read(scope("x"));
    hats.wear(null);
    await memory.read(scope("x"));
    expect(kept).toEqual(["read 0", "keep 0", "read 1", "read 0"]);
  });
});

describe("each island boots with its own hat's approvals", () => {
  const wiring = (name: string) => {
    const seen = { asked: [] as string[], watched: [] as string[][], stops: 0 };
    return { seen, wiring: { boot: { promotedFor: async (slug: string) => { seen.asked.push(slug); return [name]; } }, watch: (early: Iterable<string> = []) => { seen.watched.push([...early]); return () => { seen.stops += 1; }; } } as unknown as HatPromoteWiring };
  };

  test("RED: `<key-id>@notes` reads that hat's approvals alone, and the herm boots what any lit face approved", async () => {
    const promotes = hatPromotes(), egret = wiring("egret"), heron = wiring("heron");
    promotes.stand("egret", "def", egret.wiring); promotes.stand("heron", "abc", heron.wiring);
    expect([await promotes.promotedFor("abc@notes"), await promotes.promotedFor("def@notes"), await promotes.promotedFor("aaa@notes")]).toEqual([["heron"], ["egret"], []]);
    expect([...await promotes.promotedFor("herm")].sort()).toEqual(["egret", "heron"]);
    expect([heron.seen.asked, egret.seen.asked]).toEqual([["notes", "herm"], ["notes", "herm"]]);
    // CONTROL: a bare word that names no shared wiki borrows nobody's.
    expect(await promotes.promotedFor("notes")).toEqual([]);
    promotes.leave("egret");
    expect(await promotes.promotedFor("herm")).toEqual(["heron"]);
  });

  test("an island that booted before its hat's wiring reads again at the watch; the herm reads again as each face lights", async () => {
    const promotes = hatPromotes(), egret = wiring("egret"), heron = wiring("heron");
    for (const id of ["herm", "abc@daemon", "def@daemon"]) expect(await promotes.promotedFor(id)).toEqual([]);
    promotes.stand("egret", "def", egret.wiring); promotes.stand("heron", "abc", heron.wiring);
    promotes.watch("egret"); promotes.watch("heron");
    expect([egret.seen.watched, heron.seen.watched]).toEqual([[["herm", "daemon"]], [["herm", "daemon"]]]);
    promotes.leave("egret"); promotes.leave("heron");
    expect([egret.seen.stops, heron.seen.stops, promotes.of("egret")]).toEqual([1, 1, null]);
    promotes.stand("heron", "abc", heron.wiring); promotes.watch("heron");
    expect(heron.seen.watched.at(-1)).toEqual(["herm"]);
  });
});

test("RED: a face that approved nothing opens no plane for a co-sign; CONTROL: one act on its board and the next read asks", async () => {
  const seed = new Uint8Array(32).fill(1), root = { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
  const repo = openRepo({ backend: new MemoryBackend() }), group = "heron", board = await materializeSharedLarDoc(repo, promoteBoardDocUrl(group), "promote:board");
  let asked = 0;
  const wiring = hatPromoteWiring({ repo, group, hearth: "abc", boardUrl: board.url, stores: {} as never, atom: root, epoch: () => 0, cas: {} as never, wikiItems: async () => [],
    grant: () => (key) => key === root.key, devices: new Set(), ward: async () => { asked += 1; throw new Error("unread"); }, restart: async () => {} });
  await wiring.board();
  expect(asked).toBe(0);
  const act = await signPromoteKapae({ group, epoch: 0, wiki: "notes", digest: "a".repeat(64), raised: true, parents: [] }, root);
  board.change((doc) => { writePromoteAct(doc, act); });
  // A co-sign nobody could read lowers nothing, and the read still answers.
  await wiring.board();
  expect(asked).toBe(1);
});
