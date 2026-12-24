// SKIPPED in part by lar:///page.renders-from.a-tiddler (the old glass burned): every walk below but the first reads house
// behaviour through the old page's `#mirror` host, its projected controls or its instruments, and needs a new road over the
// stock page. The draft-save walk runs on the stock page.
import assert from "node:assert/strict";
import { standPreview } from "./preview.js";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
// The published test route answers the custody form a fresh vessel raises (a harness door; never a person's passphrase).
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";

let baseUrl = process.env.LAR_WEB_E2E_URL ?? "";
let preview: Awaited<ReturnType<typeof standPreview>>["child"] | undefined;
let browser: Browser;
let context: BrowserContext;
let page: Page;
const wikiWorkerErrors: string[] = [];
const browserConsole: string[] = [];

beforeAll(async () => {
  if (!process.env.LAR_WEB_E2E_URL) {
    const stood = await standPreview();
    preview = stood.child; baseUrl = stood.baseUrl;
  }
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext();
  await armTestCustody(context, "shore-writes");
  page = await context.newPage();
  page.on("console", (message) => {
    browserConsole.push(message.text());
    if (message.text().includes("[wiki-worker] error")) wikiWorkerErrors.push(message.text());
  });
  page.on("pageerror", (error) => wikiWorkerErrors.push(`[page] ${error.message}`));
});

afterAll(async () => {
  await context?.close();
  await browser?.close();
  if (preview && preview.exitCode === null) preview.kill("SIGTERM");
});

type StockPage = { lares?: { page?: { adaptor: { quiescent(): boolean; pendingWrites(): unknown[] } }; boot?: { state(): { phases: readonly string[] } } } };
/** The stock page stands: the vessel reports live, the engine holds its port and the story paints. */
const stockPageStands = (): Promise<unknown> => page.waitForFunction(() => {
  const house = (window as unknown as StockPage).lares;
  return house?.boot?.state().phases.includes("live") === true && house.page !== undefined && document.querySelector(".tc-story-river .tc-tiddler-frame") !== null;
}, undefined, { timeout: 240_000 });

test("served wiki saves a draft tiddler without worker errors", { timeout: 400_000 }, async () => {
  wikiWorkerErrors.length = 0;
  browserConsole.length = 0;
  await page.goto(baseUrl);
  await stockPageStands();

  // The stock page paints in the document's own body: the core's new-tiddler button, its title input and its framed editor.
  await page.locator('button[title="Create a new tiddler"]').first().click();
  const title = page.locator(".tc-tiddler-edit-frame input.tc-titlebar");
  await title.fill("Shore Write Probe");
  const bodyEditor = page.frameLocator(".tc-tiddler-edit-frame iframe.tc-edit-texteditor").first().locator("textarea");
  await bodyEditor.fill("newer local composition — 漢字");
  // A title edit writes the draft again; the returned echo must not replace the newer text the person typed.
  await title.fill("Shore Write Probe Updated");
  // The title edit's write goes out first; quiescence read before it would pass on an idle port.
  await page.waitForFunction(() => (window as unknown as StockPage).lares!.page!.adaptor.pendingWrites().length > 0, undefined, { timeout: 20_000, polling: 5 }).catch(() => undefined);
  // Wait for the port to go still (no write pending, no edit deferred), never for the value to equal the text: a poll-until-equal would hide the race.
  await page.waitForFunction(() => (window as unknown as StockPage).lares!.page!.adaptor.quiescent(), undefined, { timeout: 20_000 });
  assert.equal(await bodyEditor.inputValue(), "newer local composition — 漢字");
  // The value holds across a further stretch: an echo read as a peer would blank it after the port went still.
  await page.waitForTimeout(500);
  assert.equal(await bodyEditor.inputValue(), "newer local composition — 漢字");

  await page.locator('.tc-tiddler-edit-frame button[title="Confirm changes to this tiddler"]').click();
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLElement>(".tc-story-river .tc-tiddler-view-frame")]
    .some((frame) => frame.getAttribute("data-tiddler-title") === "Shore Write Probe Updated" && frame.innerText.includes("newer local composition — 漢字")),
    undefined, { timeout: 20_000 });
  await page.waitForFunction(() => (window as unknown as StockPage).lares!.page!.adaptor.quiescent(), undefined, { timeout: 20_000 });

  assert.deepEqual(wikiWorkerErrors, [], "the served save walk emits zero [wiki-worker] error lines");

});

