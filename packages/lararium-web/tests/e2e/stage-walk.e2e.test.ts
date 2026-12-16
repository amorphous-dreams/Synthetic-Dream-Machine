/**
 * e2e/stage-walk — the stage walk's two halves as they stand (road `L4`, measured 2026-11-01): a staged hearth (a scratch
 * `LAR_ROOT`, founded and unlocked through the test door) and a real Chromium joined to its face through the fleet-join door.
 *
 *   S1 — the node half: a CLI `put recipe=default` lands in the daemon wiki's working layer, its carrier projects
 *        under `<root>/faces/<pet name>/wiki/` (the face-bound daemon wiki the operator works in), and `get recipe=default aperture=arc` reads the same bytes; the repo's tree takes no write.
 *        It doubles as the KNOWN POSITIVE for S3's disk instrument: a write under the root reads as a write.
 *   S2 — a fresh browser joins the hearth's face (offer → request → answer → land), crosses connected, and SUMMONS its own
 *        daemon surface: the one wiki whose recipe stacks this device's working top over the face's kahua stage over canon
 *        (`daemonRecipe`, daemon-vm-core). The pinned `lares` wiki carries neither `bags/daemon` (where a verb's outcome
 *        lands) nor `bags/kahua` (the twin a shadow needs), so every later step authors into the daemon surface.
 *   S3 — the save route: a NEW tiddler saved in the joined page's daemon surface paints in the page, and nothing reaches the
 *        hearth: no file under `<root>/bags` or `<root>/wikis` moves, and the hearth's canon `bags/lares` holds no such
 *        title. LOAD never lands in canon; a page save that reached the hearth's canon would read red here.
 *
 * THE KAHUA STAGE WALK (the lift-only fleet stage; meme lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage):
 *   S4 — the page PROPOSES its draft: a tiddler the page saves carries a TW5 button whose `$action-setfield` writes the
 *        island's verb tiddler (`lar:///lararium.local.vm/verb/kahua-propose`, `verb`, `lares-dispatch`, `arg-titles`), and
 *        its proposal id comes from the face's intents plane through the CLI. Digests only cross: before any lift,
 *        `<root>/bags/kahua` holds no file, `kahua get` answers null, `get aperture=arc` misses.
 *   S5 — the OPERATOR'S HAND lifts: the wiki's own put stages the body in the face's local canon (`put recipe=default bag=daemon-0 because=canon-copy-up`), then `lares kahua lift <title> proposal=<id> digest=<d>` binds the staged body by digest; the item
 *        projects at `<root>/bags/kahua/<title path>.tid`; `lares kahua get`, `lares get recipe=default aperture=arc` and the
 *        seat's read (the door the MCP seat's act at lar:///face.draft.reads rides: a `seat`-hand session's `kahua-read`) read the same body.
 *   S6 — the stage reaches the page: the joined page re-edits the draft and the `kahua-shadow` mark casts (a mark needs
 *        the kahua twin beneath the draft); a second propose + lift over the new body clears it (bodies equal).
 *   S7 — CONTROL: a faceless device on the same hearth renders no such title; the hearth's projection carries no
 *        control record (checkpoint, persona act, cap event, seal, binding, intent) under `<root>/bags` or `<root>/wikis`.
 *
 * The daemon wiki stays device-local by ruling (each device keeps its own private working wiki), so no step asks the
 * page to mount the hearth's daemon wiki. The node's own reads decide each step; a timeout only bounds a wait.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { foundStagedHearth, openStaged, stageDir, daemonWikiDir, kahuaStageDir, type LarInstance } from "../../../../tests/harness/instance.js";
import { mintStagedNexusKey } from "../../../../tests/harness/vessel-key.js";
// The published test route answers the custody form a fresh vessel raises (a harness door; never a person's passphrase).
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";
import { KAHUA_PROPOSE_VERB } from "../../../lararium-mesh/dist/kahua-stage.js";

const REPO = resolve(import.meta.dirname, "../../../..");
const WEB_ROOT = join(REPO, "packages/lararium-web/dist");
const RECORD = join(REPO, ".pronaos-build/pronaos-artifact.json");
const WAIT = 120_000;

let hearth: LarInstance | null = null;
let browser: Browser | null = null;
let scratch = "";
let bannerUrl = "";
let bannerAnchor = "";
/** The floor card's carriage file, which the banner prints on a line of its own (`{"kind":"floor-card",…}`). */
let bannerCard = "";
/** The relay the hearth's own origin answers with: the page dials it, and no URL names it. */
const relayOfBanner = (): string => { const u = new URL(bannerUrl); return `${u.protocol === "https:" ? "wss:" : "ws:"}//${u.host}/ws`; };
/** Carry one text in at the page's floor carriage door by its paste road: the page keeps it per origin and boots again. */
async function carryIn(page: Page, text: string): Promise<void> {
  const door = page.locator("#floor-carriage-door");
  await door.locator("[data-lar-carriage-paste]").fill(text);
  await Promise.all([page.waitForEvent("load"), door.locator("[data-lar-carriage-take]").click()]);
}
/** A device arrives at the banner's page and takes the floor card, and (where handed) the place AID apart from it. */
async function arrive(page: Page, opts: { readonly anchored: boolean }): Promise<void> {
  await page.goto(bannerUrl);
  await carryIn(page, bannerCard);
  if (opts.anchored) await carryIn(page, bannerAnchor);
}
let joined: Page | null = null;
const contexts: BrowserContext[] = [];
const lines: string[] = [];

