/**
 * e2e/a-guest-joins-by-the-pane — Kai keeps no node. In a browser Kai accepts Mara's Nexus, reads the book she shares there and writes in it,
 * pressing the Join pane's own buttons and pasting every paper in its own boxes. Mara keeps a staged hearth, at a terminal.
 *
 * Kai's page comes from a plain file server that holds no house. A TCP relay stands before Mara's gate, so her gate can go away while both
 * vessels stand.
 *
 *   G1  Kai pastes the invitation, reads its fingerprint, accepts, pastes Mara's answer, and one press opens the lent book
 *   G2  Kai asks for the pen on the pane, Mara agrees, and each reads what the other wrote
 *   G3  Mara's gate goes away while Kai writes: the words wait through a reload, and reach Mara once it returns
 *
 * Pictures and console lines rest under `test-results/a-guest-joins-by-the-pane`; every id, key and pasted paper stays masked.
 */
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { connect, createServer, type AddressInfo, type Socket } from "node:net";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from "playwright";
import { awaitRendezvous, foundStagedHearth, openStaged, stageDir, stagedTarget, type CliResult, type LarInstance } from "../../../../tests/harness/instance.js";
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";
import { named, pageRested } from "./page-rest.js";
import { standPreview, vite } from "./preview.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

type Tw = { $tw: any; lares: any };
const SHORE = "ford-shore", LEDGER = "maras-ledger", STATE = "$:/temp/lares/nexuses";
const at = (wiki: string, word: string): string => `lar://${wiki}/t.ford.ledger/${word}`, own = (word: string): string => `lar:///t.ford.ledger/${word}`;
const OUT = resolve(import.meta.dirname, "../../test-results/a-guest-joins-by-the-pane");
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();