test.skip("a button in a page runs a command this browser's own herm holds, with no house behind it", async () => {
  wikiWorkerErrors.length = 0;
  await page.goto(baseUrl);
  await waitForLivePage();
  const wiki = page.locator("#mirror");
  await wiki.evaluate((host) => host.shadowRoot!.querySelector<HTMLElement>('button[title="Create a new tiddler"]')!.click());
  await wiki.locator("input.tc-titlebar").fill("Press Probe");
  await page.frameLocator("#mirror iframe").first().locator("textarea").fill(
    `<$button class="press-probe"><$action-call $word="get" title="Press Probe" $result="$:/state/press-probe"/>press</$button><$button class="save-probe"><$action-call $word="put" title="Press Saved" text="by-button" $result="$:/state/save-probe"/>save</$button><p class="save-band">{{$:/state/save-probe!!band}} {{$:/state/save-probe!!refused}} {{Press Saved}}</p><p class="press-band">{{$:/state/press-probe!!band}} {{$:/state/press-probe!!refused}}</p><p class="press-answer">{{$:/state/press-probe!!answer}}</p>`);
  await wiki.locator('button[title="Confirm changes to this tiddler"]').click();
  await wiki.locator("button.press-probe").click();
  const band = wiki.locator(".press-band");
  await page.waitForFunction(() => /^(answered|void)/.test(document.querySelector("#mirror")?.shadowRoot?.querySelector(".press-band")?.textContent?.trim() ?? ""), undefined, { timeout: 20_000 });
  assert.equal((await band.innerText()).trim(), "answered", await wiki.locator(".press-answer").innerText());
  // A save by button lands in the wiki the button stands in, so the same page shows it.
  await wiki.locator("button.save-probe").click();
  await page.waitForFunction(() => /by-button|void|refused/.test(document.querySelector("#mirror")?.shadowRoot?.querySelector(".save-band")?.textContent ?? ""), undefined, { timeout: 20_000 }).catch(() => {});
  assert.match((await wiki.locator(".save-band").innerText()).trim(), /^(answered|owed) by-button$/);
  assert.deepEqual(wikiWorkerErrors, []);
});

test.skip("the vessel page reports its instruments: long animation frames and heap after first paint, or names each absent", async () => {
  wikiWorkerErrors.length = 0;
  const bootContext = await browser.newContext();
  await armTestCustody(bootContext, "page-instruments");
  const bootPage = await bootContext.newPage();
  try {
    await bootPage.goto(baseUrl);
    await waitForLivePage(bootPage);
    const instruments = await bootPage.waitForFunction(() =>
      (window as Window & { __larVesselMetrics?: unknown }).__larVesselMetrics ?? false)
      .then((handle) => handle.jsonValue() as Promise<{
        longAnimationFrames: { supported: boolean; entries?: unknown[]; reading?: string };
        heapAfterFirstPaint: { bytes?: number; reading?: string };
      }>);
    assert.ok(instruments.longAnimationFrames.supported
      ? Array.isArray(instruments.longAnimationFrames.entries)
      : instruments.longAnimationFrames.reading === "absent", "LoAF reports entries or names absence");
    assert.ok(typeof instruments.heapAfterFirstPaint.bytes === "number"
      || instruments.heapAfterFirstPaint.reading === "absent", "heap after first paint reports bytes or names absence");
    // Chromium carries both instruments, so here each reads a number, never the absence.
    assert.equal(instruments.longAnimationFrames.supported, true, "Chromium carries the long-animation-frames observer");
    assert.equal(typeof instruments.heapAfterFirstPaint.bytes, "number", "Chromium reports heap bytes after first paint");
  } finally {
    await bootContext.close();
  }
});

