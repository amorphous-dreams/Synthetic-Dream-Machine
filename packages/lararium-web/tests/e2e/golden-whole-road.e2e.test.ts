// SKIPPED by lar:///page.renders-from.a-tiddler (the old glass burned): every step drives the worker-rendered `#projection` and the old mirror host, both burned; the stock page needs its own whole-road walk.
/**
 * e2e/golden-whole-road — interaction golden 01 (`lar:///ha.ka.ba/lares/docs/pono/dreamdom#/conformance/interaction/1`,
 * `tests/goldens/interaction/01-link-ordinary-modified-middle-external.json`) over a STAGED VESSEL, end to end.
 *
 * The two harnesses stand in for the whole road (the engine half over the fake document, the page half over the real
 * sink with a stand-in island). This file runs the same claims on the road itself: a staged hearth (a scratch
 * `LAR_ROOT` of its own, founded and unlocked by the harness) serves the page; a real Chromium opens it; the page's
 * own island renders the wiki through the keyed frames; a real mouse acts on the real links. Nothing here stands in
 * for the island, the sink or the browser.
 *
 *   W1 — the world: two tiddlers, `alpha` carrying an internal link, an external link and a bare span, `beta`; the
 *        story holds `alpha` alone
 *   W2 — the rendered link carries its declared cancellation (`data-lar-on="click"`, `data-lar-cancel="click:ordinary"`);
 *        the external link and the bare span carry none
 *   W3 — an ordinary click navigates: `beta` opens above `alpha`, and the page cancelled the browser default
 *   W4 — a modified click and a middle click leave the browser default standing: each opens the link in a new tab, and
 *        the story holds
 *   W5 — an external href never relays: the browser default stands, the story holds
 *   W6 — an unbound span raises no act: the default stands, the story holds
 *
 * The page's reading of each click decides each step (`defaultPrevented` read at the document, after the sink's handler
 * ran; the story river read off the DOM); a timeout only bounds a wait.
 *
 * W4-W6 act on the page W3 leaves (`alpha` alone in the river). They stand on W3: a W3 that did not walk through skips them,
 * so a beta that arrives after W3 gave up never reads as their failure.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { foundStagedHearth, openStaged, stageDir, type LarInstance } from "../../../../tests/harness/instance.js";
// The published test route answers the custody form a fresh vessel raises (a harness door; never a person's passphrase).
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";
import golden from "../goldens/interaction/01-link-ordinary-modified-middle-external.json" with { type: "json" };

const REPO = resolve(import.meta.dirname, "../../../..");
const WEB_ROOT = join(REPO, "packages/lararium-web/dist");
const RECORD = join(REPO, ".pronaos-build/pronaos-artifact.json");
const WAIT = 120_000;

const ALPHA = golden.world.tiddlers[0]!.title;
const BETA = golden.world.tiddlers[1]!.title;
let sentinelCount = 0;
/** W3 walked through: the page stands with `alpha` alone again, the ground W4-W6 act on. */
let navigated = false;

let hearth: LarInstance | null = null;
let browser: Browser | null = null;
let context: BrowserContext | null = null;
let page: Page | null = null;
let scratch = "";
let bannerUrl = "";
const consoleLines: string[] = [];
const opened: Page[] = [];

const wiki = () => page!.locator("#projection");

/** The story river's titles, top to bottom, as the page paints them. */
async function story(): Promise<string[]> {
  return wiki().evaluate((host) => [...(host.shadowRoot?.querySelectorAll(".tc-story-river .tc-tiddler-frame") ?? [])]
    .map((frame) => frame.getAttribute("data-tiddler-title") ?? ""));
}

async function awaitLive(p: Page): Promise<void> {
  const line = await p.waitForFunction(() => {
    const lines = [...document.querySelectorAll("#vessel .line")];
    const t = lines.find((r) => r.querySelector(".k")?.textContent === "status")?.querySelector(".v")?.textContent ?? "";
    return t.startsWith("live") || t.startsWith("boot failed") ? t : false;
  }, undefined, { timeout: WAIT }).then((h) => h.jsonValue()).catch(() => "never live");
  expect(line, `${consoleLines.slice(-80).join("\n")}\n--- hearth ---\n${hearth?.bootLog().slice(-3000)}`).toMatch(/^live/);
  await p.waitForFunction(() => {
    const pane = document.querySelector("#projection")?.shadowRoot?.querySelector(".lar-projection");
    return pane !== null && pane !== undefined && pane.childElementCount > 0;
  }, undefined, { timeout: WAIT });
}

