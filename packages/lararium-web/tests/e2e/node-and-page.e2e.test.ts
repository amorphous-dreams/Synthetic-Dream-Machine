/**
 * e2e/node-and-page — one person, one face: a node vessel and a Chromium page write apart, then meet, and every word still reads.
 *
 * The page comes from the hearth itself, joins the hearth's face through the fleet-join road, and dials the hearth's gate at `/ws`
 * on its own origin. A plain TCP relay stands between them, so a cut wire leaves both vessels standing, each writing alone.
 *
 *   P1  the page reads the node's words over the wire, and the node reads the page's
 *   P2  one deletes a page while the other writes on in it, each way round: the delete stands, and the unseen words read as a draft
 *   P3  both make the wiki `garden` apart in one realm they share, a page each: one garden holds both pages, and P2 reads alike there
 *   P4  a person closes a draft on the page: it stays closed on both after the page loads again
 *   P5  a person claims a public name from the page, takes the claim down and puts it back, typing the face's card at each press
 *   P6  the page stays open while the house locks and opens, and while it rests and wakes: words written meanwhile cross, and no page loads again
 *
 * ONE STEP NO PERSON CAN TAKE ON A PAGE YET: the join pane seats on no page, so the test calls the vessel port's own `joinOffer`
 * and `joinAnswer`, and the answer turns the tab.
 *
 * No clock picks a side: each case asserts what stands, never whose write came later.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect, createServer, type AddressInfo, type Server, type Socket } from "node:net";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { wikiTitle } from "../../../lararium-mesh/src/wiki-title.js";
import { foundStagedHearth, openStaged, stageDir, stagedTarget, type CliResult, type LarInstance } from "../../../../tests/harness/instance.js";
import { mintStagedNexusKey } from "../../../../tests/harness/vessel-key.js";
import { unlockTestCustody } from "../../../../tests/harness/test-door.js";
import { armTestCustody, blankPaper } from "../../../lararium-node/dist/probes/browser-test-custody.js";
// @ts-expect-error — a plain module with no types of its own
import { houseCardSeed } from "../../../../tools/test-ward-route.mjs";
import { coldKeyCode } from "../../../lararium-mesh/src/cold-key-card.js";
import { pageRested } from "./page-rest.js";
import { LIMIT, reportsWaits, until as seen } from "./walk-waits.js";

const REPO = resolve(import.meta.dirname, "../../../.."), SLUG = "garden", REALM = "play";
const SERVES_ITS_PAGE = { LAR_PRONAOS_WEB_ROOT: join(REPO, "packages/lararium-web/dist"), LAR_PRONAOS_ARTIFACT_RECORD: join(REPO, ".pronaos-build/pronaos-artifact.json") };
type Tw = { $tw: any; lares: any };
interface Layer { readonly layer: string; readonly word: "daemon" | typeof SLUG; readonly wiki: string; readonly at: (word: string) => string }
const PRIVATE: Layer = { layer: "the private daemon layer", word: "daemon", wiki: "lar:///", at: (word) => `lar:///${word}` };
const GARDEN: Layer = { layer: "a named wiki", word: SLUG, wiki: `lar://${SLUG}/`, at: (word) => wikiTitle(SLUG, `lar:///${word}`) };

const OLD = "first line\nsecond line\nthird line";
const editedBy = (side: string): string => OLD.replace("second line", `${side} moved the second line`);
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();
const data = (r: CliResult): Record<string, unknown> => (r.json?.["data"] ?? {}) as Record<string, unknown>;

/** A TCP relay in front of one port. A cut wire drops every socket and answers no new one. */
class Wire {
  readonly #sockets = new Set<Socket>();
  #open = true;
  readonly #server: Server;
  to = 0;
  constructor() {
    this.#server = createServer((near) => {
      if (!this.#open) { near.destroy(); return; }
      const far = connect(this.to, "127.0.0.1");
      for (const [one, other] of [[near, far], [far, near]] as const) {
        this.#sockets.add(one);
        one.on("error", () => other.destroy()).on("close", () => { this.#sockets.delete(one); other.destroy(); });
        one.pipe(other);
      }
    });
  }
  async stand(): Promise<number> { await new Promise<void>((done) => this.#server.listen(0, "127.0.0.1", done)); return (this.#server.address() as AddressInfo).port; }
  cut(): void { this.#open = false; for (const socket of this.#sockets) socket.destroy(); }
  mend(): void { this.#open = true; }
  async close(): Promise<void> { this.cut(); await new Promise<void>((done) => { this.#server.close(() => done()); }); }
}

describe.skipIf(!stagedTarget)("a node and a Chromium page of one face write apart, then meet", () => {
  const wire = new Wire(), lines: string[] = [], paper = blankPaper();
  let node: LarInstance | undefined, first: LarInstance | undefined, woken: LarInstance | undefined, browser: Browser | undefined, context: BrowserContext, page: Page, scratch = "", origin = "";

  const until = <T,>(what: string, read: () => Promise<T>, settled: (it: T) => boolean): Promise<T> => seen(what, read, settled, lines);

  // ── the node, through its own CLI ──
  const ask = (...args: string[]): Promise<CliResult> => node!.cli([...args, "json=true"]);
  const act = async (...args: string[]): Promise<CliResult> => { const r = await ask(...args); expect(r.code, `${args.join(" ").slice(0, 160)}: ${said(r).slice(-900)}`).toBe(0); return r; };
  const nodeWrites = (title: string, text: string, create = false): Promise<CliResult> =>
    act("put", `title=${title}`, `text=${text}`, ...(create ? ["create=true", `fields=${JSON.stringify({ type: "text/plain" })}`] : []));

  // ── the page, through its own TiddlyWiki ──
  /** Nothing waits to leave the page: its writes rest at its vessel. */
  const rested = () => pageRested(page);
  /** A save the other wiki turned down leaves its words in a draft of the face's own wiki, so the page itself reads as if nothing was written: the alert says why. */
  const taken = async (): Promise<void> => {
    await rested();
    expect(await page.evaluate(() => (window as unknown as Tw).$tw.wiki.filterTiddlers("[prefix[$:/temp/lares/alert/far/]field:alert-kind[far-write]get[text]]") as string[]), "the other wiki takes what the page sends").toEqual([]);
  };
  /** The id the page's book leads the word garden to, or null where it leads nowhere yet; the daemon wiki goes by its own word. */
  const runs = (word: Layer["word"]): Promise<string | null> => word === "daemon" ? Promise.resolve(word) : page.evaluate((at) => (window as unknown as Tw).$tw.lares.wikis.wordOf(at) as string | null, `lar://${word}/`);
  const pageWrites = async (wiki: Layer["word"], title: string, text: string): Promise<void> => {
    await page.evaluate(([word, t, words]) => { const { $tw } = window as unknown as Tw, store = word === "daemon" ? $tw.wiki : $tw.lares.wikis.get(word).wiki;
      store.addTiddler(new $tw.Tiddler({ type: "text/plain" }, store.getTiddler(t), { title: t, text: words })); }, [await runs(wiki), title, text] as const);
    await taken();
  };
  const pageDeletes = async (wiki: Layer["word"], title: string): Promise<void> => {
    await page.evaluate(([word, t]) => { const { $tw } = window as unknown as Tw; (word === "daemon" ? $tw.wiki : $tw.lares.wikis.get(word).wiki).deleteTiddler(t); }, [await runs(wiki), title] as const);
    await taken();
  };

  // ── both, read alike ──
  interface Standing { readonly page: string | null; readonly drafts: readonly string[] }
  const nodeReads = async ({ wiki, at }: Layer, word: string): Promise<Standing> => {
    const r = await ask("get", `title=${at(word)}`, "mu=!0"), tiddler = data(r)["tiddler"] as { text?: unknown; fields?: { text?: unknown } } | null | undefined;
    if (r.code !== 0 || !tiddler) expect(said(r), `the node reads ${at(word)}`).toContain("not-found");
    const held = await act("get", `title=${wiki}`, `filter=[has[draft.of]] :filter[get[draft.of]match[lar:///${word}]]`, "fields=title,text,draft.of", "all=true");
    const entries = (data(held)["entries"] ?? []) as Array<{ fields?: { text?: unknown } }>;
    return { page: r.code === 0 && tiddler ? String(tiddler.text ?? tiddler.fields?.text ?? "") : null, drafts: entries.map((entry) => String(entry.fields?.text)).sort() };
  };
  const pageReads = async ({ word: wiki }: Layer, word: string): Promise<Standing> => page.evaluate(([w, t]) => {
    const { $tw } = window as unknown as Tw, store = w === "daemon" ? $tw.wiki : $tw.lares.wikis.get(w).wiki;
    const drafts = store.filterTiddlers("[all[tiddlers]has[draft.of]]").filter((d: string) => store.getTiddler(d).fields["draft.of"] === t).map((d: string) => String(store.getTiddlerText(d, "")));
    return { page: store.tiddlerExists(t) ? String(store.getTiddlerText(t, "")) : null, drafts: drafts.sort() };
  }, [await runs(wiki), `lar:///${word}`] as const);
  /** Both readings, once each settles and the two agree: the caller asserts what comes back. */
  const meet = (layer: Layer, word: string, settled: (at: Standing) => boolean): Promise<{ node: Standing; page: Standing }> =>
    until(layer.at(word), async () => ({ node: await nodeReads(layer, word), page: await pageReads(layer, word) }), (at) => settled(at.node) && settled(at.page) && JSON.stringify(at.node) === JSON.stringify(at.page));

  // ── the wire ──
  const crossing = (): Promise<string | null> => page.evaluate(() => ((window as unknown as Tw).lares.boot.state().stood.vessel.connectionState.getSnapshot().status) as string | null);
  const part = async (): Promise<void> => { wire.cut(); expect(await until("the page's dial falls", crossing, (at) => at !== "connected"), "CONTROL: the page stands offline").not.toBe("connected"); };
  const join_ = async (): Promise<void> => { wire.mend(); expect(await until("the page's dial returns", crossing, (at) => at === "connected")).toBe("connected"); };

  const stood = async (): Promise<void> => {
    const deadline = page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT });
    await deadline.catch(async (error: unknown) => { throw new Error(`the page never stood: ${String(error)}\n${lines.slice(-40).join("\n")}`); });
    await page.evaluate(() => (window as unknown as Tw).lares.painted);
  };
  /** The page makes a wiki in a realm by the card its own button presses. */
  const pageMakes = async (title: string): Promise<void> => {
    const at = "$:/temp/t-walk/made";
    await page.evaluate(([place, result]) => { const { $tw } = window as unknown as Tw;
      $tw.rootWidget.invokeActionString(`<$action-call $word="lar:///engine.place.makes" title="${place}" create="true" $result="${result}"/>`, $tw.rootWidget); }, [title, at] as const);
    const answer = await until(`the page makes ${title}`, () => page.evaluate((t) => ({ ...(window as unknown as Tw).$tw.wiki.getTiddler(t)?.fields }) as Record<string, string>, at), (said) => said["band"] !== undefined && said["band"] !== "owed");
    expect(answer, JSON.stringify(answer)).toMatchObject({ band: "answered" });
  };
  const gardenStands = (): Promise<string | undefined> => page.evaluate(() => { const { wikis } = (window as unknown as Tw).$tw.lares; return wikis.get(wikis.wordOf("lar://garden/"))?.status as string | undefined; });
  const opensGarden = async (): Promise<void> => {
    await until("the page's book knows the word garden", () => runs(SLUG), (id) => id !== null && id !== SLUG);
    await page.locator(".tc-sidebar-scrollable button", { hasText: /^Wikis$/ }).click();
    if (await gardenStands() !== "open") { await page.locator("input.lar-wiki-word").fill(SLUG); await page.locator(".lar-wiki-open-word").click(); }
    await until("the garden opens on the page", gardenStands, (status) => status === "open");
  };

  beforeAll(async () => {
    scratch = mkdtempSync(join(stageDir(), "node-and-page-"));
    node = await openStaged({ tag: "node-and-page", found: async (cli, root) => { await foundStagedHearth(cli, root, "hearth"); await mintStagedNexusKey(root); },
      daemonEnv: SERVES_ITS_PAGE });
    first = node; wire.to = node.port;
    origin = `localhost:${await wire.stand()}`;
    browser = await chromium.launch({ headless: true });
    context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 } }));
    await armTestCustody(context, "node-and-page", paper);
    page = await context.newPage();
    page.on("console", (line) => { lines.push(line.text().slice(0, 400)); }); page.on("pageerror", (error) => { lines.push(`[pageerror] ${error.message}`); });

    await page.goto(`http://${origin}/`); await stood();
    const file = (name: string): string => join(scratch, `${name}.json`);
    const offer = await node.cli(["fleet", "join", "offer", `out=${file("offer")}`]); expect(offer.code, said(offer)).toBe(0);
    const request = await page.evaluate((text) => (window as unknown as Tw).lares.boot.state().stood.vessel.joinOffer(text), readFileSync(file("offer"), "utf8")) as { text: string };
    writeFileSync(file("request"), request.text);
    const answer = await node.cli(["fleet", "join", "answer", file("request"), `sync-url=ws://${origin}/ws`, `out=${file("answer")}`]); expect(answer.code, said(answer)).toBe(0);
    // The landed answer turns the page to the joined face, and it loads again by itself.
    await Promise.all([page.waitForEvent("load"), page.evaluate((text) => { void (window as unknown as Tw).lares.boot.state().stood.vessel.joinAnswer(text); }, readFileSync(file("answer"), "utf8"))]);
    await stood();
  });
  // A case that stops midway leaves the wire whole for the next.
  beforeEach(() => { wire.mend(); });
  afterAll(async () => {
    if (process.env["LAR_WALK_LOG"]) writeFileSync(process.env["LAR_WALK_LOG"], `${lines.join("\n")}\n=== node\n${node?.bootLog() ?? ""}`);
    await browser?.close(); await wire.close(); await woken?.stopDaemonOnly(); await first?.stop();
    if (scratch) rmSync(scratch, { recursive: true, force: true });
  });

  /** P2 in one layer: the page deletes one title and writes on in another, while the node does the reverse. */
  const deletesAndEditsApart = async (layer: Layer, run: string): Promise<void> => {
    const pageLets = `t.walk.word/${run}/page-deletes`, nodeLets = `t.walk.word/${run}/node-deletes`;
    for (const word of [pageLets, nodeLets]) await nodeWrites(layer.at(word), OLD, true);
    for (const word of [pageLets, nodeLets]) expect((await meet(layer, word, (at) => at.page === OLD)).page, "CONTROL: both hold the page before they part").toEqual({ page: OLD, drafts: [] });
    await part();
    await pageDeletes(layer.word, `lar:///${pageLets}`); await nodeWrites(layer.at(pageLets), editedBy("the node"));
    await act("delete", `title=${layer.at(nodeLets)}`); await pageWrites(layer.word, `lar:///${nodeLets}`, editedBy("the page"));
    expect(await nodeReads(layer, pageLets), "CONTROL: the node hears no delete").toEqual({ page: editedBy("the node"), drafts: [] });
    expect(await pageReads(layer, nodeLets), "CONTROL: the page hears no delete").toEqual({ page: editedBy("the page"), drafts: [] });
    await join_();
    for (const [word, editor] of [[pageLets, "the node"], [nodeLets, "the page"]] as const) {
      const kept = { page: null, drafts: [editedBy(editor)] };
      expect.soft(await meet(layer, word, (at) => at.page === null && at.drafts.length > 0), `${layer.layer}: ${word}`).toEqual({ node: kept, page: kept });
    }
  };

  test("P1: the page stands in the hearth's own face, its dial reads connected, and words cross both ways", async () => {
    expect(await until("the page's dial", crossing, (at) => at === "connected")).toBe("connected");
    await nodeWrites(PRIVATE.at("t.walk.word/from-node"), "the node says", true);
    await pageWrites("daemon", "lar:///t.walk.word/from-page", "the page says");
    for (const [word, text] of [["from-node", "the node says"], ["from-page", "the page says"]] as const) {
      const stands = { page: text, drafts: [] };
      expect.soft(await meet(PRIVATE, `t.walk.word/${word}`, (at) => at.page === text), word).toEqual({ node: stands, page: stands });
    }
  });

  test("P5: a person claims a public name from the page, takes the claim down and puts it back, each by its card's address", async () => {
    const mine = (): Promise<{ board: string; names: Array<{ nym: string; word: string; stands: string }> }> => page.evaluate(() => {
      const { wiki } = (window as unknown as Tw).$tw, at = wiki.getTiddler("$:/temp/lares/face/names")?.fields ?? {};
      return { board: String(at.board ?? ""), names: (at.list ?? []).map((t: string) => wiki.getTiddler(t)?.fields ?? {}).map((f: Record<string, unknown>) => ({ nym: String(f["nym"] ?? ""), word: String(f["word"] || f["last-word"] || ""), stands: String(f["stands"] ?? "") })) };
    });
    // THIS DEVICE JOINED, so the key behind the name rests on the first one: the person types the card that house keeps.
    paper.card = coldKeyCode(houseCardSeed(join(node!.root, "hearth", "identity")));
    /** Press the card at `address` as a page's button does; the face's card goes into the window the page opens. */
    const press = async (address: string, args: Record<string, string>): Promise<void> => {
      const at = `$:/temp/t-walk/${address.split("/").at(-1)}`;
      await page.evaluate(([word, result, said]) => { const { $tw } = window as unknown as Tw;
        $tw.rootWidget.invokeActionString(`<$action-call $word="${word}" $result="${result}" ${Object.entries(said).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`, $tw.rootWidget); }, [address, at, args] as const);
      const answer = await until(`${address} answers`, () => page.evaluate((t) => { const f = (window as unknown as Tw).$tw.wiki.getTiddler(t)?.fields; return f ? { band: String(f.band), refused: f.refused, text: f.text } : null; }, at), (said) => said !== null && said.band !== "owed");
      expect(answer, `${address}: ${JSON.stringify(answer)}`).toMatchObject({ band: "answered" });
    };
    expect((await until("the board of names arrives", mine, (at) => at.board === "heard")).names, "CONTROL: no name of theirs stands yet").toEqual([]);
    await press("lar:///face.handle.publishes", { glamour: "Walking Guru" });
    const claimed = (await until("the claim stands", mine, (at) => at.names.some(({ stands }) => stands === "stands"))).names;
    expect(claimed).toMatchObject([{ word: "Walking Guru" }]);
    const { nym, word } = claimed[0]!;
    await press("lar:///face.claim.rests", { nym, word });
    expect((await until("the claim comes down", mine, (at) => at.names[0]?.stands !== "stands")).names).toMatchObject([{ nym, stands: "down" }]);
    await press("lar:///face.claim.returns", { nym, word });
    expect((await until("the claim shows again", mine, (at) => at.names[0]?.stands === "stands")).names).toMatchObject([{ nym, word: "Walking Guru" }]);
  });

  test("P2: a delete stands over words written apart, each way round, and those words read as a draft", () => deletesAndEditsApart(PRIVATE, "private"));

  test("P3: both make the wiki garden apart, and one garden holds both pages", async () => {
    // Both hold one realm before they part: two realms made apart stay two.
    await act("put", `title=${REALM}:lar:///`, "create=true");
    await until("the page hears of the realm", () => page.evaluate((word) => ((window as unknown as Tw).$tw.wiki.filterTiddlers("[prefix[$:/lares/names/]field:names[realm]get[caption]]") as string[]).includes(word), REALM), Boolean);
    await part();
    const nodeMakes = async (): Promise<unknown> => data(await act("put", `title=${REALM}:lar://${SLUG}/`, "create=true"))["wikiDocUrl"];
    const nodesOwn = await nodeMakes(); await nodeWrites(GARDEN.at("t.walk.word/node-plants"), "the node plants beans", true);
    await pageMakes(`${REALM}:lar://${SLUG}/`); await opensGarden(); const pagesOwn = await runs(SLUG); await pageWrites(SLUG, "lar:///t.walk.word/page-plants", "the page plants kalo");
    expect((await nodeReads(GARDEN, "t.walk.word/page-plants")).page, "CONTROL: the node hears nothing of the page's garden").toBeNull();
    expect(await pageReads(GARDEN, "t.walk.word/page-plants"), "CONTROL: the page holds its own words before the two meet").toEqual({ page: "the page plants kalo", drafts: [] });
    await join_();
    // THE TWO GARDENS GO ON AS A THIRD: each side leads the word there before either reads.
    await until("the page's garden turns to the joined one", () => runs(SLUG), (id) => id !== null && id !== SLUG && id !== pagesOwn);
    await until("the node's garden turns to the joined one", nodeMakes, (url) => typeof url === "string" && url !== nodesOwn);
    await opensGarden();
    for (const [word, text] of [["node-plants", "the node plants beans"], ["page-plants", "the page plants kalo"]] as const) {
      const stands = { page: text, drafts: [] };
      expect.soft(await meet(GARDEN, `t.walk.word/${word}`, (at) => at.page === text), word).toEqual({ node: stands, page: stands });
    }
  });

  test("P3: in that garden a delete stands over words written apart, each way round", () => deletesAndEditsApart(GARDEN, "garden"));

  test("P4: a draft closed on the page stays closed on both after the page loads again", async () => {
    const closed = { page: null, drafts: [] }, layers = [[PRIVATE, "private"], [GARDEN, "garden"]] as const;
    for (const [layer, run] of layers) for (const which of ["page-deletes", "node-deletes"]) {
      const word = `t.walk.word/${run}/${which}`, met = await meet(layer, word, (at) => at.drafts.length === 1);
      expect(met.page.drafts, "CONTROL: a draft stands to close").toHaveLength(1);
      const draft = await page.evaluate(([w, t]) => { const { $tw } = window as unknown as Tw, store = w === "daemon" ? $tw.wiki : $tw.lares.wikis.get(w).wiki;
        return store.filterTiddlers("[all[tiddlers]has[draft.of]]").find((d: string) => store.getTiddler(d).fields["draft.of"] === t) as string; }, [await runs(layer.word), `lar:///${word}`] as const);
      await pageDeletes(layer.word, draft);
      expect(await meet(layer, word, (at) => at.drafts.length === 0), "the close crosses").toEqual({ node: closed, page: closed });
    }
    await Promise.all([page.waitForEvent("load"), page.reload()]);
    await stood(); await opensGarden();
    for (const [layer, run] of layers) {
      // A word written each way after the load has crossed, so each vessel has asked its history and heard the other.
      await nodeWrites(layer.at(`t.walk.word/after/${run}-node`), "the node again", true); await pageWrites(layer.word, `lar:///t.walk.word/after/${run}-page`, "the page again");
      expect((await meet(layer, `t.walk.word/after/${run}-node`, (at) => at.page !== null)).page.page).toBe("the node again");
      expect((await meet(layer, `t.walk.word/after/${run}-page`, (at) => at.page !== null)).node.page).toBe("the page again");
      for (const which of ["page-deletes", "node-deletes"]) expect.soft({ node: await nodeReads(layer, `t.walk.word/${run}/${which}`), page: await pageReads(layer, `t.walk.word/${run}/${which}`) }, `${run}/${which} after the load`).toEqual({ node: closed, page: closed });
    }
  });

  test("P6: an open page outlives the house's lock and its rest, and words written meanwhile cross", async () => {
    const loads = (): Promise<unknown> => page.evaluate(() => (window as unknown as { kept?: unknown }).kept);
    await page.evaluate(() => { (window as unknown as { kept?: unknown }).kept = "since before the lock"; });
    /** The page writes while the house answers nothing; the house opens, and each then hears the other. */
    const overAn = async (away: string, leaves: () => Promise<void>, returns: () => Promise<void>): Promise<void> => {
      await leaves();
      await pageWrites("daemon", `lar:///t.walk.word/${away}/meanwhile`, "the page went on");
      await returns();
      expect((await meet(PRIVATE, `t.walk.word/${away}/meanwhile`, (at) => at.page !== null)).node.page, `${away}: the house hears the page`).toBe("the page went on");
      await nodeWrites(PRIVATE.at(`t.walk.word/${away}/after`), "the house again", true);
      expect((await meet(PRIVATE, `t.walk.word/${away}/after`, (at) => at.page !== null)).page.page, `${away}: the page hears the house`).toBe("the house again");
    };
    for (const turn of ["lock-one", "lock-two"]) {
      const custody = async (act: "lock" | "unlock"): Promise<void> => { expect(unlockTestCustody(node!.root, act).code, act).toBe(0); };
      await overAn(turn, () => custody("lock"), () => custody("unlock"));
    }
    await overAn("rest", () => node!.stopDaemonOnly(), async () => { node = woken = await openStaged({ tag: "node-and-page-wakes", root: first!.root, port: first!.port, found: async () => {}, daemonEnv: SERVES_ITS_PAGE }); });
    expect(await loads(), "no page loaded again").toBe("since before the lock");
  });
});
