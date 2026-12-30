/**
 * THE RELEASE NOTICE WEARS THE HOUSE'S DRESS. The notice `canon-standing` raises for a release stands behind the corner's quiet mark with
 * the house's other notices, its one press sends the accept, and a `release-stop` reads as a plain reason with no press. The serving
 * device's canon offer keeps the core's rail.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { ACCEPT_RELEASE_MESSAGE, CANON_STANDING_TITLE, makeCanonStanding, RELEASE_WAITING_ALERT_PREFIX } from "../src/page/canon-standing.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "../../lararium-tw5/tests/test-wiki.js";

const BOARD = "lar:///ha.ka.ba/lararium/tw5/ui/notices-board", GLYPH = "lar:///ha.ka.ba/lararium/templates/hud/glyph";
const RAIL = "$:/core/ui/PageTemplate/alerts";
const FLOOR = "a".repeat(64), OTHER = "b".repeat(64), RELEASE = "c".repeat(64), NEXUS = "d".repeat(64);
const turn = async (): Promise<void> => { for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve)); };

describe.skipIf(!!wikiSkip)(`the release notice's dress${skipNote}`, () => {
  let engine: Awaited<ReturnType<typeof bootTestWiki>>;
  beforeAll(async () => { engine = await bootTestWiki(); });

  const paint = (text: string): string => {
    const tw = engine.$tw as any;
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}${text}`), { document: tw.fakeDocument });
    const host = tw.fakeDocument.createElement("div");
    root.render(host, null);
    return String(host.innerHTML);
  };
  const words = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

  /** A page whose vessel says `canon` and whose Nexus board reads `release`, with the board opened over every notice. */
  async function page(canon: { waiting: string | null }, release: unknown) {
    const tw = engine.$tw as any;
    for (const title of tw.wiki.filterTiddlers("[all[tiddlers]prefix[$:/temp/lares/]]")) tw.wiki.deleteTiddler(title);
    const standing = makeCanonStanding(async () => ({ ok: true }), { release: async () => release, accept: async () => ({ ok: true, pin: { manifest: FLOOR } }) });
    standing.seat({ wiki: tw.wiki, Tiddler: tw.Tiddler });
    standing.hear({ kind: "status", status: { canon: { floor: OTHER, engine: OTHER, peer: canon.waiting, waiting: canon.waiting, left: null, taken: null } } } as never);
    await turn();
    const glyph = paint(`<$transclude $tiddler="${GLYPH}" $mode="inline"/>`);
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/temp/lares/notices-open", list: tw.utils.stringifyList(tw.wiki.filterTiddlers("[prefix[$:/temp/lares/alert/]] [[$:/temp/lares/canon/standing]]")) }));
    return { tw, glyph, board: paint(`<$transclude $tiddler="${BOARD}" $mode="block"/>`), rail: paint(`{{${RAIL}}}`) };
  }
  const waits = { ok: true, nexus: NEXUS, newest: RELEASE, fastForward: true };

  test("a release waits: the mark counts one notice, the board holds its one press, and the rail draws none of it", async () => {
    const p = await page({ waiting: null }, waits);
    expect(p.glyph).toContain(`aria-label="1 notice stands"`);
    expect(p.board).toContain(`data-lar-alert-kind="release-waiting"`);
    expect(words(p.board)).toContain("Accept this release");
    expect(words(p.board)).toContain("An accept goes forward only");
    expect(words(p.rail)).not.toContain("Accept this release");
    expect(p.tw.wiki.tiddlerExists(`${RELEASE_WAITING_ALERT_PREFIX}${RELEASE}`)).toBe(true);
    expect(ACCEPT_RELEASE_MESSAGE).toBe("tm-lares-accept-release");
  });

  test("a canon offer alone keeps the core's rail and its take press", async () => {
    const p = await page({ waiting: FLOOR }, { ok: false });
    expect(words(p.rail)).toContain("Take it and boot this page again");
    expect(p.glyph).not.toContain("lar-notices-mark");
  });

  test("a release and a canon offer, on one floor or two: the release's one press alone", async () => {
    for (const waiting of [FLOOR, "e".repeat(64)]) {
      const p = await page({ waiting }, waits);
      expect(p.glyph).toContain(`aria-label="1 notice stands"`);
      expect(words(p.board)).toContain("Accept this release");
      expect(words(p.board) + words(p.rail)).not.toContain("Take it and boot this page again");
    }
  });

  test("a release this browser cannot accept reads as a plain reason, with the press withheld", async () => {
    const p = await page({ waiting: null }, { ok: true, nexus: NEXUS, newest: RELEASE, fastForward: false, descends: false });
    expect(p.tw.wiki.getTiddler(CANON_STANDING_TITLE).fields["release-stop"]).toContain("follows another line");
    expect(p.glyph).toContain(`aria-label="1 notice stands"`);
    expect(p.board).toContain(`data-lar-alert-kind="release-stop"`);
    expect(words(p.board)).toContain("follows another line than the one this browser accepted");
    expect(p.board).not.toContain("Accept this release");
  });
});
