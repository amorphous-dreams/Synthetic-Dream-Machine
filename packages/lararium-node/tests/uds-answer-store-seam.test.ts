import { describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Repo } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { AnswerTitleForeign, answerStore } from "@lararium/mesh/answer-home";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { claimStore } from "../src/owned-store.js";
import { startUdsChannel } from "../src/uds-channel.js";

describe("the UDS channel's answer-store seam", () => {
  test("the UDS channel cannot arm over a document store; CONTROL: the vessel's answer store (memory alone) arms it", async () => {
    const repo = new Repo();
    const daemonHandle = repo.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    composite.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(daemonHandle, DAEMON_BAG_ID), writable: true, defaultWritable: true });
    const dir = mkdtempSync(join(tmpdir(), "answer-store-seam-"));
    const claim = await claimStore(dir, { holder: "vessel" });
    try {
      expect(() => startUdsChannel({ standing: null, answers: composite, claim, repo, placeVerb: () => {} }))
        .toThrowError(AnswerTitleForeign);
      expect(Object.keys(daemonHandle.doc()!.tiddlers)).toEqual([]);

      const channel = startUdsChannel({ standing: null, answers: answerStore(), claim, repo, placeVerb: () => {} });
      channel.close();
    } finally {
      await claim.release();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
