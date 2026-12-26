/**
 * selves-record-floor-unread — W2 (persona-selves-sealed#/witnesses): a locked floor reads the plane's public acts while
 * the selves record stays unread.
 *
 *   F1  the face unlifted: the plane's public entry reads; the selves plane names the record `shut`, answers no name and
 *       never asks for the record; a write refuses by name.
 *   F2  CONTROL: the same Repo with the face lit reads the name back.
 */
import { describe, expect, test } from "vitest";
import { tiddlerText } from "@lararium/mesh/base-doc";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { PERSONA_NAMESPACE } from "@lararium/mesh/lar-uris";
import { PUBLIC_SIGNER, RECORD, selvesOver, standPlane } from "./selves-record-fixture.js";

/** A persona-plane record title (the old signer pin's spelling) that stands beside the selves records. */
const SIGNER_DID_TIDDLER = `${PERSONA_NAMESPACE}/binding/signer-did`;
const NAME = "SEARCH-ME-the-floor-never-reads";

describe("W2 — the locked floor folds the plane with the selves record unread", () => {
  test("F1/F2 — the floor reads the public act and never asks for the record; the lit face reads the name", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    try {
      const plane = await standPlane(repo);
      expect(tiddlerText(plane.doc()?.tiddlers?.[SIGNER_DID_TIDDLER])).toBe(PUBLIC_SIGNER);
      const selves = selvesOver(repo, plane.url, "shut");
      expect(selves.rest).toBe("shut");
      expect(await selves.read(), "the floor reads no name").toEqual([]);
      await expect(selves.write(0, "petname", "a-floor-write")).rejects.toThrow(/until its face lifts/);
      expect((repo.handles as Record<string, unknown>)[RECORD.url.slice("automerge:".length)], "the floor never asked for the record").toBeUndefined();
      // CONTROL: lit, the same Repo writes and reads the name.
      const lit = selvesOver(repo, plane.url, "sealed");
      expect(await lit.write(0, "petname", NAME)).toEqual({ written: true, plane: true });
      expect(await lit.read()).toEqual([{ handleIndex: 0, petname: NAME }]);
      expect(await selves.read(), "the shut plane still reads no name").toEqual([]);
    } finally { await repo.shutdown(); }
  });
});
