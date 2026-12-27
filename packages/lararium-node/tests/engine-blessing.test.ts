import { beforeEach, describe, expect, test, vi } from "vitest";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { makeHandLineage } from "@lararium/mesh/hand-lineage";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { intentEntryRecordsOfGroup } from "@lararium/mesh/intent-entry";

vi.mock("../src/commands/intent.js", () => ({ loadFaceFold: vi.fn(), loadFacePlane: vi.fn(), facePlaneUrl: async () => "automerge:the-face-plane" }));
vi.mock("@lararium/keyhive/repo-homes", () => ({ docAtRest: vi.fn() }));
import { docAtRest } from "@lararium/keyhive/repo-homes";
import { loadFaceFold, loadFacePlane } from "../src/commands/intent.js";
import { engineBlessingLine, landFoundingEngineBlessing } from "../src/engine-blessing.js";

describe("the founding engine blessing and boot reading", () => {
  const repo = { flush: vi.fn(async () => {}) } as never;
  let doc = emptyLarDoc();
  beforeEach(async () => {
    doc = emptyLarDoc();
    const seed = new Uint8Array(32).fill(9);
    const signer = { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
    const lineage = makeHandLineage([{ epoch: 0, signers: [signer.key], threshold: 1 }])!;
    vi.mocked(loadFaceFold).mockResolvedValue({ group: "face", signer, verbs: faceIntentVerbs(),
      projection: { devices: [signer.key], cids: [], admissions: [] }, face: { lineage },
      standing: () => "stands", heldFrontiers: () => new Set() } as never);
    vi.mocked(docAtRest).mockImplementation(async (_repo, url) => { expect(url).toBe("automerge:the-face-plane"); return doc; });
    vi.mocked(loadFacePlane).mockResolvedValue({ doc: () => doc, change: (fn: (d: typeof doc) => void) => fn(doc) } as never);
  });
  test("founding signs once on replay, and boot distinguishes matching and mismatching engines", async () => {
    await landFoundingEngineBlessing(repo, "charter", "engine-one");
    await landFoundingEngineBlessing(repo, "charter", "engine-one");
    await landFoundingEngineBlessing(repo, "charter", "engine-two");
    expect(intentEntryRecordsOfGroup(doc, "face")).toHaveLength(2);
    expect(await engineBlessingLine(repo, "catalog", "charter", "engine-one")).toContain("pin matches a blessed engine");
    expect(await engineBlessingLine(repo, "catalog", "charter", "engine-two")).toContain("pin has no matching blessing");
    expect(await engineBlessingLine(repo, "catalog", null, "engine-one")).toBeNull();
    expect(loadFacePlane, "the founding alone holds the plane open; a report reads what rests").toHaveBeenCalledTimes(3);
  });
  test("a locked face reports unread without refusing boot", async () => {
    vi.mocked(loadFaceFold).mockRejectedValue(new Error("custody locked"));
    expect(await engineBlessingLine(repo, "catalog", "charter", "engine-one")).toContain("lineage unread here (custody locked)");
  });
});
