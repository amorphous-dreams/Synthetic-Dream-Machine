/**
 * residue-view: THE HERM SHOWS THE RATIO ACROSS LANES AND CREST (lar:///ha.ka.ba/kahua/memory/work/residue-gauge act 3).
 * The view reads the herm's tally and row records; it renders a list per lane, one line per crest, tracked over time.
 */
import { describe, expect, test } from "vitest";
import { bootTestWiki, wikiSkip, skipNote, GLOBAL_IMPORT } from "./test-wiki.js";

const ROOT = "lar:///ha.ka.ba/herm/residue";
const row = (lane: string, crest: string, written: number, standing: number, gems: number) => ({
  title: `${ROOT}/row/${lane}/${crest}`, lane, crest, "written-bytes": String(written), "standing-bytes": String(standing),
  ratio: (standing / written).toFixed(4), gems: String(gems), "gem-bytes": String(gems * 40),
});

describe.skipIf(!!wikiSkip)(`the herm residue view${skipNote}`, () => {
  test("RED: a list per lane, one line per crest in crest order, each naming its ratio and gems; open tallies list apart", async () => {
    const engine = await bootTestWiki({ tiddlers: [
      row("ferry", "20261203T2", 1000, 500, 2), row("ferry", "20261203T1", 1000, 250, 1), row("tern", "20261203T1", 400, 40, 0),
      { title: `${ROOT}/tally/ferry`, lane: "ferry", "written-bytes": "321", writes: "4" },
      { title: `${ROOT}/tally/tern`, lane: "tern", "written-bytes": "0", writes: "0" },
    ] });
    engine.setTiddler({ title: "$:/test/residue-host", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}{{${ROOT}}}` });
    const html = engine.wiki.renderTiddler("text/html", "$:/test/residue-host").replace(/\s+/g, " ");
    expect(html).toContain("ferry");
    expect(html).toContain("tern");
    // Ferry's crests read in order: 0.2500 before 0.5000.
    expect(html.indexOf("0.2500")).toBeGreaterThan(-1);
    expect(html.indexOf("0.2500")).toBeLessThan(html.indexOf("0.5000"));
    expect(html).toContain("0.1000");
    expect(html).toContain("250 of 1000 bytes");
    expect(html).toContain("2 gem(s)");
    // The open tally with writing in it lists; a closed one (zero written) does not.
    expect(html).toContain("321");
    expect(html.match(/<td>tern<\/td>/g) ?? []).toHaveLength(0);
  });
  test("RED: with no row the view says no crest has read a ratio yet", async () => {
    const engine = await bootTestWiki();
    engine.setTiddler({ title: "$:/test/residue-host", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}{{${ROOT}}}` });
    expect(engine.wiki.renderTiddler("text/html", "$:/test/residue-host")).toContain("No crest has read a ratio yet");
  });
});