/** Every file under `dir`, recursively; an absent dir holds none. */
function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]);
}

/** The hearth root's projection trees, file → mtime: the disk instrument S1 proves and S3 reads. */
const projection = (): Map<string, number> =>
  new Map([...filesUnder(join(hearth!.root, "bags")), ...filesUnder(join(hearth!.root, "wikis"))].map((f) => [f, statSync(f).mtimeMs]));

const tail = (): string => lines.filter((l) => !l.startsWith("Warning: Global assignment")).slice(-80).join("\n");

/**
 * WHERE A NODE-SIDE DRAFT PROJECTS: the worn face's daemon wiki working top in its face root
 * (`<root>/faces/<pet name>/wiki`).
 * One helper, so the lane repoints every read when the top moves.
 */
const draftPath = (titlePath: string, ext: string): string => join(daemonWikiDir(hearth!.root), `${titlePath}${ext}`);
/** Where a LIFTED kahua item projects: the face's stage in its face root (`<root>/faces/<pet name>/stage`), sited by title. */
const stagePath = (titlePath: string): string => join(kahuaStageDir(hearth!.root), `${titlePath}.tid`);

/** Poll a predicate on the hearth's disk or CLI to a bound; answer its last reading. */
async function settle<T>(read: () => T | Promise<T>, done: (v: T) => boolean, ms = 30_000): Promise<T> {
  const deadline = performance.now() + ms;
  for (;;) {
    const v = await read();
    if (done(v) || performance.now() > deadline) return v;
    await new Promise((r) => setTimeout(r, 250));
  }
}

/**
 * CONTROL RECORDS NEVER PROJECT. Every file under the hearth's `bags/` and `wikis/` names a content title; a title in a
 * control plane (a checkpoint, a persona act, a cap event, a seal, a binding, an intent entry, a verb outcome) under
 * either tree reads as a leak of the control plane onto disk.
 */
const CONTROL_TITLE = /checkpoint|persona[-_/]?act|cap[-_/]?event|\/seal|binding|intent|outcomes?\/|summons|delegation|\$:\//i;
function controlRecordsOnDisk(): string[] {
  return [...filesUnder(join(hearth!.root, "bags")), ...filesUnder(join(hearth!.root, "wikis"))].filter((f) => {
    const rel = f.slice(hearth!.root.length);
    const title = /^title: (.*)$/m.exec((() => { try { return readFileSync(f, "utf8").slice(0, 4000); } catch { return ""; } })())?.[1] ?? "";
    return CONTROL_TITLE.test(rel) || CONTROL_TITLE.test(title);
  }).map((f) => f.slice(hearth!.root.length));
}

