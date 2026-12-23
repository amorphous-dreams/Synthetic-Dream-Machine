/**
 * standalone-plugin-parity — the local-first freshness gate for the tracked `$:/` distribution.
 *
 * `plugins/<stem>.json` holds the lar:// canonical plugin the house boots. This checks the other committed
 * artifact: `plugins/standalone/lares-memetic-wikitext.tid` — the stock-TW5 drag-and-drop distribution
 * (operator ruling, 2026-10-04: that copy IS a first-class distribution, not a build intermediate, so
 * it moved out of the gitignored dist-plugin/ into a tracked home).
 *
 * The two variants share every packed inner tiddler; `build-plugin-tiddler.ts` swaps `title`, drops
 * `lares-canonical-title` (the lar:// tiddler's self-identification — a different relation on this
 * variant), and adds `lares-projection-of` naming the lar:// canonical title. This test re-derives
 * the `$:/` variant's expected fields from the committed `.json` (never re-runs the TW5 CLI pack step —
 * that's CI's rebuild+diff currency job) and
 * checks the committed `.tid` and its attestation agree with that derivation. A drift here means one
 * of the two committed artifacts was regenerated — or hand-edited — without its sibling.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/meme-normalize  (sibling: build-attestation)
 */

import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { parseTidFile } from "../plugin-build/tid-file.js";
import { PLUGIN_SKINS } from "../plugin-build/skins.js";

// Each skin ships its own standalone `.tid` and attestation; each answers the same derivation.
describe.each(PLUGIN_SKINS.map((skin) => [skin.name, skin] as const))("standalone plugin parity (%s) — committed .tid ≡ committed .json (title + compatibility field swapped)", (_name, skin) => {
  const TID_TITLE = skin.tw5Title;
  const tidPath = fileURLToPath(new URL(`../plugins/standalone/${skin.stem}.tid`, import.meta.url));
  const attestationPath = fileURLToPath(new URL(`../plugins/standalone/${skin.stem}.attestation.json`, import.meta.url));
  const lar = JSON.parse(readFileSync(fileURLToPath(new URL(`../plugins/${skin.stem}.json`, import.meta.url)), "utf8")) as Record<string, unknown>;
  const parsed = parseTidFile(readFileSync(tidPath, "utf8"), tidPath);
  const attestation = JSON.parse(readFileSync(attestationPath, "utf8")) as Record<string, unknown>;

  // The expected `$:/` object — same derivation `build-plugin-tiddler.ts` runs.
  const expected: Record<string, unknown> = {
    ...lar,
    title: TID_TITLE,
    "lares-projection-of": lar["lares-canonical-title"],
  };
  delete expected["lares-canonical-title"];

  test("the canonical plugin attests its own modules and sources", () => {
    for (const field of ["lares-module-manifest-sha256", "lares-source-manifest-sha256"]) expect(lar[field], field).toMatch(/^[0-9a-f]{64}$/);
  });

  test("the .tid header carries every non-text field the derivation expects", () => {
    for (const [key, val] of Object.entries(expected)) {
      if (key === "text") continue;
      if (typeof val === "string" && val.includes("\n")) continue; // emitTid drops multi-line fields from the header too
      expect(parsed.fields[key], `field "${key}"`).toBe(String(val));
    }
  });

  test("the .tid header does NOT carry lares-canonical-title (replaced by lares-projection-of)", () => {
    expect(parsed.fields["lares-canonical-title"]).toBeUndefined();
  });

  test("the .tid body carries the same packed inner tiddlers as the lar:// canonical artifact", () => {
    expect(parsed.body).toBe(lar["text"] as string);
  });

  test("the attestation names this title as its compatibility title and self-digests correctly", () => {
    expect(attestation["compatibilityTitle"]).toBe(TID_TITLE);
    expect(attestation["pluginTw5Sha256"]).toMatch(/^[0-9a-f]{64}$/);
    const expectedJson = JSON.stringify(expected, null, 2);
    expect(attestation["pluginTw5Sha256"]).toBe(sha256HexSync(expectedJson));
  });
});
