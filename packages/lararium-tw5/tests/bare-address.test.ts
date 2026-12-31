/**
 * bare-address — a local `lar:///` address standing bare in prose reads as a link: the core counts it, Relink carries it through a
 * rename, and words once said keep the old name.
 */
import { beforeEach, describe, expect, test } from "vitest";
import { nextBareAddress, writeAddress } from "../src/bare-address.js";
import { DAEMON, MEME, PERSONAL, rig, type Rig } from "./door-rig.js";
import { bootTestWiki, renderWikitext, skipNote, wikiSkip } from "./test-wiki.js";

const read = (source: string): string[] => {
  const out: string[] = [];
  for (let at = 0, found = nextBareAddress(source, at); found; found = nextBareAddress(source, at)) { out.push(found.address); at = found.end; }
  return out;
};

describe("where a bare address starts and ends", () => {
  test("a sentence keeps its own marks", () => {
    expect(read("See lar:///t/a. Then (lar:///t/b), ''lar:///t/c'' and //lar:///t/d//; last lar:///t/e(f)#/g! lar:///t/h's [x](lar:///t/i)- lar:///t/j!!text lar:///t/k&gt;")).toEqual(["lar:///t/a", "lar:///t/b", "lar:///t/c", "lar:///t/d", "lar:///t/e(f)#/g", "lar:///t/h", "lar:///t/i", "lar:///t/j", "lar:///t/k"]);
  });
  test("a pattern, a prefix, a template and another island's address stay plain words", () => {
    expect(read("lar:///t/… lar:///t/* lar:///t/$(name)$ lar:///t/ lar:///t/<pet> herm:lar:///t/a lar://herm/t/a ~lar:///t/a")).toEqual([]);
  });
  test("a new name that cannot stand bare takes link brackets, and one that fits neither answers null", () => {
    expect(writeAddress("lar:///t/new", " ", ".")).toBe("lar:///t/new");
    expect(writeAddress("Plain Title", " ", ".")).toBe("[[Plain Title]]");
    expect(writeAddress("a]]b", " ", ".")).toBeNull();
  });
});

describe.skipIf(wikiSkip)(`the wiki reads a bare address as a link${skipNote}`, () => {
  test("it draws one link, the core counts it both ways, and code, brackets and sigils keep their own reading", async () => {
    const type = "text/memetic-wikitext+tiddlywiki";
    const engine = await bootTestWiki({ tiddlers: [
      { title: "Bare", type, text: "See lar:///t/one#/a, then lar:///t/two." },
      { title: "Coded", type, text: "`lar:///t/one`\n\n```\nlar:///t/one\n```\n" },
      { title: "Linked", type, text: "[[lar:///t/one]] [[words of lar:///t/two|lar:///t/one]]" },
      { title: "Sigil", type, text: "<<~ loulou uri=`lar:///t/one`>>" },
    ] });
    const links = (title: string): string[] => engine.wiki.filterTiddlers(`[[${title}]links[]]`);
    expect(links("Bare")).toEqual(["lar:///t/one#/a", "lar:///t/two"]);
    expect(links("Coded")).toEqual([]);
    expect(links("Linked")).toEqual(["lar:///t/one"]);
    expect(links("Sigil")).toEqual([]);
    expect(engine.wiki.filterTiddlers("[[lar:///t/two]backlinks[]]")).toEqual(["Bare"]);
    const html = renderWikitext(engine, "Go to lar:///t/two. Now.");
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain(">lar:///t/two</a>. Now.");
  });
});

describe.skipIf(wikiSkip)(`an address of another island draws as its own words${skipNote}`, () => {
  test.each([
    "lar://forge/", "lar://forge/t/a", "herm:lar:///t/a", "elyncia:lar://kahu@forge/t.u.v/a#/slot", "lar:///t/", "lar:///t/…", "lar://forge/#HelloThere", "lar://…",
  ])("%s keeps its slashes, and the links after it stay links", async (address) => {
    const engine = await bootTestWiki({ tiddlers: [{ title: "Page", type: "text/memetic-wikitext+tiddlywiki", text: `From ${address} to ${address}, see [[Hello]] and lar:///t/b.` }] });
    expect(engine.wiki.filterTiddlers("[[Page]links[]]")).toEqual(["Hello", "lar:///t/b"]);
    const html = renderWikitext(engine, `From ${address} to ${address}, see [[Hello]].`);
    expect(html).toContain(`From ${address} to ${address}, see <a `);
    expect(html).not.toContain("<em>");
  });
  test("a placeholder, a slant around it and a slant after it keep their own reading", async () => {
    const engine = await bootTestWiki();
    expect(renderWikitext(engine, "a lar://<wiki>/ then [[Hello]]")).toContain("a lar://<wiki>/ then <a ");
    expect(renderWikitext(engine, "//read lar://forge/t now// or //later//")).toContain("<em>read lar://forge/t now</em> or <em>later</em>");
    expect(renderWikitext(engine, "`lar://forge/`")).toContain("<code>lar://forge/</code>");
  });
});

