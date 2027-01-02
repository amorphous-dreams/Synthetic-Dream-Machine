/** A lit face nobody wears pours an edited file into its own island of that wiki, in a word the island knows. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { standFaceFolders } from "../src/lit-face-folders.js";

test("an edit in a named wiki's folder reaches that wiki's island as a bare INGEST, never wrapped for the daemon", async () => {
  const houseRoot = mkdtempSync(join(tmpdir(), "lit-face-")), wiki = join(houseRoot, "faces", "lantern", "wikis", "garden", "personal");
  mkdirSync(join(wiki, "ha.ka.ba"), { recursive: true });
  writeFileSync(join(wiki, "ha.ka.ba", "seed.tid"), "title: lar:///ha.ka.ba/seed\ntype: text/plain\n\nplanted by hand\n");
  const asked: [string, string][] = [];
  const watch = standFaceFolders({
    ordinal: 1, folder: "lantern", relation: null, did: "0xaa", houseRoot, bags: { wiki: "lar:///ha.ka.ba/wikis/daemon/working" }, petname: async () => "lantern",
    worn: () => false, claims: new Map(), sourced: new Set(), ask: async () => ({ wikis: [{ slug: "garden" }] }), workspaces: () => [], realmAt: () => null, laid: new Set(), unmade: new Set(),
    place: async (slug, verb) => { asked.push([slug, verb]); return {}; },
    sharesMoved: async () => {}, bornClean: async () => {}, settled: () => [], floor: Promise.resolve(),
  });
  try {
    await watch.armed; await watch.hush();
    const garden = asked.filter(([slug]) => slug === "garden").map(([, verb]) => verb);
    expect(garden, "the edit asked for its landing").toContain("INGEST");
    expect(garden).not.toContain("wiki-act");
  } finally { rmSync(houseRoot, { recursive: true, force: true }); }
});