/** Author a NEW tiddler in the joined page through its own toolbar and editor; answer once the body paints. */
async function authorInPage(page: Page, title: string, body: string): Promise<void> {
  const NEW_TIDDLER = '[class*="Buttons%2Fnew-tiddler"][data-lar-rid]';
  expect(await page.waitForFunction((s) => !!document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection")?.querySelector(s),
    NEW_TIDDLER, { timeout: WAIT }).then(() => true).catch(() => false), `no new-tiddler button painted in the pane\n${tail()}`).toBe(true);
  expect(await clickIn(page, NEW_TIDDLER), "the new-tiddler button left the pane before its click").toBe(true);
  expect(await waitPane(page, "tc-tiddler-edit-frame"), "the new tiddler's edit frame never opened").toBe(true);
  expect(await fillIn(page, ".tc-tiddler-edit-frame input.tc-titlebar[data-lar-rid]", title)).toBe(true);
  expect(await fillIn(page, ".tc-tiddler-edit-frame textarea[data-lar-rid]", body)).toBe(true);
  expect(await clickIn(page, '.tc-tiddler-edit-frame [class*="Buttons%2Fsave"][data-lar-rid]'), "no save button in the edit frame").toBe(true);
  // The save rides the worker: wait on the view frame itself and the edit frame's leaving, never on the body text, which the
  // edit frame's own field already serialises before the save lands.
  expect(await waitSel(page, `.tc-tiddler-view-frame[data-tiddler-title="${title}"]`), `the saved view frame of ${title} never painted\n${tail()}`).toBe(true);
  expect(await waitSel(page, ".tc-tiddler-edit-frame", false), `the edit frame never closed after the save\n${tail()}`).toBe(true);
}

