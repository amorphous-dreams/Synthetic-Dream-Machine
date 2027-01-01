/**
 * e2e/a-guest-joins — Kai keeps no node. In a browser Kai accepts Mara's Nexus, reads the book she shares there and writes in it.
 *
 * Mara keeps a staged hearth. Kai's page comes from a plain file server that holds no house. A TCP relay stands before Mara's gate, so
 * her gate can go away while both vessels stand.
 *
 *   G1  Kai accepts with one passphrase, takes Mara's answer, and a wiki of Kai's own reads the book
 *   G2  Kai asks for the pen, Mara agrees, and each reads what the other wrote
 *   G3  Mara's gate goes away while Kai writes: the words wait through a reload, and reach Mara once it returns
 *
 * TWO STEPS NO PERSON CAN TAKE ON A PAGE YET: no pane takes the invitation or the answer, so `press` fires the event such a pane's
 * button would. The passphrase goes through the ceremony's own form (`armTestCustody`).
 */
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { connect, createServer, type AddressInfo, type Socket } from "node:net";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { awaitRendezvous, foundStagedHearth, openStaged, stageDir, stagedTarget, type CliResult, type LarInstance } from "../../../../tests/harness/instance.js";
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";
import { named, pageRested } from "./page-rest.js";
import { standPreview, vite } from "./preview.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

type Tw = { $tw: any; lares: any };
const BAG = "lar:///ha.ka.ba/bags/ford", SHORE = "ford-shore", STATE = "$:/temp/lares/nexuses";
const at = (word: string): string => `lar://${SHORE}/t.ford.ledger/${word}`, own = (word: string): string => `lar:///t.ford.ledger/${word}`;
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();