/** Make one tiddler through the page's own editor: the new-tiddler button, a title, a body, the confirm button. */
async function makeTiddler(title: string, text: string): Promise<void> {
  await wiki().evaluate((host) => (host.shadowRoot!.querySelector('button[title="Create a new tiddler"]') as HTMLElement).click());
  await wiki().locator("input.tc-titlebar").fill(title);
  await wiki().locator("textarea.tc-edit-texteditor-body").fill(text);
  // THE CONFIRM MAY MEET A RETIRED TARGET. The fills relay input acts, and the island may repaint the edit frame after
  // its answers; a confirm relayed against a frame a newer one replaced answers `stale-target` and saves nothing (the
  // page's words: "Review it and try again"), the same race W3 names. So while the edit frame's confirm still stands,
  // the confirm is clicked again, each try bounded by a slice of WAIT; a confirm that landed takes the edit frame away,
  // and no further click follows. The last slice's timeout carries what the page and the hearth said.
  const confirm = wiki().locator('button[title="Confirm changes to this tiddler"]');
  const confirmed = (t: string): boolean => !!document.querySelector("#projection")?.shadowRoot
    ?.querySelector(`.tc-story-river .tc-tiddler-frame[data-tiddler-title="${t}"]:not(.tc-tiddler-edit-frame)`);
  const TRIES = 4;
  for (let n = 1; n < TRIES; n++) {
    await confirm.click();
    if (await page!.waitForFunction(confirmed, title, { timeout: WAIT / TRIES }).then(() => true, () => false)) return;
    if (await confirm.count() === 0) break;
  }
  if (await confirm.count() > 0) await confirm.click();
  await page!.waitForFunction(confirmed, title, { timeout: WAIT / TRIES })
    .catch(told(`the confirmed ${title} never stood out of its edit frame`));
}

/**
 * A wait that times out carries what the page and the hearth said, so a red run names its own trigger: CI uploads no
 * scratch, and the afterAll's hearth.log and page.log stay on the runner.
 */
function told(what: string): (err: unknown) => never {
  return (err) => {
    throw new Error(`${what}: ${String((err as Error)?.message ?? err)}\n--- page ---\n${consoleLines.slice(-80).join("\n")}\n--- hearth ---\n${hearth?.bootLog().slice(-3000) ?? ""}`);
  };
}

/**
 * A barrier behind every act relayed so far. The island answers acts in the order they left the page, so a throwaway
 * tiddler made through the page's editor paints only after each earlier act ran; an absence read after it has waited
 * on the island's side of the wire, never on the page's alone.
 */
async function raiseSentinel(): Promise<void> {
  const title = `lar:///t/link/sentinel-${++sentinelCount}`;
  await makeTiddler(title, "a barrier behind the relayed clicks");
  await closeTiddler(title);
}

/**
 * CLOSE ONE TIDDLER, ENDED BY THE ISLAND'S ANSWER. The close button relays an act against the render target the page shows, and
 * a repaint after an earlier act may retire that target first (the island answers `stale-target`, the race W3 names): the close
 * then clicks the fresh button the newer frame painted. Any other refusal fails by name.
 */
async function closeTiddler(title: string): Promise<void> {
  const button = wiki().locator(`.tc-tiddler-frame[data-tiddler-title="${title}"] button[title="Close this tiddler"]`);
  let answer = "";
  for (let n = 0; n < 3; n++) {
    answer = await clickEndedByAnswer(button, title, "absent")
      .catch(told(`the closed ${title} never left the river`));
    if (answer !== "stale-target") break;
  }
  expect(answer, `the island closed ${title} (a refusal names its reason)`).toBe("arrived");
}

/** Record `defaultPrevented` of each click as it reaches the document, after the sink's handler ran. */
async function armDefaultProbe(): Promise<void> {
  await page!.evaluate(() => {
    const w = globalThis as unknown as { __clicks: Array<{ prevented: boolean; button: number; ctrl: boolean }> };
    w.__clicks = [];
    const note = (e: MouseEvent): void => { w.__clicks.push({ prevented: e.defaultPrevented, button: e.button, ctrl: e.ctrlKey }); };
    document.addEventListener("click", note);
    document.addEventListener("auxclick", note);
  });
}
/**
 * ONE CLICK ON THE INTERNAL LINK, ENDED BY THE ISLAND'S ANSWER. The click names the render target the page shows; the island
 * either opens beta or answers that very target with a refusal, which the page paints into its words layer
 * (`output[data-lar-for][data-lar-reason]`, `projection-sink.ts`). An observer armed before the click records every word
 * painted for the clicked target (a repaint may drop the words straight after), and the attempt ends on whichever comes
 * first: `arrived`, or the refusal's reason. The timeout only bounds a silence, and a silence fails; it never retries.
 */
