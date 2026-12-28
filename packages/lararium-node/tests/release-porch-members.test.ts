import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { readFloorAnswer } from "@lararium/mesh/floor-answer";
import { floorAnswerOf } from "@lararium/mesh/floor-answer";
import { floorReleaseEntriesFromBoard, writeFloorRelease } from "@lararium/mesh/floor-release";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { openFloorEnvelope } from "@lararium/mesh/floor-envelope";
import { releasedFloorCids } from "../src/floor-porch.js";
import { readVerifiedCasBlobFromFs, writeCasEntriesFs } from "../src/node-cas.js";
import { seatedCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { PAGE, releaseFloor, releaseFor } from "../../lararium-mesh/tests/release-floor-fixture.js";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

describe("the released envelope porch", () => {
  test("a new reader verifies the prior chain and fetches head envelopes; unrelated CAS bytes stay out", async () => {
    const casDir = mkdtempSync(join(tmpdir(), "release-porch-")); dirs.push(casDir);
    const charter = await seatedCharter({ seats: 3, threshold: 1 });
    const first = releaseFloor("old"), next = releaseFloor("head");
    const r1 = await releaseFor(charter, first), r2 = await releaseFor(charter, next, r1.cid);
    const secret = new TextEncoder().encode("private body"), secretCid = sha256HexBytesSync(secret);
    writeCasEntriesFs([...new Map([...first.cas, ...next.cas, [secretCid, secret] as const])].map(([cid, bytes]) => ({ cid, bytes })), casDir);
    const board = emptyLarDoc();
    writeFloorRelease(board, r2); writeFloorRelease(board, r1);
    const cids = await releasedFloorCids({ board, nexus: charter.aid, read: (cid) => readVerifiedCasBlobFromFs(cid, casDir) });
    expect(cids.has(first.manifestCid)).toBe(true);
    for (const cid of next.cas.keys()) expect(cids.has(cid), cid).toBe(true);
    expect(cids.has(secretCid)).toBe(false);
    expect(cids.has(first.bags.ledger!.envelopes[0]!.cid)).toBe(false);
    const read = await readFloorAnswer({ nexus: charter.aid, answer: floorAnswerOf(charter.aid, floorReleaseEntriesFromBoard(board)),
      fetchCas: async (cid) => cids.has(cid) ? readVerifiedCasBlobFromFs(cid, casDir) : null });
    expect(read).toMatchObject({ ok: true, head: { cid: r2.cid } });
    const envelope = next.bags.ledger!.envelopes[0]!;
    expect(openFloorEnvelope(readVerifiedCasBlobFromFs(envelope.cid, casDir)!, envelope.cid).tiddler).toMatchObject({ title: PAGE, text: "head" });
  });
});