/** Re-open an existing tiddler's editor in the page, replace its body, save; answer once the new body paints. */
async function reviseInPage(page: Page, title: string, body: string): Promise<void> {
  const frame = `[data-tiddler-title="${title}"]`;
  expect(await clickIn(page, `${frame} [class*="Buttons%2Fedit"][data-lar-rid]`), `no edit button on ${title}\n${tail()}`).toBe(true);
  expect(await waitPane(page, "tc-tiddler-edit-frame"), "the edit frame never opened").toBe(true);
  const before = await frameText(page, title);
  expect(await fillIn(page, ".tc-tiddler-edit-frame textarea[data-lar-rid]", body)).toBe(true);
  const typed = await page.evaluate(() => (document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection")?.querySelector(".tc-tiddler-edit-frame textarea") as HTMLTextAreaElement | null)?.value ?? "(no textarea)");
  expect(await clickIn(page, '.tc-tiddler-edit-frame [class*="Buttons%2Fsave"][data-lar-rid]'), "no save button in the edit frame").toBe(true);
  // As in authoring: the edit frame's leaving marks the save landed; only then does the body read count.
  await waitSel(page, ".tc-tiddler-edit-frame", false);
  const painted = await waitPane(page, body);
  if (!painted) {
    expect(painted, [
      "the revised body never painted",
      `  wanted:        ${JSON.stringify(body)}`,
      `  frame before:  ${JSON.stringify(before)}`,
      `  textarea held: ${JSON.stringify(typed)}`,
      `  frame now:     ${JSON.stringify(await frameText(page, title))}`,
      tail(),
    ].join("\n")).toBe(true);
  }
}

/** The text a title's rendered frame carries in the pane (its body, as painted), or a note that none stands. */
const frameText = (page: Page, title: string) => page.evaluate((t) => {
  const frames = [...(document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection")?.querySelectorAll("[data-tiddler-title]") ?? [])]
    .filter((el) => el.getAttribute("data-tiddler-title") === t);
  return frames.length ? frames.map((el) => (el.querySelector(".tc-tiddler-body")?.textContent ?? el.textContent ?? "").trim().slice(0, 300)).join(" | ") : "(no frame)";
}, title);

/** The draft S3 authored and the walk lifts. */
const DRAFT = { title: "L4/page-new", body: "NEW FROM THE PAGE stage-walk", body2: "REVISED IN THE PAGE stage-walk" };
/**
 * THE PROPOSE TIDDLER the page authors: a TW5 button that dispatches `kahua-propose` for the draft and the shadow mark
 * the draft casts. Proposal ids come from the face's intents plane through the CLI.
 */
const PROPOSE_TITLE = "L4/propose";
const PROPOSE_BODY = [
  `<$button class="walk-propose"><$action-setfield $tiddler="lar:///lararium.local.vm/verb/kahua-propose" verb="kahua-propose" lares-dispatch="1" arg-titles="${DRAFT.title}"/>propose</$button>`,
  `<$list filter="[[${DRAFT.title}]kahua-shadow[]]" variable="hit"><span class="walk-shadow"><<hit>></span></$list>`,
].join("\n\n");

/**
 * Distinct proposal intent ids read from the face's intents plane: `lares intent show json=true` answers the plane's
 * pane lines (`{ lines: [{ id, verb, status, … }] }`). The page's `kahua-propose` verb writes each proposal as an intent of
 * the canon's own verb, `KAHUA_PROPOSE_VERB` (`kahua-lift`), the one `lares kahua lift proposal=` binds. A bare `lares intent` names no act and refuses its usage, so a read
 * that refuses throws with the CLI's own words rather than reading as "no proposal yet".
 */
const proposalIds = async (hearth: Hearth): Promise<string[]> => {
  const read = await hearth.cli(["intent", "show", "json=true"]);
  if (read.code !== 0) throw new Error(`lares intent show refused (exit ${read.code}):\n${read.stdout.slice(-400)}\n${read.stderr.slice(-400)}`);
  const entries = (JSON.parse(read.stdout.trim().split("\n").pop() ?? "{}") as { entries?: Array<{ id?: string; verb?: string }> }).entries ?? [];
  return [...new Set(entries.filter((entry) => entry.verb === KAHUA_PROPOSE_VERB && typeof entry.id === "string").map((entry) => entry.id!))];
};
/** Whether a RENDERED element matches `sel` in the pane: the edit textarea serialises its source, so a substring read lies. */
const paneHas = (page: Page, sel: string) => page.evaluate((s) => !!document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection")?.querySelector(s), sel);
const waitSel = (page: Page, sel: string, present = true) =>
  page.waitForFunction(([s, want]) => !!document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection")?.querySelector(s as string) === want,
    [sel, present] as const, { timeout: WAIT }).then(() => true).catch(() => false);
const shadowed = (page: Page): Promise<boolean> => paneHas(page, "span.walk-shadow");
/** What the shadow span says (the filter's own answer: the title, or an operator's error naming itself). */
const shadowText = (page: Page) => page.evaluate(() => document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection")?.querySelector("span.walk-shadow")?.textContent ?? "");

// ── the seat's read, through the door the MCP seat's act at lar:///face.draft.reads rides: a local session under the `seat` hand ─────────
// The python seat (`lares_mcp.py`) speaks `session:open` then `session:act kahua-read` over the vessel's UDS; the walk speaks
// the same two frames from node, so the read stands on the house's own door and no host interpreter.
async function seatRead(title: string): Promise<Record<string, unknown>> {
  const { openLocalSession } = await import(join(REPO, "packages/lares-cli/dist/src/session-connector.js")) as {
    openLocalSession: (o: { faceRef: string; hand?: string; dataDir?: string | null }) => Promise<{ act(act: string, args: Record<string, unknown>): Promise<{ answer: Record<string, unknown> }>; close(): Promise<void> }>;
  };
  const session = await openLocalSession({ faceRef: "h0", hand: "seat", dataDir: join(hearth!.root, "hearth/vessel") });
  try { return (await session.act("kahua-read", { action: "get", title })).answer; }
  finally { await session.close(); }
}

async function awaitLive(page: Page): Promise<string> {
  return page.waitForFunction(() => {
    const items = [...document.querySelectorAll("#vessel .line")];
    const t = items.find((r) => r.querySelector(".k")?.textContent === "status")?.querySelector(".v")?.textContent ?? "";
    return t.startsWith("live") || t.startsWith("boot failed") ? t : false;
  }, undefined, { timeout: WAIT }).then((h) => h.jsonValue() as Promise<string>).catch(() => "never live");
}

/** The projected pane's shadow root, read and clicked through one accessor. */
const pane = (page: Page) => page.evaluate(() => document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection")?.innerHTML ?? "");
const clickIn = (page: Page, sel: string) => page.evaluate((s) => {
  const el = document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection")?.querySelector(s) as HTMLElement | null;
  if (!el) return false;
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
  return true;
}, sel);
const fillIn = (page: Page, sel: string, value: string) => page.evaluate(([s, v]) => {
  const el = document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection")?.querySelector(s!) as HTMLInputElement | HTMLTextAreaElement | null;
  if (!el) return false;
  el.value = v!;
  el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
  return true;
}, [sel, value]);
const waitPane = (page: Page, needle: string) =>
  page.waitForFunction((n) => (document.getElementById("projection")?.shadowRoot?.querySelector(".lar-projection")?.innerHTML ?? "").includes(n),
    needle, { timeout: WAIT }).then(() => true).catch(() => false);

beforeAll(async () => {
  scratch = mkdtempSync(join(stageDir(), "stage-walk-"));
  hearth = await openStaged({
    tag: "stage-walk",
    found: async (cli, root) => { await foundStagedHearth(cli, root, "hearth"); await mintStagedNexusKey(root); },
    daemonEnv: { LAR_PRONAOS_WEB_ROOT: WEB_ROOT, LAR_PRONAOS_ARTIFACT_RECORD: RECORD },
  });
  const deadline = performance.now() + WAIT;
  for (;;) {
    bannerUrl = /^\[lararium\] {3}(https?:\/\/\S+) {3}\(/m.exec(hearth.bootLog())?.[1] ?? "";
    bannerAnchor = /^\[lararium\] floor anchor: ([0-9a-f]{64}) /m.exec(hearth.bootLog())?.[1] ?? "";
    bannerCard = /^\[lararium\] {3}(\{"kind":"floor-card".*\})$/m.exec(hearth.bootLog())?.[1] ?? "";
    if ((bannerUrl && bannerAnchor && bannerCard) || performance.now() > deadline) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  browser = await chromium.launch({ headless: true, ...(process.env["LAR_CHROMIUM"] ? { executablePath: process.env["LAR_CHROMIUM"] } : {}) });
}, 600_000);

afterAll(async () => {
  if (scratch) {
    writeFileSync(join(scratch, "hearth.log"), hearth?.bootLog() ?? "");
    writeFileSync(join(scratch, "device.log"), lines.join("\n"));
  }
  for (const c of contexts) await c.close().catch(() => undefined);
  await browser?.close();
  await hearth?.stop();
});

/** The text the one read door answered: a meme's carrier (`meme.text`), or the record a meme lens found holding none (`tiddler.fields.text`). */
const textOf = (stdout: string): string | undefined => {
  const data = (JSON.parse(stdout) as { data: { meme?: { text?: string }; tiddler?: { fields?: { text?: string } } | null } }).data;
  return data.meme?.text ?? data.tiddler?.fields?.text;
};

/**
 * STAGE, THEN READ THE PREVIEW: the wiki's own put lands the body in the face's local canon (`bags/daemon-0`; the kahua stage
 * verb burned into the put), and a lift naming no digest prints the preview a person reads and refuses unconfirmed, off a
 * terminal. The digest comes off that preview, as the person names it back.
 */
async function stageForLift(title: string, body: string, proposal: string): Promise<string> {
  const staged = await hearth!.cli(["put", `title=${title}`, "recipe=default", "bag=daemon-0", "because=canon-copy-up", `text=${body}`, "json=true"]);
  expect(staged.code, `${staged.stdout}\n${staged.stderr}`).toBe(0);
  const preview = await hearth!.cli(["kahua", "lift", title, `proposal=${proposal}`, "taint=none"]);
  expect(preview.stderr, preview.stderr).toMatch(/kahua-lift-unconfirmed/);
  const digest = /entry digest\s+([0-9a-f]{64})/.exec(preview.stderr)?.[1];
  expect(digest, preview.stderr).toMatch(/^[0-9a-f]{64}$/);
  return digest!;
}

describe("the stage walk: the node half, the join, and the page's save route", () => {
  test("S1 — a CLI put to recipe default projects under <root>/faces/<pet name>/wiki and reads back the same bytes", async () => {
    const uri = "lar:///t.stage.walk/cli-put";
    const file = join(scratch, "cli.txt");
    writeFileSync(file, "hello from the CLI\n");
    const repoBefore = filesUnder(join(REPO, "wikis")).length;
    const put = await hearth!.cli(["put", `title=${uri}`, "recipe=default", `file=${file}`, "json=true"]);
    expect(put.code, `${put.stdout.slice(-400)}\n${put.stderr.slice(-400)}`).toBe(0);
    // A utf8 file rides as words with no type the line never named (5c98deac9), so the carrier projects as a `.tid`.
    const carrier = draftPath("t.stage.walk/cli-put", ".tid");
    const deadline = performance.now() + 30_000;
    while (!existsSync(carrier) && performance.now() < deadline) await new Promise((r) => setTimeout(r, 250));
    expect(existsSync(carrier), filesUnder(join(hearth!.root, "faces")).join("\n")).toBe(true);
    const projected = readFileSync(carrier, "utf8");
    expect(projected).toContain(`title: ${uri}`);
    expect(projected.endsWith("\n\nhello from the CLI\n"), projected).toBe(true);
    const got = await hearth!.cli(["get", `title=${uri}`, "recipe=default", "aperture=arc", "json=true"]);
    expect(got.code, got.stderr).toBe(0);
    expect(textOf(got.stdout)).toBe("hello from the CLI\n");
    expect(filesUnder(join(REPO, "wikis")).length).toBe(repoBefore);
  });

  test("S2 — a fresh browser joins the hearth's face through the fleet-join door and crosses connected", async () => {
    const context = await browser!.newContext();
    await armTestCustody(context, "stage-walk");
    contexts.push(context);
    const page = await context.newPage();
    page.on("console", (m) => { lines.push(m.text()); });
    page.on("pageerror", (e) => { lines.push(`[pageerror] ${e.message}`); });
    await arrive(page, { anchored: true });
    expect(await awaitLive(page), tail()).toMatch(/^live/);
    const offerFile = join(scratch, "offer.json"), requestFile = join(scratch, "request.json"), answerFile = join(scratch, "answer.json");
    const offered = await hearth!.cli(["fleet", "join", "offer", `out=${offerFile}`]);
    expect(offered.code, offered.stderr).toBe(0);
    await page.locator("#admit-paste").fill(readFileSync(offerFile, "utf8"));
    await page.locator("#admit-apply").click();
    const minted = await page.waitForFunction(() => {
      const s = document.querySelector("#admit-status")?.textContent ?? "";
      if (s.startsWith("✗")) return { refused: s };
      return s.startsWith("✓ request minted") ? { request: (document.querySelector("#admit-paste") as HTMLTextAreaElement).value } : false;
    }, undefined, { timeout: WAIT }).then((h) => h.jsonValue() as Promise<{ refused?: string; request?: string }>);
    expect(minted.refused, tail()).toBeUndefined();
    writeFileSync(requestFile, minted.request!);
    const relay = relayOfBanner();
    const answered = await hearth!.cli(["fleet", "join", "answer", requestFile, `sync-url=${relay}`, `out=${answerFile}`]);
    expect(answered.code, answered.stderr).toBe(0);
    await page.evaluate(() => { (globalThis as { __beforeLand?: boolean }).__beforeLand = true; });
    await page.locator("#admit-paste").fill(readFileSync(answerFile, "utf8"));
    await page.locator("#admit-apply").click();
    await page.waitForFunction(() => (globalThis as { __beforeLand?: boolean }).__beforeLand !== true, undefined, { timeout: WAIT, polling: 250 }).catch(() => null);
    expect(await awaitLive(page), tail()).toMatch(/^live/);
    const standing = await page.waitForFunction(() => document.querySelector('[data-live-status="connection"]')?.getAttribute("data-standing") === "connected",
      undefined, { timeout: WAIT }).then(() => "connected").catch(() => "not connected");
    expect(standing, tail()).toBe("connected");
    // THE DAEMON SURFACE: the app shell's universal summon flips #projection to this device's daemon wiki (both surfaces
    // stand mounted; a pure gate flip). The daemon's working-surface wrapper paints above its story as the proof.
    await page.locator("#summon-daemon").click();
    expect(await waitPane(page, "data-lares-surface="), `the daemon surface never painted after the summon\n${tail()}`).toBe(true);
    joined = page;
  });

  test("S3 — a NEW tiddler saved in the joined page paints there, and nothing reaches the hearth's disk or its canon", async () => {
    const page = joined;
    expect(page, "S2 joined no page").not.toBeNull();
    const before = projection();
    const { title, body } = DRAFT;
    // The joined boot re-renders the pane after the crossing stands: `authorInPage` waits for the toolbar's own button to paint.
    await authorInPage(page!, title, body);
    expect(await waitPane(page!, body), `the saved body never painted\n${tail()}`).toBe(true);
    expect(await pane(page!)).toContain(`data-tiddler-title="${title}"`);
    // A bound for the sync and the projector to act, were the save to reach the hearth at all (S1 proved the instrument).
    await new Promise((r) => setTimeout(r, 8_000));
    const after = projection();
    const moved = [...after].filter(([f, t]) => before.get(f) !== t).map(([f]) => f.slice(hearth!.root.length));
    expect(moved, "a page save moved files under the hearth's projection").toEqual([]);
    const holding = [...after.keys()].filter((f) => { try { return readFileSync(f, "utf8").includes(body); } catch { return false; } });
    expect(holding).toEqual([]);
    for (const args of [["get", `title=${title}`, "bag=lares", "aperture=arc", "json=true"], ["get", `title=${title}`, "recipe=default", "aperture=arc", "json=true"]] as const) {
      const r = await hearth!.cli(args);
      expect(r.code, `${args.join(" ")}: ${r.stdout.slice(0, 300)}`).toBe(3);
      expect(r.stdout).toMatch(/not-found/);
    }
  });

  let proposal = "";

  test("S4 — the page proposes its draft by digest; CONTROL: before the lift the stage holds no file and no read finds the item", async () => {
    const page = joined;
    expect(page, "S2 joined no page").not.toBeNull();
    await authorInPage(page!, PROPOSE_TITLE, PROPOSE_BODY);
    expect(await waitSel(page!, "button.walk-propose"), `the propose button never painted\n${tail()}`).toBe(true);
    expect(await waitSel(page!, ".tc-tiddler-edit-frame", false), "the edit frame stayed open after the save").toBe(true);
    expect(await shadowed(page!), `a draft with no kahua twin casts no shadow; the span reads: ${await shadowText(page!)}`).toBe(false);
    expect(await clickIn(page!, "button.walk-propose"), "no propose button in the pane").toBe(true);
    const ids = await settle(() => proposalIds(hearth!), (v) => v.length > 0, 10_000);
    expect(ids.length, `the intents plane names no proposal id\n${tail()}`).toBe(1);
    proposal = ids[0]!;
    // Digests only crossed: nothing stands on the stage until the operator's hand lifts.
    expect(existsSync(stagePath(DRAFT.title))).toBe(false);
    expect(filesUnder(kahuaStageDir(hearth!.root))).toEqual([]);
    const got = await hearth!.cli(["kahua", "get", DRAFT.title]);
    expect(got.code, got.stderr).toBe(0);
    expect((JSON.parse(got.stdout) as { item: unknown }).item).toBeNull();
    const meme = await hearth!.cli(["get", `title=${DRAFT.title}`, "recipe=default", "aperture=arc", "json=true"]);
    expect(meme.stdout, meme.stdout.slice(0, 300)).toMatch(/not-found/);
  });


  test("S5 — the operator's hand lifts the proposal; the item projects under <root>/bags/kahua and the CLI, the recipe and the MCP seat read it", async () => {
    expect(proposal, "S4 handed over no proposal id").toMatch(/^[0-9a-f]{64}$/);
    // A lift names a STAGED entry: the body lands in the face's local canon first, and the lift names the digest its preview printed.
    const digest = await stageForLift(DRAFT.title, DRAFT.body, proposal);
    const lifted = await hearth!.cli(["kahua", "lift", DRAFT.title, `proposal=${proposal}`, `digest=${digest}`, "taint=none"]);
    expect(lifted.code, `${lifted.stdout}\n${lifted.stderr}`).toBe(0);
    const cid = (JSON.parse(lifted.stdout) as { cid: string }).cid;
    expect(cid).toMatch(/^[0-9a-f]{64}$/);
    const at = stagePath(DRAFT.title);
    expect(await settle(() => existsSync(at), (v) => v), `nothing landed at ${at}:\n${filesUnder(join(hearth!.root, "bags")).join("\n")}`).toBe(true);
    const file = readFileSync(at, "utf8");
    expect(file).toContain(`title: ${DRAFT.title}`);
    expect(file).toContain(DRAFT.body);
    const got = await hearth!.cli(["kahua", "get", DRAFT.title]);
    expect(got.code, got.stderr).toBe(0);
    // One standing head: the lift's revision carries the body and the proposal it bound (a fork reads `siblings`).
    expect((JSON.parse(got.stdout) as { item: unknown }).item).toMatchObject({ title: DRAFT.title, status: "standing", heads: [{ text: DRAFT.body, proposal }] });
    const meme = await hearth!.cli(["get", `title=${DRAFT.title}`, "recipe=default", "aperture=arc", "json=true"]);
    expect(meme.code, `${meme.stdout.slice(0, 400)}\n${meme.stderr.slice(0, 400)}`).toBe(0);
    expect(textOf(meme.stdout)).toBe(DRAFT.body);
    const said = await seatRead(DRAFT.title);
    const answer = (said["output"] ?? said) as { item?: { status?: string; heads?: Array<{ text?: string }> } | null };
    expect(answer.item?.status, `the seat read ${JSON.stringify(said)}`).toBe("standing");
    expect(answer.item?.heads?.map((h) => h.text), `the seat read ${JSON.stringify(said)}`).toEqual([DRAFT.body]);
  }, 180_000);

  test("S6 — the stage reaches the page: a re-edit casts the kahua-shadow mark, and a second propose + lift clears it", async () => {
    const page = joined!;
    // The lifted twin stands under the page's draft once the stage syncs; equal bodies cast no mark.
    expect(await shadowed(page), `equal bodies cast no shadow; the span reads: ${await shadowText(page)}`).toBe(false);
    await reviseInPage(page, DRAFT.title, DRAFT.body2);
    expect(await waitSel(page, "span.walk-shadow"), `the revised draft cast no shadow: the stage never reached the page\n${tail()}`).toBe(true);
    expect(await clickIn(page, "button.walk-propose"), "no propose button in the pane").toBe(true);
    const ids = await settle(() => proposalIds(hearth!), (v) => v.length >= 2, WAIT);
    expect(ids.length, `the second propose wrote no intent\n${tail()}`).toBe(2);
    const second = ids.find((id) => id !== proposal)!;
    expect(second).toMatch(/^[0-9a-f]{64}$/);
    // A lift names a STAGED entry: the body lands in the face's local canon first, and the lift names the digest its preview printed.
    const digest = await stageForLift(DRAFT.title, DRAFT.body2, second);
    const lifted = await hearth!.cli(["kahua", "lift", DRAFT.title, `proposal=${second}`, `digest=${digest}`, "taint=none"]);
    expect(lifted.code, `${lifted.stdout}\n${lifted.stderr}`).toBe(0);
    expect(await settle(() => readFileSync(stagePath(DRAFT.title), "utf8"), (v) => v.includes(DRAFT.body2))).toContain(DRAFT.body2);
    expect(await waitSel(page, "span.walk-shadow", false), `the shadow mark stayed after the second lift\n${tail()}`).toBe(true);
    const history = await hearth!.cli(["kahua", "get", DRAFT.title, "history=true"]);
    expect((JSON.parse(history.stdout) as { history: unknown[] }).history.length).toBe(2);
  }, 240_000);

  test("S7 — CONTROL: a faceless device on the same hearth never sees the item; no control record projects under <root>/bags or <root>/wikis", async () => {
    const context = await browser!.newContext();
    await armTestCustody(context, "stage-walk-stranger");
    contexts.push(context);
    const stranger = await context.newPage();
    stranger.on("console", (m) => { lines.push(`[stranger] ${m.text()}`); });
    await arrive(stranger, { anchored: true });
    expect(await awaitLive(stranger), tail()).toMatch(/^live/);
    // The stranger renders the SAME list the joined page did: a stage title reads as a tiddler only where the stage mounts.
    await authorInPage(stranger, "L4/stranger-reads", `<$list filter="[[${DRAFT.title}]is[tiddler]]"><span class="walk-leak">LEAKED</span></$list><span class="walk-stranger-ready">ready</span>`);
    expect(await waitSel(stranger, "span.walk-stranger-ready"), `the stranger's list never painted\n${tail()}`).toBe(true);
    await new Promise((r) => setTimeout(r, 5_000));
    expect(await paneHas(stranger, "span.walk-leak")).toBe(false);
    // barrier: the hearth's projector settled the walk's writes: S5 read the lifted item's file under the stage folder before this test began
    expect(controlRecordsOnDisk()).toEqual([]);
    // The daemon stays the control plane, CRDT only: no `bags/daemon` dir ever projects.
    expect(existsSync(join(hearth!.root, "bags/daemon"))).toBe(false);
    expect(existsSync(join(hearth!.root, "wikis/daemon"))).toBe(false);
  }, 240_000);
});
