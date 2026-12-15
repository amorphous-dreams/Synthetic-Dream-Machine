import { readFileSync } from "node:fs";
import { describe, test, expect, beforeAll } from "vitest";
import { bootTestWiki, REPO, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import type { LaresMemeFace } from "../src/types/lares-globals.js";

const base = "lar:///ha.ka.ba/lares/docs/pono/";

describe.skipIf(wikiSkip)(`spirit cards transclude their public slots${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki();
    const face = (e.$tw as unknown as { lares: { meme: LaresMemeFace } }).lares.meme;
    for (const kind of ["mask-spirit", "tasked-spirit"]) {
      const title = `${base}${kind}-template`;
      await face.place(title, readFileSync(`${REPO}/bags/lares/ha.ka.ba/lares/docs/pono/${kind}-template.mem`, "utf8"));
    }
  }, 60_000);

  for (const kind of ["mask-spirit", "tasked-spirit"]) {
    test(`${kind}: missing optional slots stay empty and extra sealed content stays out`, () => {
      const shrine = `lar:///ha.ka.ba/shrine/spirit/${kind}-fixture`;
      e.setTiddler({ title: shrine, text: "" });
      e.setTiddler({ title: `${shrine}#/entry`, text: "PUBLIC ENTRY" });
      e.setTiddler({ title: `${shrine}#/work-drives`, text: "PUBLIC WORK" });
      const render = () => e.wiki.renderTiddler("text/plain", `${base}${kind}-template#/card`, { variables: { currentTiddler: shrine } });
      const minimal = render();
      expect(minimal).toContain("PUBLIC ENTRY");
      if (kind === "tasked-spirit") expect(minimal).toContain("PUBLIC WORK");
      expect(minimal).not.toMatch(/error|exception|#\/mask-layer|#\/instances/i);
      e.setTiddler({ title: `${shrine}#/mask-layer`, text: "PUBLIC MASK" });
      e.setTiddler({ title: `${shrine}#/instances`, text: "PUBLIC INSTANCES" });
      e.setTiddler({ title: `${shrine}#/sealed`, text: "SECRET CONTENT" });
      const extra = render();
      expect(extra).toContain("PUBLIC ENTRY");
      if (kind === "mask-spirit") {
        expect(extra).toContain("PUBLIC MASK");
        expect(extra).toContain("PUBLIC INSTANCES");
      }
      expect(extra).not.toContain("SECRET CONTENT");
    });
  }
});