describe.skipIf(!stagedTarget)("a guest joins from a browser", () => {
  const sockets = new Set<Socket>(), lines: string[] = [];
  let open = true, port = 0, wire = 0, mara: LarInstance | undefined, preview: ChildProcess | undefined, browser: Browser | undefined, context: BrowserContext, page: Page, scratch = "", baseUrl = "";
  const relay = createServer((near) => {
    if (!open) { near.destroy(); return; }
    const far = connect(port, "127.0.0.1");
    for (const [one, other] of [[near, far], [far, near]] as const) { sockets.add(one); one.on("error", () => other.destroy()).on("close", () => { sockets.delete(one); other.destroy(); }); one.pipe(other); }
  });
  const cut = (): void => { open = false; for (const socket of sockets) socket.destroy(); };

  const until = async <T,>(what: string, read: () => Promise<T>, settled: (it: T) => boolean): Promise<T> => {
    let it = await read();
    // A press the vessel refused, or a panel the page could not draw, ends the walk by its own words.
    const looks = async (): Promise<T> => { while (!settled(it)) { const fault = lines.find((line) => /did not run:|did not take its|^\[pageerror\]/.test(line)); if (fault) throw new Error(`${what}: ${fault}`); await new Promise((done) => setTimeout(done, 500)); it = await read(); } return it; };
    return named(what, looks(), async () => ({ it, page: lines.slice(-6) }));
  };
  const did = async (...args: string[]): Promise<Record<string, any>> => {
    const r = await mara!.cli([...args, "json=true"]);
    if (r.json?.["ok"] !== true) throw new Error(`${args.slice(0, 3).join(" ")} refused: ${said(r).slice(-900)}`);
    return (r.json?.["data"] ?? {}) as Record<string, any>;
  };
  const maraReads = async (word: string): Promise<string> => said(await mara!.cli(["get", `title=${at(word)}`, "bag=ford", "mu=!0", "json=true"]));
  const maraWrites = (word: string, text: string) => did("put", `title=${at(word)}`, "bag=ford", "because=realm-book", `text=${text}`, "create=true", `fields=${JSON.stringify({ type: "text/plain" })}`);

  const stood = async (): Promise<void> => {
    await page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT })
      .catch((error: unknown) => { throw new Error(`the page never stood: ${String(error)}\n${lines.slice(-40).join("\n")}`); });
    await page.evaluate(() => (window as unknown as Tw).lares.painted);
  };
  const press = (verb: string, args: Record<string, string>): Promise<void> => page.evaluate(([v, a]) => {
    const { $tw } = window as unknown as Tw;
    for (const [name, value] of Object.entries(a)) $tw.wiki.addTiddler({ title: `$:/temp/walk/${name}`, text: value });
    const args = Object.keys(a).map((name) => `arg-${name}={{$:/temp/walk/${name}}}`).join(" ");
    $tw.rootWidget.invokeActionString(`<$action-setfield $tiddler="lar:///lararium.local.vm/verb/${v}" verb="${v}" lares-dispatch="1" ${args}/>`, $tw.rootWidget);
  }, [verb, args] as const);
  /** Kai's way to Mara, and the book on it, as the state tiddlers say. */
  const way = (): Promise<{ way: Record<string, string>; book: Record<string, string>; alerts: string[] }> => page.evaluate((state) => {
    const { $tw } = window as unknown as Tw, fields = (title: string | undefined) => title && $tw.wiki.getTiddler(title) ? { ...$tw.wiki.getTiddler(title).fields } : {};
    const [first] = $tw.wiki.getTiddlerList(state), [book] = first ? $tw.wiki.getTiddlerList(first) : [];
    return { way: fields(first), book: fields(book), alerts: $tw.wiki.filterTiddlers("[all[tiddlers]tag[$:/tags/Alert]]").map((t: string) => String($tw.wiki.getTiddlerText(t))) };
  }, STATE);
  const opensShore = async (): Promise<void> => {
    expect(await until("Kai's wiki opens", () => page.evaluate((word) => (window as unknown as Tw).lares.boot.state().stood.vessel.openWiki(word) as Promise<string | null>, SHORE), (why) => why === null)).toBeNull();
    await page.locator(".tc-sidebar-scrollable button", { hasText: /^Wikis$/ }).click();
    if (await page.evaluate((word) => (window as unknown as Tw).$tw.lares.wikis.get(word)?.status !== "open", SHORE)) {
      await page.locator("input.lar-wiki-word").fill(SHORE); await page.locator(".lar-wiki-open-word").click();
    }
    await page.waitForFunction((word) => (window as unknown as Tw).$tw.lares.wikis.get(word)?.status === "open", SHORE, { timeout: LIMIT });
  };
  const kaiReads = (word: string): Promise<string | null> => page.evaluate(([w, t]) => { const store = (window as unknown as Tw).$tw.lares.wikis.get(w).wiki; return store.tiddlerExists(t) ? String(store.getTiddlerText(t, "")) : null; }, [SHORE, own(word)] as const);
  const kaiWrites = (word: string, text: string): Promise<string> => page.evaluate(([title, words]) => (window as unknown as Tw).$tw.lares.call("put", { title, bag: "ford", because: "realm-book", text: words, create: "true" })
    .then((answer: unknown) => JSON.stringify(answer), (e: Error) => `refused: ${e.message}`), [at(word), text] as const);

  beforeAll(async () => {
    scratch = mkdtempSync(join(stageDir(), "a-guest-joins-"));
    const dist = join(scratch, "page");
    execFileSync(process.execPath, [vite, "build", "--outDir", dist, "--emptyOutDir"], { cwd: resolve(import.meta.dirname, "../.."), stdio: "ignore" });
    mara = await openStaged({ tag: "guest-mara", found: async (cli, root) => { await foundStagedHearth(cli, root, "ford-keeper"); } });
    if (!(await awaitRendezvous(mara))) throw new Error(`no rendezvous:\n${mara.bootLog().slice(-900)}`);
    port = mara.port; await new Promise<void>((done) => relay.listen(0, "127.0.0.1", done)); wire = (relay.address() as AddressInfo).port;
    await did("lar:///carriage.bag.creates", `bag=${BAG}`, "yes=true");
    await did("put", `title=${SHORE}:lar:///`, "create=true"); await did("wiki", "add-bag", SHORE, BAG);
    await did("nexus", "realm-bag", "ford");   // a book takes words by hand once a realm holds it
    await maraWrites("salt", "two sacks of salt");

    ({ child: preview, baseUrl } = await standPreview(dist));
    browser = await chromium.launch({ headless: true });
    context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 } }));
    await armTestCustody(context, "a-guest-joins");
    page = await context.newPage();
    page.on("console", (line) => { lines.push(line.text().slice(0, 400)); }); page.on("pageerror", (error) => { lines.push(`[pageerror] ${error.message}`); });
    await page.goto(baseUrl); await stood();
    await Promise.all([page.waitForEvent("load", { timeout: LIMIT }), page.evaluate(() => (window as unknown as Tw).lares.foundFace("kai"))]);
    await stood();
  });
  afterAll(async () => {
    if (process.env["LAR_WALK_LOG"]) writeFileSync(process.env["LAR_WALK_LOG"], `${lines.join("\n")}\n=== node\n${mara?.bootLog() ?? ""}`);
    await browser?.close(); preview?.kill("SIGTERM"); cut(); relay.close(); await mara?.stop();
    if (scratch) rmSync(scratch, { recursive: true, force: true });
  });

  test("G1: Kai accepts, takes the answer, and reads Mara's book", async () => {
    const invitation = (await mara!.cli(["nexus", "seal", "export", "json=false"])).stdout;
    await press("nexus-accept", { charter: invitation });
    const asked = await until("Kai's page shows what to hand over", way, ({ way: it }) => Boolean(it["answer"]));
    expect(asked.way["stands"]).toBe("asked");
    const answer = await did("nexus", "contract", asked.way["nym"]!, `sig=${asked.way["answer"]}`, `sync-url=ws://127.0.0.1:${wire}/ws`);
    await press("nexus-admit-take", { bundle: JSON.stringify(answer["bundle"]) });
    const there = await until("the book shows on Kai's page", way, ({ way: it, book }) => it["link"] === "connected" && Boolean(book["bag"]));
    expect(there.book).toMatchObject({ bag: BAG, pen: "no" });
    await press("init-wiki", { slug: SHORE });
    expect(await until("Kai's wiki stands", () => page.evaluate((word) => (window as unknown as Tw).lares.boot.state().stood.vessel.openWiki(word) as Promise<string | null>, SHORE), (why) => why === null)).toBeNull();
    await press("add-bag", { slug: SHORE, bagUrl: BAG });
    await opensShore();
    expect(await until("Kai reads Mara's page", () => kaiReads("salt"), (text) => text !== null)).toBe("two sacks of salt");
  });

  test("G2: Kai asks for the pen, Mara agrees, and each reads the other", async () => {
    await press("realm-bag", { bag: BAG, join: "true" });   // the whole address, as the panel shows it
    await until("Kai's page says the pen is asked", way, ({ book }) => book["pen"] === "asked");
    await until("Mara agrees", () => mara!.cli(["nexus", "realm-bag", "ford", "cosign=true", "json=true"]), (r) => r.json?.["ok"] === true);
    await until("Kai holds the pen", way, ({ book }) => book["pen"] === "yes");
    await until("Kai's words land", () => kaiWrites("barley", "Kai brings barley"), (answer) => !answer.startsWith("refused"));
    expect(await until("Mara reads Kai", () => maraReads("barley"), (text) => text.includes("Kai brings barley"))).toContain("Kai brings barley");
    await maraWrites("rope", "Mara lends rope");
    expect(await until("Kai reads Mara", () => kaiReads("rope"), (text) => text !== null)).toBe("Mara lends rope");
  });

  test("G3: Mara's gate goes away while Kai writes: the words wait, through a reload, and then reach her", async () => {
    cut();
    await until("Kai's link falls", way, ({ way: it }) => it["link"] !== "connected");
    expect(await kaiWrites("flax", "Kai cuts flax in the dark")).not.toMatch(/^refused/);
    await pageRested(page);
    expect(await maraReads("flax"), "CONTROL: Mara hears nothing").not.toContain("Kai cuts flax");
    await Promise.all([page.waitForEvent("load", { timeout: LIMIT }), page.reload()]);
    await stood(); await opensShore();
    for (const [word, text] of [["salt", "two sacks of salt"], ["rope", "Mara lends rope"], ["flax", "Kai cuts flax in the dark"]] as const) {
      expect(await until(`Kai still reads ${word}`, () => kaiReads(word), (it) => it !== null), word).toBe(text);
    }
    open = true;
    expect(await until("Mara reads what waited", () => maraReads("flax"), (text) => text.includes("Kai cuts flax"))).toContain("Kai cuts flax in the dark");
  });
});
