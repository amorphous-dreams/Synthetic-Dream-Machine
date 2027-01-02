/** A face lit beside the seat pours an edited file into its own island of that wiki, in a word the island knows. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { armHatFolders } from "../src/hat-folder-watch.js";

test("an edit in a named wiki's folder reaches that wiki's island as a bare INGEST, never wrapped for the daemon", async () => {
  const houseRoot = mkdtempSync(join(tmpdir(), "lit-face-")), wiki = join(houseRoot, "faces", "lantern", "wikis", "garden", "personal");
  mkdirSync(join(wiki, "ha.ka.ba"), { recursive: true });
  writeFileSync(join(wiki, "ha.ka.ba", "seed.tid"), "title: lar:///ha.ka.ba/seed\ntype: text/plain\n\nplanted by hand\n");
  const asked: [string, string][] = [];
  const watch = armHatFolders({
    part: "named", houseRoot, folder: "lantern", bags: { wiki: "lar:///ha.ka.ba/wikis/daemon/working" }, did: "0xaa",
    place: async (slug, verb) => { asked.push([slug, verb]); return {}; },
    founds: () => false, stays: () => false, pours: async () => true, owes: () => {}, weighed: new Map(), floor: Promise.resolve(), log: () => {},
  });
  try {
    await watch.armed; await watch.hush();
    const garden = asked.filter(([slug]) => slug === "garden").map(([, verb]) => verb);
    expect(garden, "the edit asked for its landing").toContain("INGEST");
    expect(garden).not.toContain("wiki-act");
  } finally { rmSync(houseRoot, { recursive: true, force: true }); }
});
