/** A private document computes all 32 bytes; open ground keeps 16 and a zero tail. */
import { describe, expect, test } from "vitest";
import { interpretAsDocumentId, type AutomergeUrl } from "@automerge/automerge-repo";
import { documentIdToBinary, parseAutomergeUrl } from "@automerge/automerge-repo";
import {
  realmVouchBoardDocUrl, realmEdgeBoardDocUrl, realmWorkingLayerDocUrl, fleetEdgeBoardDocUrl, edgeLedgerDocUrl, meshPalaceDocUrl,
  crossroadsDocUrl, whoBoardDocUrl, kapaeAntigenDocUrl, personaKelBoardDocUrl, carriageDocUrl, realmAnnounceDocUrl, publicationDocUrl,
  canonOfferDocUrl, hostingDocUrl,
} from "../src/deterministic-doc.js";
import { kahuaStageDocUrl } from "../src/kahua-stage.js";
import { selvesRecordOf } from "../src/persona-selves.js";
import { promoteBoardDocUrl } from "../src/promote-board.js";
import { realmDocUrl } from "../src/realm-bag.js";
import { faceCatalogDocUrl } from "../src/catalog-view.js";

const bytesOf = (url: AutomergeUrl): Uint8Array => documentIdToBinary(parseAutomergeUrl(url).documentId)!;
const filled = (url: AutomergeUrl): boolean => bytesOf(url).length === 32 && bytesOf(url).subarray(16).some((b) => b !== 0);
const A = "a1".repeat(32), B = "b2".repeat(32);
const secretOf = (hex: string): Uint8Array => Uint8Array.from(Buffer.from(hex, "hex"));

const PRIVATE: Record<string, (face: string) => AutomergeUrl> = {
  kahuaStage: kahuaStageDocUrl,
  selvesRecord: (face) => selvesRecordOf(face).url as AutomergeUrl,
  promoteBoard: promoteBoardDocUrl,
  realm: realmDocUrl,
  realmWorkingLayer: (face) => realmWorkingLayerDocUrl(face, "shared"),
  realmVouch: realmVouchBoardDocUrl,
  realmEdge: realmEdgeBoardDocUrl,
  fleetEdge: fleetEdgeBoardDocUrl,
  edgeLedger: edgeLedgerDocUrl,
  meshPalace: meshPalaceDocUrl,
  faceCatalog: (face) => faceCatalogDocUrl(secretOf(face)),
};

describe("private addresses", () => {
  test.each(Object.entries(PRIVATE))("%s fills 32 bytes, alike on two devices, apart for two faces", (_name, address) => {
    const first = address(A), second = address(String(A));
    expect(filled(first)).toBe(true);
    expect(interpretAsDocumentId(second)).toBe(interpretAsDocumentId(first));
    expect(address(B)).not.toBe(first);
  });

  test("the public boards keep open ground", () => {
    for (const url of [crossroadsDocUrl, whoBoardDocUrl, kapaeAntigenDocUrl, personaKelBoardDocUrl, carriageDocUrl, realmAnnounceDocUrl,
      publicationDocUrl, canonOfferDocUrl, (n: string) => hostingDocUrl(n, B)].map((board) => board(A))) {
      expect(filled(url)).toBe(false);
    }
  });
});
