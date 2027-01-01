/**
 * `lar:///engine.layer.reads` DRAWS A WIKI'S LAYERS, OR THE VESSEL'S SURVEY where the call names no wiki. The house awaits either verb and
 * the card's page draws its answer alike on every surface. A temp layer stands opt-in, so one at rest draws no fault.
 */
import { bagUri } from "@lararium/mesh/lar-uris";
import { twinsSaid, type ListedWiki } from "@lararium/mesh/book-reader";
import { beforeAll, describe, expect, test } from "vitest";
import { makeWikiRenderReactor, makeWikiStatusReactor } from "../src/tiddler-verbs.js";
import { callRig, reader, rig, type By, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///engine.layer.reads", W = "lar:///ha.ka.ba/wikis/works";
const DENIED = "cap-denied: no Keyhive document registered for this bag";

describe.skipIf(wikiSkip)(`the layers page${skipNote}`, () => {
  let r: CallRig, said: Record<string, unknown> | null = null, survey: { readonly wikis: unknown[]; readonly active: string[] } | null = null;
  const asked: Array<Record<string, unknown>> = [];
  const page = async (params: Record<string, unknown>, surface = "cli", by?: By): Promise<string> => String((await r.on(surface, CARD, params, by))["human"]);
  beforeAll(async () => {
    const works = await rig({ as: "works" });
    r = await callRig({ cards: [CARD], wikis: { works } });
    await r.seatCanon(works, CARD);
    const real = makeWikiStatusReactor(r.opts);
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    r.table.register("wiki-status", async (args, ctx) => { asked.push({ ...args }); return said ?? await real(args, ctx); });
    r.table.register("wiki-survey", async () => ({
      catalog: { wikis: survey?.wikis ?? [{ slug: "works", uri: "lar:///r/works", automergeUrl: "automerge:w", kind: "user", composition: "own", defaultDiffers: true }, { slug: "herm", uri: "lar:///r/herm", automergeUrl: null, canon: "floor" }, { slug: "bare", uri: "lar:///r/bare", automergeUrl: null }] },
      activation: { active: survey?.active ?? ["works", "herm"], held: ["herm"], activeSurface: "works", activationCap: 4, holdBudget: 3, holdBudgetSource: "default", holdBudgetNote: "the herm wiki did not read" },
      residency: { scope: "vessel", clockKind: "realm", pinned: Array.from({ length: 42 }, (_, i) => `automerge:p${i}`), wela: [{ url: "automerge:a", idleFor: 4 }, { url: "automerge:b" }], anuCount: 5, hotCap: 8 },
    }));
  });

  test("the live reactor's layers draw the same on every surface, and a reader's page says why the working layer refuses it", async () => {
    const drawn = await page({ title: "lar:///" });
    expect(drawn).toMatch(/^wiki: default {2}working layer: lar:\/\/\//);
    expect(drawn).toMatch(/^ {2}read \+ write lar:\/\/\/\S+ {2}<- a write lands here$/m);
    for (const surface of ["mcp", "tw5", "console"]) expect(await page({ title: "lar:///" }, surface), surface).toBe(drawn);
    expect(await page({ title: "lar:///" }, "cli", reader)).toMatch(/^ {2}read-only {4}lar:\/\/\/\S+ {2}<- a write lands here {2}\(read-only-seat\)$/m);
    expect(asked[0]).toMatchObject({ recipe: "default" });
    expect(await page({ title: "lar://works/" }, "mcp"), "a named wiki answers for itself").toMatch(/^wiki: works /);
  });

  test("each reach, a refused layer's reason, a temp layer at rest and one that takes writes", async () => {
    said = { address: "ahi-nalu:lar:///", recipe: "works", working: null, layers: [
      { bag: "lar:///ha.ka.ba/bags/works", mounted: "promotion-only", read: true, write: false }, { bag: `${W}/personal`, mounted: "writable", read: false, write: false, why: DENIED },
      { bag: `${W}/temp`, mounted: "writable", read: true, write: false, why: DENIED }, { bag: "lar:///ha.ka.ba/wikis/notes/temp", mounted: "writable", read: true, write: true }] };
    try {
      expect((await page({ title: "lar:///" })).split("\n")).toEqual([
        "wiki: ahi-nalu:lar:///  working layer: (none attached; no layer takes a write)",
        "  read-only    lar:///ha.ka.ba/bags/works",
        `  no reach     ${W}/personal  (${DENIED})`,
        `  temp (opt-in) ${W}/temp`,
        "  temp (opt-in) read + write lar:///ha.ka.ba/wikis/notes/temp",
      ]);
    } finally { said = null; }
  });

  test("a bag the wiki stacks and nothing here holds stands absent under the id it goes by, with who can cure it; a house bag at rest stays unsaid", async () => {
    const lore = bagUri(`id-${"a".repeat(26)}`), [...ids] = r.opts.composite.layerIds, order = [...ids].reverse();
    expect(await page({ title: "lar:///" })).not.toContain("absent");
    r.opts.composite.markUnreached([...order, lore, bagUri("lararium")], [lore, bagUri("lararium")]);
    try {
      const drawn = await page({ title: "lar:///" });
      expect(drawn.split("\n").filter((line) => line.includes("absent"))).toEqual([
        "  absent       id-aaaaaaaaaaaaaaaaaaaaaaaaaa  (this wiki reads from it, and it stands nowhere here; whoever made it can share it)"]);
      for (const surface of ["mcp", "tw5"]) expect(await page({ title: "lar:///" }, surface), surface).toBe(drawn);
    } finally { r.opts.composite.markUnreached(order, []); }
    expect(await page({ title: "lar:///" })).not.toContain("absent");
  });

  test("an address reads the same bare and as title=; two names for one wiki refuse", async () => {
    const line = (...more: string[]) => r.ask({ verb: "wiki status", words: ["wiki", "status", ...more], params: {}, surface: "cli" });
    expect((await line("lar://works/"))["human"]).toBe(await page({ title: "lar://works/" }));
    expect((await line("lar:///"))["human"]).toBe(await page({ title: "lar:///" }));
    await expect(line("lar:///", "lar://works/")).rejects.toThrow("word-unseated");
  });

  test("a bag names no wiki and refuses", async () => {
    await expect(page({ bag: "lararium" })).rejects.toThrow("wiki-not-anchored");
  });

  test("RED: the survey names each wiki by the word its person gave it, and its id stays beside", async () => {
    const id = `id-${"g".repeat(26)}`;
    survey = { wikis: [{ slug: id, uri: bagUri(id), automergeUrl: "automerge:g", kind: "user", called: "garden" }], active: [id, "herm"] };
    try {
      const lines = (await page({})).split("\n");
      expect(lines[1]).toBe(`  garden (user) ${bagUri(id)}`);
      expect(lines.slice(4, 6)).toEqual([`     garden  ${id}`, "  📌 herm"]);
    } finally { survey = null; }
  });

  test("RED: the survey names, in one line, each wiki every face of this house can still open, with the line that chooses who", async () => {
    const wiki = (n: string, called: string, more: Record<string, unknown> = {}): ListedWiki & Record<string, unknown> => ({ slug: `id-${n.repeat(26)}`, uri: bagUri(`id-${n.repeat(26)}`), automergeUrl: "automerge:g", kind: "user", called, ...more });
    const said = async (...wikis: unknown[]): Promise<string[]> => { survey = { wikis, active: ["herm"] }; try { return (await page({})).split("\n").filter((line) => line.includes("every face")); } finally { survey = null; } };
    expect(await said(wiki("m", "diary", { open: true }), wiki("t", "todo", { open: true }), wiki("s", "shed"))).toEqual(["  every face of this house can open: diary, todo. To choose who reads one: lares wiki share <wiki> read=<names>; read= with no name keeps it yours"]);
    expect(await said(wiki("s", "shed")), "CONTROL: a wiki somebody wrote a line for stays out").toEqual([]);
  });

  test("RED: two wikis under one word each say so, with the address that opens them; a name of my own ends the notice", async () => {
    const mine = `id-${"m".repeat(26)}`, theirs = `id-${"t".repeat(26)}`, KEY = "ab12cd34ef56";
    const wiki = (slug: string, more: Partial<ListedWiki> & { handed?: true; maker?: string }): ListedWiki & Record<string, unknown> => ({ slug, uri: bagUri(slug), automergeUrl: "automerge:g", kind: "user", ...more });
    const notices = async (...wikis: ListedWiki[]): Promise<string[]> => {
      survey = { wikis: [...twinsSaid(wikis)], active: ["herm"] };
      try { return (await page({})).split("\n").filter((line) => line.includes("goes by")); } finally { survey = null; }
    };
    const own = wiki(mine, { called: "notes" }), handed = { handed: true as const, maker: KEY, word: "Notes" };
    expect(await notices(own, wiki(theirs, handed))).toEqual([`    ↳ another wiki here goes by notes too; lar://${mine}/ opens this one`, `    ↳ another wiki here goes by Notes too; lar://${theirs}/ opens this one`]);
    expect(await notices(own, wiki(theirs, { ...handed, called: "marasnotes" }))).toEqual([]);
    expect(await notices(own, wiki(theirs, { ...handed, word: "garden" }))).toEqual([]);
    expect(await notices(own)).toEqual([]);
  });

  test("a call that names no wiki draws the survey", async () => {
    const before = asked.length, lines = (await page({})).split("\n");
    expect(asked).toHaveLength(before);
    expect(lines.slice(0, 12)).toEqual([
      "wikis (3):", "  works (user) lar:///r/works  composition: own (default differs)", "    ↳ automerge:w", "  herm lar:///r/herm",
      "    ↳ (canon read through the floor: no live document on this face, which holds no Kahu reach)", "  bare lar:///r/bare", "    ↳ (no doc)",
      "wela wikis (2/4; 📌 held, exempt from cooling; each other wiki cools to anu when idle):", "     works ◀ surface", "  📌 herm",
      "     daemon  (always live; it holds one slot of the cap and stands outside this list)",
      "  hold budget: 3, the default, moved by the herm wiki's $:/config/lares/wiki/hold-budget (the herm wiki did not read)",
    ]);
    expect(lines.slice(12, 14)).toEqual(["held grains (42):", "  automerge:p0"]);
    expect(lines.slice(-5)).toEqual(["  2 more stand unshown", "wela grains (2/8):", "  automerge:a  idle 4 rolls", "  automerge:b  idle unknown", "anu count: 5"]);
  });
});