async function clickInternalLink(): Promise<"arrived" | string> {
  const link = wiki().locator(".tc-story-river a.tc-tiddlylink-resolves").first();
  return clickEndedByAnswer(link, BETA, "present")
    .catch(async (e) => { throw new Error(`${e}\nstory=${JSON.stringify(await story())}\n${consoleLines.filter((l) => !l.startsWith("Warning: Global assignment")).slice(-40).join("\n")}`); });
}

/** One relayed click, ended by the island's answer: `arrived` once `title` stands in the river as `want` reads, else the refusal's reason. */
async function clickEndedByAnswer(control: ReturnType<typeof wiki>, title: string, want: "present" | "absent"): Promise<"arrived" | string> {
  const target = await control.first().evaluate((a) => {
    for (let node: Element | null = a; node; node = node.parentElement) {
      const id = node.getAttribute("data-control-id") ?? node.getAttribute("data-lar-rid");
      if (id) return id;
    }
    return null;
  });
  expect(target, "CONTROL: the control names the render target its click relays").not.toBeNull();
  await wiki().evaluate((host, t) => {
    const w = globalThis as unknown as { __refused: string[]; __refusalWatch?: MutationObserver };
    w.__refused = [];
    w.__refusalWatch?.disconnect();
    const note = (node: Node): void => {
      if (node instanceof HTMLElement && node.matches("output[data-lar-reason]") && node.dataset["larFor"] === t) w.__refused.push(node.dataset["larReason"]!);
    };
    w.__refusalWatch = new MutationObserver((records) => {
      for (const r of records) { if (r.type === "attributes") note(r.target); else r.addedNodes.forEach(note); }
    });
    w.__refusalWatch.observe(host.shadowRoot!, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-lar-reason"] });
  }, target!);
  await control.first().click();
  const answer = await page!.waitForFunction(({ t, w }) => {
    const stands = Boolean(document.querySelector("#projection")?.shadowRoot?.querySelector(`.tc-story-river .tc-tiddler-frame[data-tiddler-title="${t}"]`));
    if (stands === (w === "present")) return "arrived";
    return (globalThis as unknown as { __refused: string[] }).__refused[0] ?? false;
  }, { t: title, w: want }, { timeout: WAIT }).then((h) => h.jsonValue() as Promise<string>);
  await wiki().evaluate(() => { (globalThis as unknown as { __refusalWatch?: MutationObserver }).__refusalWatch?.disconnect(); });
  return answer;
}

async function lastClick(): Promise<{ prevented: boolean; button: number; ctrl: boolean }> {
  return page!.evaluate(() => (globalThis as unknown as { __clicks: Array<{ prevented: boolean; button: number; ctrl: boolean }> }).__clicks.at(-1)!);
}

beforeAll(async () => {
  scratch = mkdtempSync(join(stageDir(), "golden-whole-road-"));
  hearth = await openStaged({
    tag: "golden-whole-road",
    found: async (cli, root) => { await foundStagedHearth(cli, root, "hearth"); },
    daemonEnv: { LAR_PRONAOS_WEB_ROOT: WEB_ROOT, LAR_PRONAOS_ARTIFACT_RECORD: RECORD },
  });
  const deadline = performance.now() + WAIT;
  for (;;) {
    bannerUrl = /^\[lararium\] {3}(https?:\/\/\S+) {3}\(/m.exec(hearth.bootLog())?.[1] ?? "";
    if (bannerUrl || performance.now() > deadline) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  browser = await chromium.launch({ headless: true, ...(process.env["LAR_CHROMIUM"] ? { executablePath: process.env["LAR_CHROMIUM"] } : {}) });
  context = await browser.newContext();
  await armTestCustody(context, "golden-whole-road");
  // These goldens walk the worker-rendered view, the named floor beneath the mirror: the page shows the mirror, so every page here shows the floor.
  await context.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "#mirror{display:none !important} #projection{display:block !important}";
      document.head.append(style);
    });
  });
  // The external href reaches no network: the click's browser default opens a tab, and the tab loads nothing.
  await context.route(/^https?:\/\/example\.test\//, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>outside</title>" }));
  context.on("page", (p) => { opened.push(p); });
  page = await context.newPage();
  page.on("console", (m) => { consoleLines.push(m.text()); });
  page.on("pageerror", (e) => { consoleLines.push(`[pageerror] ${e.message}`); });
}, 600_000);

afterAll(async () => {
  if (scratch) {
    writeFileSync(join(scratch, "hearth.log"), hearth?.bootLog() ?? "");
    writeFileSync(join(scratch, "page.log"), consoleLines.join("\n"));
  }
  await context?.close().catch(() => undefined);
  await browser?.close();
  await hearth?.stop();
});