test.skip("a stale render target answers on its originating projected surface", async () => {
  wikiWorkerErrors.length = 0;
  await page.goto(baseUrl);
  await waitForLivePage();
  // The stale-target walk drives the named floor, the worker-rendered view; the page shows the mirror, so the probe shows the floor.
  await page.addStyleTag({ content: "#mirror{display:none !important} #projection{display:block !important}" });
  const wiki = page.locator("#projection");
  // The page relays a click only to a node whose `data-lar-on` stamp binds it, and names a node by its render id
  // where no template control id stands on it, so the probe takes such a node.
  const link = wiki.locator('[data-lar-rid][data-lar-on~="click"]:not([data-control-id])').first();
  const staleRid = `stale-${crypto.randomUUID()}`;
  await link.evaluate((element, rid) => element.setAttribute("data-lar-rid", rid), staleRid);
  await link.click();
  // The worker answers stale-target and runs nothing; the page paints the words beside the control it named.
  const result = wiki.locator(`.lar-refusals > output[data-lar-for="${staleRid}"]`);
  await result.waitFor({ state: "visible", timeout: 20_000 });
  assert.equal(await result.getAttribute("data-lar-reason"), "stale-target");
  assert.equal(await result.getAttribute("role"), "status");
  assert.match((await result.textContent()) ?? "", /changed before your action arrived/);
  assert.deepEqual(wikiWorkerErrors, [], "stale target is an answer, not a worker error");
});

test.skip("served wiki opens the TW5 search dropdown without worker errors", async () => {
  wikiWorkerErrors.length = 0;
  browserConsole.length = 0;
  await page.goto(baseUrl);
  await waitForLivePage();
  const wiki = page.locator("#mirror");
  // Typing focuses the search input, and TW5 opens the dropdown on that focus (`focusPopup`): the person needs no click.
  await wiki.locator('input[type="search"]').fill("no-such-shore-result");
  const dropdown = wiki.locator(".tc-search-drop-down");
  await dropdown.waitFor({ state: "visible", timeout: 20_000 });
  // TW5 lays the popup out itself (in flow, beneath the search box): it stands open with a real extent.
  const placement = await dropdown.evaluate((element) => ({ position: getComputedStyle(element).position, rect: element.getBoundingClientRect().toJSON() }));
  assert.ok(placement.rect.width > 0 && placement.rect.height > 0, "the open popup has an extent");
  assert.deepEqual(wikiWorkerErrors, [], "the served popup walk emits zero [wiki-worker] error lines");
});