describe.skipIf(wikiSkip)(`a rename carries a bare address${skipNote}`, () => {
  const FROM = "lar:///t/moves", TO = "lar:///t/moved";
  let r: Rig;
  beforeEach(async () => { r = await rig({ shore: true, personal: true, relink: true }); });

  test("prose follows; words once said keep the old name while their tag follows", async () => {
    const said = "lar:///ha.ka.ba/shrine/spirit/tern/tern.reads.water/ah/00000001", note = "lar:///ha.ka.ba/shrine/daemon/abababababab/ah/00000001", filed = "lar:///ha.ka.ba/memory/hooili/x-1";
    await r.seat(DAEMON,
      { title: FROM, text: "moves" },
      { title: "Prose", text: `Read ${FROM}, and ${FROM}#/a.` },
      { title: said, text: `I read ${FROM}.` },
      { title: note, text: `Why does ${FROM} end here?`, "note-of": FROM },
      { title: filed, text: `It named ${FROM}.`, tags: `[[${FROM}]]` },
    );
    const out = await r.rename({ title: FROM, to: TO }) as { decision: string; relinked: string[] };
    expect(out.decision).toBe("renamed");
    expect([...out.relinked].sort()).toEqual(["Prose", filed, note]);
    expect(r.text("Prose")).toBe(`Read ${TO}, and ${TO}#/a.`);
    expect(r.text(said)).toBe(`I read ${FROM}.`);
    expect(r.fields(note)).toMatchObject({ text: `Why does ${FROM} end here?`, "note-of": TO });
    expect(r.text(filed)).toBe(`It named ${FROM}.`);
    expect(r.fields(filed)!["tags"]).toBe(TO);
  });

  test("a draft in the page's own layer follows it; one open in another layer stays as it stands and stops no rename", async () => {
    await r.seat(DAEMON, { title: FROM, text: "moves" }, { title: "Waits", text: "Half.", "draft.of": FROM, "draft.title": FROM });
    await r.seat(PERSONAL, { title: "Typing", text: `Half, and ${FROM}.`, "draft.of": FROM, "draft.title": FROM });
    expect(await r.rename({ title: FROM, to: TO })).toMatchObject({ decision: "renamed", relinked: ["Waits"], skipped: 1 });
    expect(r.fields("Waits")).toMatchObject({ text: "Half.", "draft.of": TO, "draft.title": TO });
    expect(r.fields("Typing")).toMatchObject({ text: `Half, and ${FROM}.`, "draft.of": FROM, "draft.title": FROM });
  });

  test("a rename the page makes, past the door, keeps said words too: the engine's own hook holds the law", async () => {
    const said = "lar:///ha.ka.ba/lares/oracle/casts/asked-1";
    await r.seat(DAEMON, { title: FROM, text: "moves" }, { title: "Prose", text: `Read ${FROM}.` }, { title: said, text: `I read ${FROM} and [[${FROM}]].` });
    const stood = r.wiki.getTiddler(said);
    (r.wiki as unknown as { renameTiddler(from: string, to: string): void }).renameTiddler(FROM, TO);
    expect(r.text("Prose")).toBe(`Read ${TO}.`);
    expect(r.wiki.getTiddler(said), "the record stands untouched, its date with it").toBe(stood);
  });

  test("a rename the page makes carries the meme's sections, and each link to a section follows", async () => {
    const words = (root: string) => `See [[${root}#/a]] and ${root}#/a, by ${root}.`;
    await r.family("a");
    await r.seat(DAEMON, { title: "Reader", text: words(MEME) });
    const section = r.text(`${MEME}#/a`);
    expect(section).toContain("body of a");
    (r.wiki as unknown as { renameTiddler(from: string, to: string): void }).renameTiddler(MEME, TO);
    expect(r.wiki.getTiddler(`${MEME}#/a`)).toBeUndefined();
    expect(r.text(`${TO}#/a`)).toBe(section);
    expect(r.text("Reader")).toBe(words(TO));
  });

  test("RED a rename here leaves the same path in another realm or wiki alone", async () => {
    const far = `See elyncia:${FROM} and lar://notes/${FROM.slice("lar:///".length)}, `;
    await r.seat(DAEMON, { title: FROM, text: "moves" }, { title: "Far", text: `${far}then ${FROM}.` }, { title: "Only far", text: far });
    expect(await r.rename({ title: FROM, to: TO })).toMatchObject({ decision: "renamed", relinked: ["Far"] });
    expect(r.text("Far")).toBe(`${far}then ${TO}.`);
    expect(r.text("Only far")).toBe(far);
  });

  test("links carried alone move no section: the root still stands", async () => {
    await r.family("a");
    (r.wiki as unknown as { relinkTiddler(from: string, to: string): void }).relinkTiddler(MEME, TO);
    expect(r.text(`${MEME}#/a`)).toContain("body of a");
    expect(r.wiki.getTiddler(`${TO}#/a`)).toBeUndefined();
  });

  test.each([["a meme", MEME, TO], ["one section alone", `${MEME}#/a`, `${MEME}#/b`]])("every way a tiddler names a section follows a rename of %s", async (_what, from, to) => {
    const at = `${MEME}#/a`, after = to + at.slice(from.length);
    const forms = (title: string): Record<string, string>[] => [
      ...["<<~ loulou uri=`@`>>", "<<~ kahea ahu slot=`@`>>", "[[@]]", "{{@}}", "@", '<$transclude $tiddler="@"/>', '<$list filter="[[@]get[text]]"/>',
        '<$lar-wiki address="@"/>', '<$action-meme-place uri="@"/>', '<$edit-lar-text tiddler="@"/>'].map((form) => ({ text: form.replace("@", title) })),
      ...["about", "forward-to", "prev", "caused-by", "note-of"].map((field) => ({ text: "words", [field]: title })),
    ];
    await r.family("a");
    await r.seat(DAEMON, ...forms(at).map((fields, n) => ({ title: `Form ${n}`, ...fields })));
    (r.wiki as unknown as { renameTiddler(from: string, to: string): void }).renameTiddler(from, to);
    const { modified: _date, title: _title, ...first } = r.fields("Form 0")!;
    expect(first["text"]).toBe(`<<~ loulou uri=\`${after}\`>>`);
    for (const [n, wanted] of forms(after).entries()) expect(r.fields(`Form ${n}`), JSON.stringify(wanted)).toMatchObject(wanted);
    expect(r.text(from === MEME ? TO : MEME)).toContain(after);
  });
});
