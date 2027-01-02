/**
 * hat-approvals — two faces stand lit in one vessel and nobody sits: each approves, sets aside and hears in its own name.
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store
 */
import { expect, test } from "vitest";
import { openRepo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { hatApprovals, type HatApprovalsOptions } from "../src/hat-approvals.js";
import { hatPromotes } from "../src/hat-readers.js";
import {
  EMPTY_KAPAE_LOCAL, EMPTY_LEDGER, ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed, materializeSharedLarDoc, promoteBoardDocUrl,
  promoteBoardRecords, promoteDigest, signPromoteKapae, writePromoteAct, type KapaeLocal, type PromotionLedger,
} from "../src/index.js";

const RITE = { title: "rites/a", text: "exports.startup = function(){}", fields: { "module-type": "startup" } }, D = promoteDigest(RITE);
const signer = async (n: number) => { const seed = new Uint8Array(32).fill(n); return { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) }; };

async function vessel() {
  const repo = openRepo({ backend: new MemoryBackend() }), awake = ["herm", "aaa@daemon", "bbb@daemon", "bbb@garden"];
  const stand = async (group: string, hearth: string, n: number) => {
    const atom = await signer(n), root = await signer(n + 10), board = await materializeSharedLarDoc(repo, promoteBoardDocUrl(group), "promote:board");
    const st = { ledger: EMPTY_LEDGER as PromotionLedger, local: EMPTY_KAPAE_LOCAL as KapaeLocal, pushed: [] as string[][], restarts: [] as string[], asked: [] as unknown[][] };
    const options: HatApprovalsOptions = {
      repo, group, hearth, boardUrl: board.url, atom, epoch: () => 0, devices: new Set([atom.key]), grant: () => (key) => key === root.key || key === atom.key,
      stores: { ledger: { read: async () => st.ledger, write: async (v) => { st.ledger = v; } }, local: { read: async () => st.local, write: async (v) => { st.local = v; } } },
      cas: { put: () => {}, pin: () => {} }, wikiItems: async () => [{ ...RITE, revision: "r1", origin: { seat: atom.key, device: atom.key, session: "s" } }],
      restart: async (id) => { st.restarts.push(id); }, projection: () => ({ planes: {} }), cosign: () => { throw new Error("no second device stands here"); },
      rootSigner: async (act, ward) => { st.asked.push([act, ward]); return root; }, awake: () => awake,
      push: (data) => { st.pushed.push((JSON.parse(data) as { wikis: { wiki: string }[] }).wikis.map((one) => one.wiki)); },
    };
    return { st, board, approvals: await hatApprovals(options) };
  };
  return { ana: await stand("ana", "aaa", 1), ben: await stand("ben", "bbb", 2) };
}

test("RED: a face approves into its own ledger and wakes its own island; CONTROL: the other lit face holds nothing and hears nothing", async () => {
  const { ana, ben } = await vessel();
  await ben.approvals.verbs["promote-commit"]!({ recipe: "garden", digest: D });
  expect([ben.st.ledger.entries.map((one) => [one.wiki, one.digest]), ben.st.restarts]).toEqual([[["garden", D]], ["bbb@garden"]]);
  expect(ben.st.pushed, "its panel lists the wikis it runs awake, its daemon wiki first").toEqual([["daemon", "garden"]]);
  expect([ana.st.ledger.entries, ana.st.restarts, ana.st.pushed]).toEqual([[], [], []]);
  await ana.approvals.refresh(true);
  expect(ana.st.pushed).toEqual([["daemon"]]);
});

test("RED: a set-aside lands on the board of the face that pressed; CONTROL: the other face's board stays empty", async () => {
  const { ana, ben } = await vessel();
  await ana.approvals.verbs["kapae-raise"]!({ recipe: "daemon", digest: D });
  expect([promoteBoardRecords(ana.board.doc(), "ana").length, promoteBoardRecords(ben.board.doc(), "ben").length]).toEqual([1, 0]);
});

test("RED: a commit in the herm asks this face's root in words, and hands the host's route on unread; CONTROL: one in a garden asks no root", async () => {
  const { ben } = await vessel(), route = { ticket: 7 };
  await ben.approvals.verbs["promote-commit"]!({ recipe: "garden", digest: D }, route);
  expect(ben.st.asked).toEqual([]);
  await ben.approvals.verbs["promote-commit"]!({ recipe: "herm", digest: D }, route);
  expect(ben.st.asked).toEqual([["a commit in herm", route]]);
});

test("RED: an act another device wrote on a face's board reaches that face's panel alone; CONTROL: a quiet board pushes nothing", async () => {
  const { ana, ben } = await vessel(), promotes = hatPromotes(() => null);
  promotes.stand("ana", "aaa", ana.approvals.wiring); promotes.stand("ben", "bbb", ben.approvals.wiring);
  promotes.watch("ana"); promotes.watch("ben");
  await Promise.all([ana.approvals.wiring.settle(), ben.approvals.wiring.settle()]);
  expect([ana.st.pushed, ben.st.pushed]).toEqual([[], []]);
  const act = await signPromoteKapae({ group: "ana", epoch: 0, wiki: "daemon", digest: D, raised: true, parents: [] }, await signer(1));
  ana.board.change((doc) => { writePromoteAct(doc, act); });
  await Promise.all([ana.approvals.wiring.settle(), ben.approvals.wiring.settle()]);
  expect([ana.st.pushed, ben.st.pushed]).toEqual([[["daemon"]], []]);
});
