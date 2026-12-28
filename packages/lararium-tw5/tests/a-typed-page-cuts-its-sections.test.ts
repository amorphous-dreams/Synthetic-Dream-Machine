/**
 * A TYPED PAGE CUTS ITS SECTIONS.
 *
 * ── WHY ──────────────────────────────────────────────────────────────
 * A carrier that arrives through the deserializer lands as a page and one tiddler per section, and the frame stands on
 * that: a section's pencil, a result's fold, the beat grain. A memetic page typed in the editor landed whole, sections
 * inline, so its pencils drew with nothing behind them and beat read "This page holds no words yet" (seen in a browser on
 * a plain TiddlyWiki, lar:///ha.ka.ba/course/the-dial-stands-on-a-vanilla-wiki). No editor save cut sections anywhere.
 *
 * ── WHAT THIS HOLDS ──────────────────────────────────────────────────────────
 * The check mark's hook (`th-saving-tiddler`) cuts a memetic page with the deserializer's own cutter, on the grammar alone:
 * each section lands as its own tiddler and the page keeps a call to it. A section the new text omits stays; an unchanged
 * section takes no write; a sigil inside a code fence cuts nothing; a section that already stands takes the new words and
 * keeps its other fields; a rename in the same save lands the sections under the new name, in either hook order.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const TYPE = "text/memetic-wikitext+tiddlywiki";
const ahu = (slot: string, words: string): string => `<<~ ahu slot=\`${slot}\`>>\n\n${words}\n\n<<~/ahu>>`;
type Fields = Record<string, unknown>;
interface Tw { hooks: { invokeHook(name: string, next: unknown, draft?: unknown): { fields: Fields }; names: Record<string, unknown[]> }; Tiddler: new (...parts: unknown[]) => { fields: Fields } }

for (const skins of ["grammar", "house"] as const) {
  describe.skipIf(wikiSkip)(`a typed page cuts its sections, on the ${skins}${skipNote}`, () => {
    let e: TW5Engine, tw: Tw;
    const get = (title: string): Fields | undefined => (e.wiki.getTiddler(title) as { fields: Fields } | undefined)?.fields;
    /** The check mark: a draft of `of`, saved as `title` with `text`, through the hook, then landed as the navigator lands it. */
    const save = (of: string, text: string, title = of): Fields => {
      const draft = new tw.Tiddler({ title: `Draft of '${of}'`, "draft.of": of, "draft.title": title, type: TYPE, text });
      e.wiki.addTiddler(draft);
      const said = tw.hooks.invokeHook("th-saving-tiddler", new tw.Tiddler({ title, type: TYPE, text }), draft);
      e.wiki.addTiddler(said);
      (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler(`Draft of '${of}'`);
      return said.fields;
    };
    const writes = (run: () => void): string[] => {
      const seen: string[] = [], wiki = e.wiki as unknown as { addTiddler(t: unknown): void }, add = wiki.addTiddler;
      wiki.addTiddler = function (t: unknown) { seen.push(String((t as { fields?: Fields }).fields?.["title"] ?? (t as Fields)["title"])); return add.call(this, t); };
      try { run(); } finally { wiki.addTiddler = add; }
      return seen;
    };

    beforeAll(async () => { e = await bootTestWiki({ skins }); tw = e.$tw as unknown as Tw; });

    test("each section lands as its own tiddler and the page keeps a call to it", () => {
      const P = "lar:///ha.ka.ba/garden/typed/one";
      const page = save(P, `! One\n\n${ahu("#/entry", "Seed words.")}\n\n${ahu("#/close", "Closing words.")}`);
      expect(String(get(`${P}#/entry`)?.["text"])).toContain("Seed words.");
      expect(String(get(`${P}#/close`)?.["text"])).toContain("Closing words.");
      expect(String(page["text"])).not.toContain("Seed words.");
      expect(String(page["text"])).toContain("#/entry");
    });

    test("a section the new text omits stays, and an unchanged section takes no write", () => {
      const P = "lar:///ha.ka.ba/garden/typed/two";
      save(P, `${ahu("#/a", "First.")}\n\n${ahu("#/b", "Second.")}`);
      const seen = writes(() => { save(P, ahu("#/a", "First.")); });
      expect(String(get(`${P}#/b`)?.["text"])).toContain("Second.");
      expect(seen).not.toContain(`${P}#/a`);
    });

    test("a sigil inside a code fence cuts nothing", () => {
      const P = "lar:///ha.ka.ba/garden/typed/three";
      const text = "Shown, never cut:\n\n```\n" + ahu("#/shown", "Words.") + "\n```";
      expect(save(P, text)["text"]).toBe(text);
      expect(get(`${P}#/shown`)).toBeUndefined();
    });

    test("a section that already stands takes the new words and keeps its other fields", () => {
      const P = "lar:///ha.ka.ba/garden/typed/four";
      save(P, ahu("#/a", "Old words."));
      e.setTiddler({ ...(get(`${P}#/a`) as Record<string, string>), kept: "yes" });
      save(P, ahu("#/a", "New words."));
      expect(String(get(`${P}#/a`)?.["text"])).toContain("New words.");
      expect(get(`${P}#/a`)?.["kept"]).toBe("yes");
    });

    /** A file's own text, as a raw draft holds it. The seal names other words: a hand mended the file since. */
    const file = (page: string, body: string, close = "<<^ code=`&#x0003;` bcc=`ni:///sha-256;50Z-w7sZ7A-Jilaq1LLXJNXx7hrTMzcSyhC4mdMxnx0`>>\n\n<<^ code=`&#x0004;` to=`?`>>\n"): string =>
      "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>\n\n"
      + `<<^ code=\`&#x0001;\` namespace=\`x\` from=\`?\` to=\`${page}\`>>\n<<^ code=\`&#x0002;\`>>\n\n`
      + `\`\`\`toml meta\ncaption = "From the file"\ntitle = "${page}"\ntype = "${TYPE}"\n\`\`\`\n\n${body}\n\n${close}`;

    test("a whole file saves as the page it describes: its body, its header's fields, its sections", () => {
      const P = "lar:///ha.ka.ba/garden/typed/file", Q = "lar:///ha.ka.ba/garden/typed/file-moved";
      save(P, ahu("#/a", "Old words."));
      const page = save(P, file(P, `! Top\n\n${ahu("#/a", "Mended words.")}`));
      expect([page["title"], page["caption"], page["type"]]).toEqual([P, "From the file", TYPE]);
      expect(String(page["text"]).trim()).toBe(`! Top\n\n<<~ kahea ahu slot=\`${P}#/a\`>>`);
      expect(String(get(`${P}#/a`)?.["text"]).trim()).toBe("Mended words.");
      // No section inside, and another title typed for the page: the body still lands bare, under the title the hand gave.
      const moved = save(P, file(P, "Only words."), Q);
      expect([moved["title"], moved["caption"], String(moved["text"]).trim()]).toEqual([Q, "From the file", "Only words."]);
    });

    test("CONTROL: a torn file saves as typed, and a page of another type keeps a file's text whole", () => {
      const P = "lar:///ha.ka.ba/garden/typed/torn", torn = file(P, "Words.", "");
      expect(save(P, torn)["text"]).toBe(torn);
      const text = file(P, ahu("#/x", "Shown.")), plain = tw.hooks.invokeHook("th-saving-tiddler", new tw.Tiddler({ title: P, type: "text/plain", text }));
      expect(plain.fields["text"]).toBe(text);
      expect(get(`${P}#/x`)).toBeUndefined();
    });

    test("a draft cuts nothing", () => {
      const P = "lar:///ha.ka.ba/garden/typed/five";
      const said = tw.hooks.invokeHook("th-saving-tiddler", new tw.Tiddler({ title: `Draft of '${P}'`, "draft.of": P, type: TYPE, text: ahu("#/a", "Words.") }));
      expect(String(said.fields["text"])).toContain("Words.");
      expect(get(`${P}#/a`)).toBeUndefined();
    });

    for (const order of ["as booted", "turned"] as const) {
      test(`a rename in the same save lands the sections under the new name, hooks ${order}`, () => {
        const FROM = `lar:///ha.ka.ba/garden/typed/from-${order.replace(" ", "-")}`, TO = `lar:///ha.ka.ba/garden/typed/to-${order.replace(" ", "-")}`;
        save(FROM, `${ahu("#/a", "First.")}\n\n${ahu("#/b", "Second.")}`);
        const heard = tw.hooks.names["th-saving-tiddler"] ?? [];
        if (order === "turned") heard.reverse();
        try { save(FROM, `${ahu("#/a", "First, changed.")}\n\n${ahu("#/c", "Third.")}`, TO); } finally { if (order === "turned") heard.reverse(); }
        expect(String(get(`${TO}#/a`)?.["text"])).toContain("First, changed.");
        expect(String(get(`${TO}#/c`)?.["text"])).toContain("Third.");
        expect(get(`${FROM}#/a`)).toBeUndefined();
        expect(get(`${FROM}#/c`)).toBeUndefined();
        // The house carries an omitted section along; the grammar alone leaves it where it stood.
        expect(String(get(`${skins === "house" ? TO : FROM}#/b`)?.["text"])).toContain("Second.");
      });
    }
  });
}