describe.skipIf(!stagedTarget)("a guest joins by the pane", () => {
  const sockets = new Set<Socket>(), lines: string[] = [];
  /** Mara's book as she made it, and Kai's wiki by the id his press answered. He calls that wiki by a word of his own. */
  let BAG = "", HIS = "";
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
  const maraReads = async (word: string): Promise<string> => said(await mara!.cli(["get", `title=${at(SHORE, word)}`, "bag=ford", "json=true"]));
  const maraWrites = (word: string, text: string) => did("put", `title=${at(SHORE, word)}`, "bag=ford", "because=realm-book", `text=${text}`, "create=true", `fields=${JSON.stringify({ type: "text/plain" })}`);

  const stood = async (): Promise<void> => {
    await page.waitForFunction(() => document.querySelector(".tc-story-river") !== null && (window as unknown as Tw).lares?.page !== undefined, undefined, { timeout: LIMIT })
      .catch((error: unknown) => { throw new Error(`the page never stood: ${String(error)}\n${lines.slice(-40).join("\n")}`); });
    await page.evaluate(() => (window as unknown as Tw).lares.painted);
  };
  const river = () => page.locator(".tc-story-river");
  const button = (words: string) => river().locator("button", { hasText: new RegExp(`^${words}$`) });
  /** A paste box by its hint: the core frames a text area where its toolbar stands, so the walk looks in both places. */
  const box = async (hint: string): Promise<Locator> => {
    const find = async (): Promise<Locator | null> => {
      const plain = river().locator(`textarea[placeholder="${hint}"]`);
      if (await plain.count()) return plain;
      for (let i = 0, n = await river().locator("iframe.tc-edit-texteditor").count(); i < n; i++) {
        const inner = river().frameLocator("iframe.tc-edit-texteditor").nth(i).locator(`textarea[placeholder="${hint}"]`);
        if (await inner.count()) return inner;
      }
      return null;
    };
    return (await until(`the box for ${hint} draws`, find, (found) => found !== null))!;
  };
  /** The Join pane, opened as a person opens it: the control panel, then its Join tab. */
  const openPane = async (): Promise<void> => {
    await page.evaluate(() => { const { $tw } = window as unknown as Tw; new $tw.Story({ wiki: $tw.wiki }).navigateTiddler("$:/ControlPanel"); });
    await button("Join").click();
    await box("their invitation");
  };
  const picture = async (name: string): Promise<void> => {
    // Hidden rather than boxed over: a mask box drifts from its element on a tall page, and the id under it shows.
    await river().screenshot({ path: join(OUT, `${name}.png`), style: "textarea, iframe, pre, code { visibility: hidden !important; }" });
  };
  /** Kai's way to Mara, and the book on it, as the state tiddlers say. */
  const way = (): Promise<{ way: Record<string, string>; book: Record<string, string>; alerts: string[] }> => page.evaluate((state) => {
    const { $tw } = window as unknown as Tw, fields = (title: string | undefined) => title && $tw.wiki.getTiddler(title) ? { ...$tw.wiki.getTiddler(title).fields } : {};
    const [first] = $tw.wiki.getTiddlerList(state), [book] = first ? $tw.wiki.getTiddlerList(first) : [];
    return { way: fields(first), book: fields(book), alerts: $tw.wiki.filterTiddlers("[all[tiddlers]tag[$:/tags/Alert]]").map((t: string) => String($tw.wiki.getTiddlerText(t))) };
  }, STATE);
  const opensShore = async (): Promise<void> => {
    expect(await until("Kai's wiki opens", () => page.evaluate((word) => (window as unknown as Tw).lares.boot.state().stood.vessel.openWiki(word) as Promise<string | null>, HIS), (why) => why === null)).toBeNull();
    await page.locator(".tc-sidebar-scrollable button", { hasText: /^Wikis$/ }).click();
    if (await page.evaluate((word) => (window as unknown as Tw).$tw.lares.wikis.get(word)?.status !== "open", HIS)) {
      await page.locator("input.lar-wiki-word").fill(LEDGER); await page.locator(".lar-wiki-open-word").click();
    }
    await page.waitForFunction((word) => (window as unknown as Tw).$tw.lares.wikis.get(word)?.status === "open", HIS, { timeout: LIMIT });
  };
  const kaiReads = (word: string): Promise<string | null> => page.evaluate(([w, t]) => { const store = (window as unknown as Tw).$tw.lares.wikis.get(w).wiki; return store.tiddlerExists(t) ? String(store.getTiddlerText(t, "")) : null; }, [HIS, own(word)] as const);
  const kaiWrites = (word: string, text: string): Promise<string> => page.evaluate(([title, bag, words]) => (window as unknown as Tw).$tw.lares.call("put", { title, bag, because: "realm-book", text: words, create: "true" })
    .then((answer: unknown) => JSON.stringify(answer), (e: Error) => `refused: ${e.message}`), [at(LEDGER, word), BAG, text] as const);

  beforeAll(async () => {
    rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
    scratch = mkdtempSync(join(stageDir(), "a-guest-joins-pane-"));
    const dist = join(scratch, "page");
    execFileSync(process.execPath, [vite, "build", "--outDir", dist, "--emptyOutDir"], { cwd: resolve(import.meta.dirname, "../.."), stdio: "ignore" });
    // The staged node serves no page of its own, so it declares one origin for every face it stands, as the house's own suites do.
    mara = await openStaged({ tag: "guest-mara", found: async (cli, root) => { await foundStagedHearth(cli, root, "ford-keeper"); } });
    if (!(await awaitRendezvous(mara))) throw new Error(`no rendezvous:\n${mara.bootLog().slice(-900)}`);
    port = mara.port; await new Promise<void>((done) => relay.listen(0, "127.0.0.1", done)); wire = (relay.address() as AddressInfo).port;
    BAG = String((await did("lar:///carriage.bag.creates", "bag=lar:///ha.ka.ba/bags/ford", "yes=true"))["bag"]);
    await did("put", `title=${SHORE}:lar:///`, "create=true"); await did("wiki", "add-bag", SHORE, BAG);
    await did("nexus", "realm-bag", "ford");   // a book takes words by hand once a realm holds it
    await maraWrites("salt", "two sacks of salt");

    ({ child: preview, baseUrl } = await standPreview(dist));
    browser = await chromium.launch({ headless: true });
    context = reportsWaits(await browser.newContext({ viewport: { width: 1500, height: 1000 } }));
    await armTestCustody(context, "a-guest-joins-by-the-pane");
    page = await context.newPage();
    page.on("console", (line) => { lines.push(line.text().slice(0, 400)); }); page.on("pageerror", (error) => { lines.push(`[pageerror] ${error.message}`); });
    await page.goto(baseUrl); await stood();
    await Promise.all([page.waitForEvent("load", { timeout: LIMIT }), page.evaluate(() => (window as unknown as Tw).lares.foundFace("kai"))]);
    await stood();
  });
  afterAll(async () => {
    writeFileSync(join(OUT, "console.txt"), `${lines.join("\n")}\n=== node\n${mara?.bootLog() ?? ""}`);
    await browser?.close(); preview?.kill("SIGTERM"); cut(); relay.close(); await mara?.stop();
    if (scratch) rmSync(scratch, { recursive: true, force: true });
  });

  test("G1: Kai accepts on the pane, takes the answer, and one press opens Mara's book", async () => {
    const invitation = (await mara!.cli(["nexus", "seal", "export", "json=false"])).stdout;
    await openPane();
    await (await box("their invitation")).fill(invitation);
    // Two named steps, so a wait that stands tells whether the box lost the paper or the pane could not read it.
    writeFileSync(join(OUT, "invitation.txt"), invitation);
    await until("the pasted paper reaches the page", () => page.evaluate(() => String((window as unknown as Tw).$tw.wiki.getTiddlerText("lar:///lararium.local.vm/join/nexus-invitation", "")).length), (length) => length > 0);
    const read = await until("the pane reads the paper", () => river().innerText(), (text) => /Compare this fingerprint|holds no charter/.test(text));
    // What the page's own engine makes of the paper, kept beside the console lines whatever the pane drew.
    lines.push(`[reading] ${JSON.stringify(await page.evaluate((sent) => {
      const { $tw } = window as unknown as Tw, field = "lar:///lararium.local.vm/join/nexus-invitation", held = String($tw.wiki.getTiddlerText(field, ""));
      const run = (part: string): unknown => { try { return $tw.wiki.filterTiddlers(`[[${field}]get[text]lar-invitation[${part}]]`); } catch (e) { return String(e); } };
      return { sent: sent.length, held: held.length, same: held === sent, crlf: held.includes("\r"), operator: typeof $tw.wiki.getFilterOperators()["lar-invitation"],
        module: Boolean($tw.modules.titles["lar:///ha.ka.ba/lararium/tw5/filters/lar-invitation"]), nexus: run("nexus"), fingerprint: run("fingerprint"),
        bytes: new TextEncoder().encode("a") instanceof Uint8Array };
    }, invitation))}`);
    writeFileSync(join(OUT, "console.txt"), `${lines.join("\n")}\n`);
    expect(read).toContain("Compare this fingerprint with the person who sent it");
    await picture("1-invitation-read");
    await button("Accept").click();
    // The page draws a beat after its state lands, so the line and the state get read together until they agree.
    const shown = river().locator("pre", { hasText: "lares nexus contract" });
    const asked = await until("Kai's page shows what to hand over", async () => ({ ...await way(), line: (await shown.allInnerTexts()).join("\n") }),
      ({ way: it, line }) => Boolean(it["answer"]) && line.includes(`contract ${it["nym"]} sig=${it["answer"]} `));
    expect(asked.way["stands"]).toBe("asked");
    await picture("2-answer-to-hand-over");
    const answer = await did("nexus", "contract", asked.way["nym"]!, `sig=${asked.way["answer"]}`, `sync-url=ws://127.0.0.1:${wire}/ws`);
    await (await box("what comes back")).fill(JSON.stringify({ ok: true, data: answer }, null, 2));
    await button("Take their answer").click();
    const there = await until("the book shows on Kai's page", way, ({ way: it, book }) => it["link"] === "connected" && Boolean(book["bag"]));
    expect(there.book, `the book Kai reads: ${JSON.stringify(there.book)}`).toMatchObject({ bag: BAG, pen: "no" });
    await picture("3-lent-wiki");
    await river().locator("input.lar-lent-called").fill(LEDGER);
    await button("Open this wiki").click();
    const made = await until("his word makes the place", () => page.evaluate((title) => ({ ...(window as unknown as Tw).$tw.wiki.getTiddler(title)?.fields }) as Record<string, string>, `$:/temp/lares/lent/${BAG}/answer`), (answer) => answer["band"] === "answered" || answer["band"] === "void");
    HIS = String((JSON.parse(made["answer"] ?? "{}") as { slug?: string }).slug); expect(HIS, JSON.stringify(made)).toMatch(/^id-/);
    await until("Kai's wiki opens by the one press", () => page.evaluate((word) => (window as unknown as Tw).$tw.lares.wikis.get(word)?.status as string | undefined, HIS), (status) => status === "open");
    expect(await until("Kai reads Mara's page", () => kaiReads("salt"), (text) => text !== null)).toBe("two sacks of salt");
    await picture("4-opened");
  });

  test("G2: Kai asks for the pen on the pane, Mara agrees, and each reads the other", async () => {
    await openPane();
    await button("Ask for the pen").click();
    await until("Kai's page says the pen is asked", way, ({ book }) => book["pen"] === "asked");
    await river().getByText("You asked for the pen").waitFor({ timeout: LIMIT });
    await picture("5-pen-asked");
    await until("Mara agrees", () => mara!.cli(["nexus", "realm-bag", "ford", "cosign=true", "json=true"]), (r) => r.json?.["ok"] === true);
    await until("Kai holds the pen", way, ({ book }) => book["pen"] === "yes");
    await river().getByText("You hold the pen").waitFor({ timeout: LIMIT });
    await picture("6-pen-held");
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