// A tab whose earlier full boot never reached its first painted frame holds its next boot at skinny (`lares:mirror:began:<wiki>` in
// sessionStorage): the mirror takes its whole handoff at skinny and stays there. The walk reaches that tab on purpose.
test.skip("a tab held at skinny opens the TW5 search dropdown without worker errors", async () => {
  wikiWorkerErrors.length = 0;
  // ONE BOOT SERVES THIS WALK. The tab the search walk left still shows its full mirror, and that mirror's standing record names
  // the wiki, so the held record plants on the tab as it stands and the one reload below boots held. Two vessel boots do not fit
  // this test's usual bound on a CI runner (each takes most of a minute there); a tab that arrives bare boots once first, under
  // the longer bound this test names.
  const plant = (): Promise<number> => page.evaluate(() => {
    const wikis = Object.keys(sessionStorage).flatMap((key) => key.match(/^lares:mirror:(?:began|full-standing):(.+)$/)?.slice(1) ?? []);
    for (const wiki of wikis) sessionStorage.setItem(`lares:mirror:began:${wiki}`, "held-by-test");
    return wikis.length;
  });
  if ((await plant()) === 0) {
    await page.goto(baseUrl);
    await waitForLivePage();
    assert.ok((await plant()) > 0, "mirror evidence names the wiki this tab shows");
  }
  try {
    await page.goto(baseUrl);
    await waitForLivePage();
    assert.equal(await page.locator("#mirror").getAttribute("data-lar-mirror"), "skinny", "the held tab stands at skinny");
    const wiki = page.locator("#mirror");
    await wiki.locator('input[type="search"]').fill("no-such-shore-result");
    const dropdown = wiki.locator(".tc-search-drop-down");
    await dropdown.waitFor({ state: "visible", timeout: 20_000 });
    // The count button carries `popup=` and the popup-handle class, so it toggles the dropdown the focus opened: its first
    // click shuts it and its second opens it. A held tab stays at skinny for its life, so each read holds.
    const count = wiki.locator("button").filter({ hasText: "matches" }).first();
    await count.click();
    await dropdown.waitFor({ state: "hidden", timeout: 20_000 });
    await count.click();
    await dropdown.waitFor({ state: "visible", timeout: 20_000 });
    assert.deepEqual(wikiWorkerErrors, [], "the held popup walk emits zero [wiki-worker] error lines");
  } finally {
    await page.evaluate(() => { for (const key of Object.keys(sessionStorage)) if (key.startsWith("lares:mirror:")) sessionStorage.removeItem(key); });
  }
}, 240_000);   // LIVENESS: two cold vessel boots on a CI runner, the bare-tab road; the usual road boots once

async function waitForLivePage(target = page): Promise<void> {
  const faults = target === page ? browserConsole.filter((line) => line.includes("[daemon-island:fault]")) : [];
  let signal: (reason: string) => void = () => {};
  const terminal = new Promise<string>((resolve) => { signal = resolve; });
  const onConsole = (message: { text(): string }): void => {
    const line = message.text();
    if (line.includes("[daemon-island:fault]")) { faults.push(line); signal(line); }
    if (line.includes("[mirror] stand refused:")) signal(line);
  };
  const onPageError = (error: Error): void => { signal(`pageerror: ${error.message}`); };
  target.on("console", onConsole);
  target.on("pageerror", onPageError);
  try {
    const previousError = target === page ? wikiWorkerErrors.find((line) => line.startsWith("[page] ")) : undefined;
    if (faults.length || previousError) signal(faults[0] ?? previousError!);
    for (const arrival of ["live", "mirror"] as const) {
      const result = await Promise.race([
        terminal,
        target.waitForFunction((wanted) => {
          const phases = [...document.querySelectorAll("#phases .phase")];
          const failed = phases.find((phase) => /refus|fault/i.test(phase.textContent ?? ""));
          if (failed) return `phase: ${failed.textContent}`;
          const status = document.querySelector("#status");
          if (status?.classList.contains("err") || status?.classList.contains("warn")) return `status: ${status.textContent}`;
          const refusal = document.querySelector(".ceremony-ask[data-refusal]");
          if (refusal) return `ceremony refusal: ${refusal.getAttribute("data-refusal")}`;
          const host = document.querySelector("#mirror");
          const mirrorState = host?.getAttribute("data-lar-mirror");
          if (mirrorState?.startsWith("none:") && mirrorState !== "none:mirror-inputs-absent") return `mirror: ${mirrorState}`;
          if (wanted === "live") return phases.some((phase) => phase.textContent === "live") ? "arrived" : false;
          const pane = host?.shadowRoot?.querySelector(".lar-mirror");
          return host?.getAttribute("data-lar-shown") === "mirror" && !!pane && pane.childElementCount > 0 ? "arrived" : false;
        }, arrival, { timeout: 0 }).then((handle) => handle.jsonValue()),
      ]);
      assert.equal(result, "arrived", `terminal signal: ${result}`);
    }
  } catch (error) {
    assert.fail(`${String(error)}\nphases=${await target.locator("#phases").innerText()}\nfaults=${faults.join("\n")}`);
  } finally {
    target.off("console", onConsole);
    target.off("pageerror", onPageError);
  }
}