describe("golden 01 on the whole road: a staged hearth, the page it serves, a real mouse", () => {
  test.skip("W1 — the world stands: alpha carries the three targets, beta waits closed, the story holds alpha alone", async () => {
    await page!.goto(bannerUrl);
    await awaitLive(page!);
    // The island opens the wiki's own default story (its landing, not stock's GettingStarted since the floor replays): close whatever it opened.
    for (const title of await story()) await closeTiddler(title);
    await makeTiddler(BETA, golden.world.tiddlers[1]!.text);
    await closeTiddler(BETA);
    await makeTiddler(ALPHA, golden.world.tiddlers[0]!.text.replace("[ext[outside|https://example.test/]]", "[[outside|https://example.test/]]"));
    // barrier: makeTiddler and closeTiddler each wait for the frame to stand or leave in the river, so the island has answered every act before the story read
    expect(await story()).toEqual([ALPHA]);
    await armDefaultProbe();
  });

  test.skip("W2 — the internal link declares its cancellation; the external link and the bare span declare none", async () => {
    const stamps = await wiki().evaluate((host) => {
      const read = (sel: string) => {
        const node = host.shadowRoot!.querySelector(`.tc-story-river ${sel}`);
        return node === null ? null : { on: node.getAttribute("data-lar-on"), cancel: node.getAttribute("data-lar-cancel") };
      };
      return { internal: read("a.tc-tiddlylink-resolves"), external: read("a.tc-tiddlylink-external"), plain: read("span.plain") };
    });
    expect(stamps.internal?.on?.split(" ")).toContain("click");
    expect(stamps.internal?.cancel).toBe("click:ordinary");
    expect(stamps.external, "CONTROL: the external link stands in the river").not.toBeNull();
    expect(stamps.external!.cancel).not.toBe("click:ordinary");
    expect(stamps.plain, "CONTROL: the bare span stands in the river").not.toBeNull();
    expect(stamps.plain!.on).toBeNull();
  });

  test.skip("W3 — an ordinary click navigates: beta opens in the river and the page cancels the browser default", async () => {
    const before = opened.length;
    // THE CLICK MAY MEET A RETIRED TARGET. A relayed act names the render target the page showed, and the island answers
    // `stale-target` to an act whose target a newer frame replaced (W1 ends on the editor's confirm, and the island may still
    // repaint the river after its answer). Each attempt ends on the island's own answer to that click: beta's arrival, or its
    // refusal. A named `stale-target` clicks the fresh target the newer frame painted; any other refusal fails by name.
    const TRIES = 3;
    let answer = "";
    for (let n = 0; n < TRIES; n++) {
      answer = await clickInternalLink();
      if (answer !== "stale-target") break;
    }
    expect(answer, "the island opened beta for the click (a refusal names its reason)").toBe("arrived");
    // The page's template opens a followed link below its source (`tiddlywiki.openLinkFromInsideRiver`), where the
    // golden's bare navigator world has no source frame; the claim is that beta joins the story.
    expect(await story()).toEqual([ALPHA, BETA]);
    expect((await lastClick()).prevented).toBe(true);
    expect(opened.length, "no tab opened").toBe(before);
    await closeTiddler(BETA);
    expect(await story()).toEqual([ALPHA]);
    navigated = true;
  });

  test.skip("W4 — a modified click and a middle click leave the browser default standing and the story holds", async (ctx) => {
    if (!navigated) ctx.skip();
    const link = wiki().locator(".tc-story-river a.tc-tiddlylink-resolves").first();
    const before = opened.length;
    await link.click({ modifiers: ["Control"] });
    await expect.poll(() => opened.length, { timeout: 20_000 }).toBe(before + 1);
    expect(await lastClick()).toMatchObject({ prevented: false, ctrl: true });
    await link.click({ button: "middle" });
    await expect.poll(() => opened.length, { timeout: 20_000 }).toBe(before + 2);
    expect(await lastClick()).toMatchObject({ prevented: false, button: 1 });
    await raiseSentinel();
    expect(await story()).toEqual([ALPHA]);
  });

  test.skip("W5 — an external href never relays: the default stands and the story holds", async (ctx) => {
    if (!navigated) ctx.skip();
    const before = opened.length;
    await wiki().locator(".tc-story-river a.tc-tiddlylink-external").first().click();
    await expect.poll(() => opened.length, { timeout: 20_000 }).toBe(before + 1);
    expect((await lastClick()).prevented).toBe(false);
    await raiseSentinel();
    expect(await story()).toEqual([ALPHA]);
  });

  test.skip("W6 — an unbound span raises no act: the default stands and the story holds", async (ctx) => {
    if (!navigated) ctx.skip();
    const before = opened.length;
    await wiki().locator(".tc-story-river span.plain").first().click();
    const clicked = await lastClick();   // the sentinel's own clicks come after: read this one's verdict first
    await raiseSentinel();
    expect(clicked.prevented).toBe(false);
    expect(opened.length).toBe(before);
    expect(await story()).toEqual([ALPHA]);
  });
});
