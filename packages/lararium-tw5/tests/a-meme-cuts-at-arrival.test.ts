/**
 * A MEME CUTS AT ARRIVAL. A memetic page that reaches a wiki through TiddlyWiki's import (a JSON file, a paste, a drag from
 * another wiki) may carry its sections inside its text. The frame draws a section from the section's own tiddler, so such a
 * page drew empty brackets, and a section's save landed beside words the page still held
 * (lar:///ha.ka.ba/kina/an-uncut-meme-draws-empty-sections). The import's own hook (`th-importing-tiddler`) hands the page
 * to the cutter the check mark uses: each section lands as its own tiddler and the page keeps a call to it.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const TYPE = "text/memetic-wikitext+tiddlywiki", PAGE = "lar:///ha.ka.ba/garden/notes/arrived";
const ahu = (slot: string, words: string): string => `<<~ ahu slot=\`${slot}\`>>\n\n${words}\n\n<<~/ahu>>`;
type Fields = Record<string, unknown>;
interface Tw { hooks: { invokeHook(name: string, next: unknown): { fields: Fields } }; Tiddler: new (...parts: unknown[]) => { fields: Fields } }

describe.skipIf(wikiSkip).each(["grammar", "house"] as const)(`a meme cuts at arrival, on the %s plugin${skipNote}`, (skins) => {
  let e: TW5Engine, tw: Tw;
  const get = (title: string): Fields | undefined => (e.wiki.getTiddler(title) as { fields: Fields } | undefined)?.fields;
  /** One tiddler through the import, as the navigator lands it: the hook, then the store. */
  const arrive = (fields: Fields): Fields => { const said = tw.hooks.invokeHook("th-importing-tiddler", new tw.Tiddler(fields)); e.wiki.addTiddler(said); return said.fields; };

  beforeAll(async () => { e = await bootTestWiki({ skins }); tw = e.$tw as unknown as Tw; });

  test("an imported memetic page lands as a page and one tiddler per section, each with its words", () => {
    const landed = arrive({ title: PAGE, type: TYPE, text: `! Arrived\n\n${ahu("#/one", "First words.")}\n\n${ahu("#/two", "Second words.")}` });
    expect(get(`${PAGE}#/one`)?.["text"]).toContain("First words.");
    expect(get(`${PAGE}#/two`)?.["text"]).toContain("Second words.");
    expect(String(landed["text"])).not.toContain("First words.");
    expect(String(get(PAGE)?.["text"])).toContain("#/one");
  });

  test("the arrived page draws its sections' words", () => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\n<$tiddler tiddler="${PAGE}"><$transclude $tiddler="$:/core/ui/ViewTemplate/body" $mode="block"/></$tiddler>` });
    const html = e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
    expect(html).toContain("First words.");
    expect(html).toContain("Second words.");
  });

  test("kilo's `sections` pass cuts a page no hook heard, once, and leaves every other record as it stands", () => {
    const at = `${PAGE}/unheard`, passes = (tw as unknown as { lares: { kiloPasses: Array<{ name: string; hears(titles: string[], view: unknown): boolean; run(view: unknown, titles: string[]): void }> } }).lares.kiloPasses;
    const pass = passes.find((one) => one.name === "sections")!, count = (title: string) => (e.wiki as unknown as { getChangeCount(title: string): number }).getChangeCount(title);
    const drafted = { title: "Draft of 'y'", "draft.of": "y", type: TYPE, text: ahu("#/one", "Still typing.") };
    e.setTiddler({ title: at, type: TYPE, text: `! Unheard\n\n${ahu("#/one", "First words.")}` }); e.setTiddler(drafted);
    expect(pass.hears(["Plain words"], null)).toBe(false);
    expect(pass.hears([at], null)).toBe(true);
    pass.run(null, [at, drafted.title]);
    expect(get(`${at}#/one`)?.["text"]).toContain("First words.");
    expect(String(get(at)?.["text"])).not.toContain("First words.");
    expect(get(drafted.title)?.["text"]).toBe(drafted.text);
    const stood = count(at);
    pass.run(null, [at, `${at}#/one`]);
    expect(count(at), "a page already cut takes no write").toBe(stood);
  });

  test("a page no cut can honour lands as written, every word in place, and the import listing says which mark stopped it", () => {
    const upgraders = (titles: string[], tiddlers: Record<string, Fields>) => (e.wiki as unknown as { invokeUpgraders(t: string[], f: Record<string, Fields>): Record<string, string> }).invokeUpgraders(titles, tiddlers);
    for (const [kind, text, mark] of [
      ["twice", `${ahu("#/dup", "First dup.")}\n\n${ahu("#/dup", "Second dup.")}`, "ahu-repeated-slot #/dup"],
      ["open", `${ahu("#/one", "Closed.")}\n\n<<~ ahu slot=\`#/two\`>>\n\nNever closed.`, "ahu-unbalanced-open #/two"],
      ["torn", `<<^ code=\`&#x0001;\` from=\`?\` to=\`${PAGE}/torn\`>>\n\`\`\`toml meta\nuri-path = "x"\n\`\`\`\n<<^ code=\`&#x0002;\`>>\n\n${ahu("#/one", "In a torn page.")}\n`, "meta"],
    ] as const) {
      const title = `${PAGE}/${kind}`, fields = { title, type: TYPE, text };
      expect(upgraders([title], { [title]: fields })[title], kind).toContain(mark);
      expect(arrive(fields)["text"], kind).toBe(text);
      expect([get(`${title}#/dup`), get(`${title}#/one`)], kind).toEqual([undefined, undefined]);
    }
    const sound = { title: `${PAGE}/sound`, type: TYPE, text: ahu("#/one", "Sound.") };
    expect(upgraders([sound.title], { [sound.title]: sound })[sound.title], "CONTROL: a sound page draws no message").toBeUndefined();
  });

  test("a section arriving with a field of its own gives it to the section that stands, whose stamps and other fields stay", () => {
    const at = `${PAGE}/fielded`, meta = (caption: string) => ahu("#/one", `\`\`\`toml meta\ncaption = "${caption}"\nmodified = "20200101000000000"\n\`\`\`\n\nSame words.`);
    e.setTiddler({ title: `${at}#/one`, type: TYPE, text: "Same words.", caption: "First", keeper: "kept", modified: "20250101000000000" });
    arrive({ title: at, type: TYPE, text: meta("Second") });
    const stands = get(`${at}#/one`)!;
    expect([stands["caption"], stands["keeper"], (stands["modified"] as Date).getUTCFullYear()]).toEqual(["Second", "kept", 2025]);
  });

  test("a page of another type, a draft and a page with no section arrive as sent", () => {
    const plain = `! Plain\n\n${ahu("#/one", "Stays inline.")}`;
    expect(arrive({ title: "Plain arrival", type: "text/vnd.tiddlywiki", text: plain })["text"]).toBe(plain);
    expect(arrive({ title: "Draft of 'x'", "draft.of": "x", type: TYPE, text: plain })["text"]).toBe(plain);
    expect(arrive({ title: "lar:///ha.ka.ba/garden/notes/bare", type: TYPE, text: "No sections here." })["text"]).toBe("No sections here.");
    expect(get("Plain arrival#/one")).toBeUndefined();
  });

  test("a section that already stands takes the arriving words and keeps its other fields", () => {
    e.setTiddler({ title: `${PAGE}#/one`, type: TYPE, text: "Old words.", keeper: "kept" });
    arrive({ title: PAGE, type: TYPE, text: `! Arrived\n\n${ahu("#/one", "Newer words.")}` });
    expect(get(`${PAGE}#/one`)?.["text"]).toContain("Newer words.");
    expect(get(`${PAGE}#/one`)?.["keeper"]).toBe("kept");
    expect(get(`${PAGE}#/two`)?.["text"]).toContain("Second words.");
  });
});
