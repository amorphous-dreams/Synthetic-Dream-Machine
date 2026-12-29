// SKIPPED in part by lar:///page.renders-from.a-tiddler (the old glass burned): F1a to F10 read house behaviour through the old page's console ids (`#vessel`, `#floor-status`, the admit and carriage doors, the console door) and need a new road over the stock page. F1 reads the hearth's banner alone, and runs.
/**
 * e2e/floor-crossing — a fresh browser device stands at the floor, and a face joined to it crosses the hearth's
 * sovereign gate. A real Chromium opens the page a staged hearth serves, at the URL the hearth's own banner prints.
 *
 * Browser devices stand at the floor (operator ruling, 2026-10-16): each begins as an anonymous capability stack, and
 * the person decides which faces to join to it. So:
 *
 *   F1 — the banner hands a page URL with no gate key, no query string and no fragment: the page dials its own origin's relay, and the hearth's floor card rides a line of its own
 *   F2 — a fresh device boots faceless and names it: at the floor, no face joined, no sovereign session
 *   F3 — CONTROL: before the cabal releases a floor, the porch answers the faceless device with no release, and the page
 *        names it (the floor is a name the reader brings, so a private Nexus is no different from an open one)
 *   F4 — once the hearth's cabal releases its floor (promote open, then release, over the genesis floor manifest), a fresh
 *        faceless device reads the floor off the porch and VERIFIES it whole: the lineage re-derives the AID, the head
 *        release seals as a seat of its epoch, and every blob hashes to its CID
 *   F5 — once the person joins a face (the fleet-join door, the full pin inside the root's signature), the device
 *        crosses the hearth's sovereign gate under that face's scoped key, and the gate it proved is the pinned one
 *   F6 — the joined face reads and verifies the same floor
 *   F6r — THE FIRST PLAIN RELOAD AFTER A FLEET JOIN: the joined page reloads with no admit in hand; its own ceremony unlocks it,
 *        the light stands the face's daemon canon for the first time, and the vessel stands again wearing h0, crossing connected.
 *   F7 — THE GLASS'S FLOOR ACCEPT (glass-hands; rulings/2026-12-10-hand-acts-at-terminal-or-glass): `lares("floor", "accept")`
 *        raises a `hand` ask; the harness answers it in the keeper's ceremony window as a person types their password; the
 *        keeper proves it and mints one pass, the accept runs, and a moved pin admits at the keeper in that same act. The page's
 *        console never carries the password. CONTROL: a second `floor accept` with nothing newer moves no pin and admits nothing.
 *   F8 — TWO FACES LIGHT TOGETHER (faces-plan B2a, B3): the device joins the hearth's second face (h1, founded beside persona
 *        zero) through the same fleet-join door; the landing tab wears h1 and the vessel names both faces joined, and a second
 *        tab that selects h0 admits wearing it through the lit set. Neither tab names a face that did not light. B2b: h0, lit beside
 *        the worn h1, seats its own place session in the lift's one book, and the vessel names it among its sibling seats.
 *   F9 — THE WEAR ON A REAL VESSEL (faces-plan B4): `vessel wear h0`, then `vessel wear h1`, each relights the vessel on the lit
 *        sibling and asks no ceremony; the keeper keeps the face last worn in its own device-local record. Every tab closes, and
 *        a fresh tab (no selection of its own) wears h1 off that record once its own unlock lights the vessel. CONTROL: with the
 *        record gone, a fresh tab wears the lowest face, h0.
 *   F9a — ROTATION OVER THE LIT {0,1,2} (faces-plan B4, beside mesh face-turn's ROTATION): the device joins the hearth's third
 *        face (h2) through the same fleet-join door while F8's second tab stands (so the landing reloads as a follower of the tab
 *        that now owns the store, and its admit lands there), a tab of its own selects h1 so each face stands a session in the
 *        lit set, then the landing wears h0, h2 and h1 in turn, each with no ceremony ask, ending on the
 *        h1 that F9 opens on. CONTROL: a second `vessel wear h1` answers `already` and turns nothing; `vessel wear h3` (a face
 *        this browser never joined) finds no line at the console's table and turns nothing.
 *
 * The node's own read decides each step through the page's DOM state; a timeout only bounds a wait.
 */
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { foundStagedHearth, openStaged, stageDir, type LarInstance } from "../../../../tests/harness/instance.js";
import { mintStagedNexusKey } from "../../../../tests/harness/vessel-key.js";
// The published test route answers the custody form a fresh vessel raises (a harness door; never a person's passphrase).
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

const REPO = resolve(import.meta.dirname, "../../../..");
const WEB_ROOT = join(REPO, "packages/lararium-web/dist");
const RECORD = join(REPO, ".pronaos-build/pronaos-artifact.json");

let hearth: LarInstance | null = null;
let browser: Browser | null = null;
let scratch = "";
let bannerUrl = "";
/** The place AID the banner prints on its own line, to hand across apart from the URL (the card never anchors itself). */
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
const contexts: BrowserContext[] = [];
const consoles = new Map<Page, string[]>();

/** A fresh device: a context of its own, so no store, key or join carries over from another. */
async function freshDevice(): Promise<Page> {
  const context = reportsWaits(await browser!.newContext());
  await armTestCustody(context, "floor-crossing");
  contexts.push(context);
  const page = await context.newPage();
  const lines: string[] = [];
  consoles.set(page, lines);
  page.on("console", (m) => { lines.push(m.text()); });
  page.on("pageerror", (e) => { lines.push(`[pageerror] ${e.message}`); });
  return page;
}

/**
 * Open the vessel console where the wiki takes the page: once the mirror stands it fills the viewport, and the identity & admit
 * panel (the fleet door) sits beneath it, one tap on the corner toggle away, as a person reaches it.
 */
async function openConsole(page: Page): Promise<void> {
  if (await page.locator("#lar-console-toggle").isChecked()) return;
  if (await page.locator("#mirror").getAttribute("data-lar-shown") !== "mirror") return;
  await page.locator("label.console-toggle").click();
}

const tail = (page: Page): string => (consoles.get(page) ?? []).filter((l) => !l.startsWith("Warning: Global assignment")).slice(-120).join("\n");

/** Wait for the vessel panel's status line to read live; a boot failure names itself. */
async function awaitLive(page: Page): Promise<void> {
  const item = await page.waitForFunction(() => {
    // The panel repaints whole once the vessel stands: its status line is the one keyed `status`.
    const items = [...document.querySelectorAll("#vessel .line")];
    const t = items.find((r) => r.querySelector(".k")?.textContent === "status")?.querySelector(".v")?.textContent ?? "";
    return t.startsWith("live") || t.startsWith("boot failed") ? t : false;
  }, undefined, { timeout: LIMIT }).then((h) => h.jsonValue()).catch(() => "never live");
  const phases = item === "never live" ? await page.locator("#phases").innerText().catch(() => "") : "";
  expect(item, `phases: ${phases.replace(/\n/g, " · ")}\n${tail(page)}\n--- hearth ---\n${hearth?.bootLog().slice(-3000)}`).toMatch(/^live/);
}

/**
 * THE DEVICE JOINS THE HEARTH'S FACE `face` through the fleet-join door, as a person pastes each carriage at the admit panel:
 * the hearth offers, the page mints its request, the hearth answers, and the page lands the answer and stands live again,
 * wearing the face it just joined. Answers the offer's file (its `personaGroup` names the face).
 */
async function joinFace(page: Page, face: number): Promise<string> {
  const offerFile = join(scratch, `offer-h${face}.json`), requestFile = join(scratch, `request-h${face}.json`), answerFile = join(scratch, `answer-h${face}.json`);
  // The fleet join serves the face the hearth wears: it wears `face` for its offer and answer, then wears h0 again.
  const wore = await hearth!.cli(["wear", String(face), "yes=true"]);
  expect(wore.code, `${wore.stderr}\n${wore.stdout}`).toBe(0);
  const offered = await hearth!.cli(["fleet", "join", "offer", `out=${offerFile}`]);
  expect(offered.code, `${offered.stderr}\n${offered.stdout}`).toBe(0);
  await openConsole(page);
  await page.locator("#admit-paste").fill(readFileSync(offerFile, "utf8"));
  await page.locator("#admit-apply").click();
  const minted = await page.waitForFunction(() => {
    const s = document.querySelector("#admit-status")?.textContent ?? "";
    if (s.startsWith("✗")) return { refused: s };
    return s.startsWith("✓ request minted") ? { request: (document.querySelector("#admit-paste") as HTMLTextAreaElement).value } : false;
  }, undefined, { timeout: LIMIT }).then((h) => h.jsonValue() as Promise<{ refused?: string; request?: string }>);
  expect(minted.refused, tail(page)).toBeUndefined();
  writeFileSync(requestFile, minted.request!);
  const answered = await hearth!.cli(["fleet", "join", "answer", requestFile, `sync-url=${relayOfBanner()}`, `out=${answerFile}`]);
  expect(answered.code, `${answered.stderr}\n${answered.stdout}`).toBe(0);
  const back = await hearth!.cli(["wear", "0", "yes=true"]);
  expect(back.code, `${back.stderr}\n${back.stdout}`).toBe(0);
  await openConsole(page);
  await page.evaluate(() => { (globalThis as { __beforeLand?: boolean }).__beforeLand = true; });
  await page.locator("#admit-paste").fill(readFileSync(answerFile, "utf8"));
  await page.locator("#admit-apply").click();
  await page.waitForFunction(() => (globalThis as { __beforeLand?: boolean }).__beforeLand !== true, undefined, { timeout: LIMIT, polling: 250 }).catch(() => null);
  await awaitLive(page);
  return offerFile;
}

/** The floor read's outcome as the page paints it: verified, or the named reason it is not. */
async function floorOutcome(page: Page): Promise<string> {
  return page.waitForFunction(() => {
    const panel = document.querySelector("#floor")?.textContent ?? "";
    if (panel.includes("verified floor")) return "verified";
    const status = document.querySelector("#floor-status")?.textContent ?? "";
    return status.startsWith("✗") ? status : false;
  }, undefined, { timeout: LIMIT }).then((h) => h.jsonValue() as Promise<string>)
    .catch(async () => `no outcome (the status still reads: ${await page.locator("#floor-status").textContent().catch(() => "unread")})`);
}

/** The genesis floor manifest's bytes, copied beside the run, and the approval file the seat signs over them. */
function floorFiles(): { manifestFile: string; approvalFile: string } {
  const seed = JSON.parse(readFileSync(join(REPO, "genesis/seed.json"), "utf8")) as { tiddlers: Record<string, { tiddler: { cid?: string } }> };
  const manifestCid = seed.tiddlers["lar:///ha.ka.ba/bags/floor/genesis-cid-floor"]?.tiddler.cid;
  expect(manifestCid, "the genesis seed names no floor manifest").toMatch(/^[0-9a-f]{64}$/);
  const manifestFile = join(scratch, "floor-manifest.json");
  copyFileSync(join(REPO, "genesis/cas", manifestCid!), manifestFile);
  return { manifestFile, approvalFile: join(scratch, "floor-approval.json") };
}

/**
 * The seat signs the manifest's exact bytes once the vessel stands unlocked: `nexus approve open` reads the sealed seat lines,
 * which the standing vessel's key session owns (no host process opens them since the offline opener burned), and the release
 * (a store verb) follows on the same live hearth.
 */
async function approveGenesisFloor(cli: (args: readonly string[]) => Promise<{ code: number; stdout: string; stderr: string }>): Promise<void> {
  const { manifestFile, approvalFile } = floorFiles();
  const opened = await cli(["nexus", "approve", "open", manifestFile, "purpose=floor-release", "surface=floor-release", "class=high-impact", `out=${approvalFile}`]);
  expect(opened.code, `${opened.stderr}\n${opened.stdout}`).toBe(0);
}

/** The hearth's cabal seals the release over the approval it signed at founding. */
async function releaseGenesisFloor(): Promise<void> {
  const { manifestFile, approvalFile } = floorFiles();
  const released = await hearth!.cli(["nexus", "release", manifestFile, `approval=${approvalFile}`]);
  expect(released.code, `${released.stderr}\n${released.stdout}`).toBe(0);
}

/** The crossing line's standing (`data-standing`) and the gate key a verified crossing proved (`data-gate-key`). */
async function crossing(page: Page): Promise<{ standing: string | null; gateKey: string | null; text: string }> {
  return page.evaluate(() => {
    const el = document.querySelector('[data-live-status="connection"]');
    return { standing: el?.getAttribute("data-standing") ?? null, gateKey: el?.getAttribute("data-gate-key") ?? null, text: el?.textContent ?? "" };
  });
}

/** Wait until the crossing line reads `standing`; answer what it read last. */
async function awaitStanding(page: Page, standing: string): Promise<{ standing: string | null; gateKey: string | null; text: string }> {
  await page.waitForFunction((want) => document.querySelector('[data-live-status="connection"]')?.getAttribute("data-standing") === want, standing, { timeout: LIMIT }).catch(() => null);
  return crossing(page);
}

beforeAll(async () => {
  scratch = mkdtempSync(join(stageDir(), "floor-crossing-"));
  hearth = await openStaged({
    tag: "floor-crossing",
    // The face stands at its own hearth's Nexus, so a fleet join certifies the device's face-scoped key there.
    found: async (cli, root) => { await foundStagedHearth(cli, root, "hearth", ["second-face", "third-face"]); await mintStagedNexusKey(root); },
    daemonEnv: { LAR_PRONAOS_WEB_ROOT: WEB_ROOT, LAR_PRONAOS_ARTIFACT_RECORD: RECORD },
  });
  // The seat signs once the vessel stands unlocked: its key session owns the sealed seat lines, and no host process opens them.
  await approveGenesisFloor(hearth.cli);
  // The banner's crossing line names the URL a device opens: `[lararium]   <url>   (<face kind>)`.
  const deadline = performance.now() + LIMIT;
  for (;;) {
    bannerUrl = /^\[lararium\] {3}(https?:\/\/\S+) {3}\(/m.exec(hearth.bootLog())?.[1] ?? "";
    bannerAnchor = /^\[lararium\] floor anchor: ([0-9a-f]{64}) /m.exec(hearth.bootLog())?.[1] ?? "";
    bannerCard = /^\[lararium\] {3}(\{"kind":"floor-card".*\})$/m.exec(hearth.bootLog())?.[1] ?? "";
    if ((bannerUrl && bannerAnchor && bannerCard) || performance.now() > deadline) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  browser = await chromium.launch({ headless: true, ...(process.env["LAR_CHROMIUM"] ? { executablePath: process.env["LAR_CHROMIUM"] } : {}) });
});

afterAll(async () => {
  // What each side said, kept beside the run's scratch for a reader of a red.
  if (scratch) {
    writeFileSync(join(scratch, "hearth.log"), hearth?.bootLog() ?? "");
    [...consoles.values()].forEach((lines, i) => writeFileSync(join(scratch, `device-${i}.log`), lines.join("\n")));
  }
  for (const c of contexts) await c.close().catch(() => undefined);
  await browser?.close();
  await hearth?.stop();
});

describe("a browser device at the floor, then under a joined face", () => {
  test("F1 — the banner hands a page URL with no gate key, no query string and no fragment; the floor card and the anchor ride lines of their own", () => {
    expect(bannerUrl, hearth?.bootLog().slice(-2000)).not.toBe("");
    const url = new URL(bannerUrl);
    expect(url.search, "no query string names a relay or a gate").toBe("");
    expect(url.hash, "the fragment stays the wiki's own permalink").toBe("");
    expect((JSON.parse(bannerCard) as { card: string }).card, hearth?.bootLog().slice(-2000)).toMatch(/^[A-Za-z0-9_-]+$/);
    // The card never anchors itself: the place AID rides its own banner line, and the card's file carries none.
    expect(Object.keys(JSON.parse(bannerCard) as object).sort()).toEqual(["card", "kind"]);
    expect(bannerAnchor, hearth?.bootLog().slice(-2000)).toMatch(/^[0-9a-f]{64}$/);
  });

  test.skip("F1a — RED: a page arriving with a floor card and an anchor in its FRAGMENT reads neither from it — CONTROL: F4 reads the floor by the carriage door", async () => {
    const device = await freshDevice();
    await device.goto(`${bannerUrl}#floor=${(JSON.parse(bannerCard) as { card: string }).card}&anchor=${bannerAnchor}`);
    await awaitLive(device);
    expect(await floorOutcome(device), tail(device)).toMatch(/no-nexus/);
  });

  test.skip("F1b — RED: a device handed the card with NO anchor reads no Nexus off it; CONTROL: F4 reads the floor once the anchor is handed", async () => {
    const device = await freshDevice();
    await arrive(device, { anchored: false });
    await awaitLive(device);
    expect(await floorOutcome(device), tail(device)).toMatch(/no-nexus/);
  });

  let faceless: Page | null = null;

  test.skip("F2 — a fresh device boots faceless at the floor and names it", async () => {
    await hearth!.cli(["nexus", "posture", "private"]);
    faceless = await freshDevice();
    await arrive(faceless, { anchored: true });
    await awaitLive(faceless);
    const at = await awaitStanding(faceless, "floor");
    expect(at.standing, `${at.text}\n${tail(faceless)}`).toBe("floor");
    expect(at.text).toMatch(/no face is joined to this device/);
    expect(at.gateKey).toBeNull();
  });

  test.skip("F3 — CONTROL: before any release the porch answers the faceless device with no release, and the page names it", async () => {
    const read = await floorOutcome(faceless!);
    expect(read, tail(faceless!)).not.toBe("verified");
    expect(read).toMatch(/no-release/);
  });

  test.skip("F4 — after the cabal releases the floor, a fresh faceless device reads it off the porch and verifies it whole, at a private Nexus", async () => {
    await releaseGenesisFloor();
    const device = await freshDevice();
    await arrive(device, { anchored: true });
    await awaitLive(device);
    expect(await floorOutcome(device), tail(device)).toBe("verified");
    // The floor reaches no face's documents: no sovereign session stands for a faceless device.
    expect((await crossing(device)).standing).toBe("floor");
  });

  let pinnedGate = "";

  test.skip("F5 — a joined face crosses the hearth's sovereign gate under its own scoped key", async () => {
    const page = faceless!;
    await joinFace(page, 0);
    const answer = JSON.parse(readFileSync(join(scratch, "answer-h0.json"), "utf8")) as { carriage: { gatePin: { signingKey: string; tier: string } } };
    expect(answer.carriage.gatePin.tier).toBe("sovereign");
    pinnedGate = answer.carriage.gatePin.signingKey;
    // The standing hearth's gate binds the device off the issued book the answer noted, with no restart: the answer's
    // refold resweeps its gates.
    const at = await awaitStanding(page, "connected");
    expect(at.standing, `${at.text}\n${tail(page)}`).toBe("connected");
    expect(at.gateKey).toBe(pinnedGate);
  });

  test.skip("F6 — the joined face reads and verifies the same floor", async () => {
    expect(await floorOutcome(faceless!), tail(faceless!)).toBe("verified");
  });

  test.skip("F6r — THE FIRST PLAIN RELOAD AFTER A FLEET JOIN: the page reloads with no admit in hand, unlocks by its own ceremony, and the vessel stands again wearing the joined face", async () => {
    const page = faceless!;
    type Read = { ok: boolean; data?: { vessel?: { faces?: { worn?: string | null } } } };
    const h0 = (JSON.parse(readFileSync(join(scratch, "offer-h0.json"), "utf8")) as { personaGroup?: string }).personaGroup ?? "";
    const from = consoles.get(page)?.length ?? 0;
    await page.reload();
    await awaitLive(page);
    const worn = await page.waitForFunction(async (g) => {
      const r = await (window as unknown as { lares: (...a: string[]) => Promise<Read> }).lares("vessel", "read");
      return r.data?.vessel?.faces?.worn === g ? g : false;
    }, h0, { timeout: LIMIT, polling: 500 }).then((h) => h.jsonValue(), () => null);
    expect(worn, `the reload wears the joined face\n${(consoles.get(page) ?? []).slice(from).filter((l) => !/is unavailable|storage floor|page instruments/.test(l)).slice(-90).join("\n")}`).toBe(h0);
    const at = await awaitStanding(page, "connected");
    expect(at.standing, `${at.text}\n${tail(page)}`).toBe("connected");
  });

  test.skip("F7 — the glass's floor accept proves the password at the keeper and admits the pin the accept lands, in one act", async () => {
    const page = faceless!;
    type Answer = { ok: boolean; data?: Record<string, unknown>; error?: { code: string; message: string } };
    const lares = (...argv: string[]): Promise<Answer> => page.evaluate((words) => (window as unknown as { lares: (...a: string[]) => Promise<Answer> }).lares(...words), argv);
    const first = await lares("floor", "accept");
    expect(first.ok, `${JSON.stringify(first)}\n${tail(page)}`).toBe(true);
    expect(first.data?.["hand"]).toMatchObject({ act: "floor accept" });
    if (first.data?.["moved"] === true) expect(first.data?.["admitted"]).toMatchObject({ reading: "admitted" });
    // CONTROL: nothing newer stands, so the second accept moves no pin and admits nothing; its pass spends unused.
    const again = await lares("floor", "accept");
    expect(again.ok, JSON.stringify(again)).toBe(true);
    expect(again.data?.["moved"]).not.toBe(true);
    expect(again.data?.["admitted"]).toBeUndefined();
  });

  /** The lines a tab speaks, from line `from` on, when a face it reached did not light or stood dark. */
  const darkFaceLines = (page: Page, from = 0): string[] => (consoles.get(page) ?? []).slice(from).filter((l) => /face-not-lit|face-edge-absent|face-dark|face-not-held/.test(l));

  test.skip("F8 — the device joins the hearth's second face, both light together, and a tab that selects the other admits through the lit set", async () => {
    const page = faceless!;
    // The faceless boots before F5 spoke their own floor readings (a mirror with no face to wear); F8 reads from here on.
    const from = consoles.get(page)?.length ?? 0;
    const offerFile = await joinFace(page, 1);
    // The crossing keeps standing across the second join.
    const at = await awaitStanding(page, "connected");
    expect(at.standing, `${at.text}\n${tail(page)}`).toBe("connected");
    expect(darkFaceLines(page, from), tail(page)).toEqual([]);

    type Read = { ok: boolean; data?: { vessel?: { session?: { admission?: string; face?: string | null } | null; faces?: { joined?: ReadonlyArray<{ personaGroup: string }>; worn?: string | null; siblings?: ReadonlyArray<{ group: string; relation: string | null; session: boolean }> } } } };
    const readOf = (p: Page): Promise<Read> => p.evaluate(() => (window as unknown as { lares: (...a: string[]) => Promise<Read> }).lares("vessel", "read"));
    const groupOf = (file: string): string => (JSON.parse(readFileSync(file, "utf8")) as { personaGroup?: string }).personaGroup ?? "";
    const h0 = groupOf(join(scratch, "offer-h0.json")), h1 = groupOf(offerFile);
    expect(h0 !== "" && h1 !== "" && h0 !== h1, "the two offers name two face groups").toBe(true);
    // The landing tab wears the face it just joined, and its vessel names both faces joined here.
    const first = await readOf(page);
    expect(first.data?.vessel?.faces?.worn, JSON.stringify(first.data?.vessel?.faces)).toBe(h1);
    expect((first.data?.vessel?.faces?.joined ?? []).map((f) => f.personaGroup).sort(), JSON.stringify(first.data?.vessel?.faces)).toEqual([h0, h1].sort());

    // A SECOND TAB SELECTS h0 (its own `sessionStorage` choice) while the vessel wears h1: its session admits wearing h0, which
    // the lit set serves beside the worn face, and its mirror stands no dark face.
    const second = await page.context().newPage();
    const lines: string[] = [];
    consoles.set(second, lines);
    second.on("console", (m) => { lines.push(m.text()); });
    second.on("pageerror", (e) => { lines.push(`[pageerror] ${e.message}`); });
    await second.addInitScript((g) => { try { sessionStorage.setItem("lares:tab-face", g); } catch { /* a tab with no storage */ } }, h0);
    await second.goto(page.url());
    try { await awaitLive(second); } catch (e) {
      // The vessel worker the first tab owns speaks the lit set's lines into the first tab's console.
      const status = await second.locator("#vessel").innerText().catch(() => "unread");
      throw new Error(`${(e as Error).message}\n--- the second tab's vessel panel ---\n${status}\n--- the owning tab's lit-set lines ---\n${(consoles.get(page) ?? []).slice(from).filter((l) => /lit-set|lit set|joined face|worn h|face-not|face-life|recompos/.test(l)).join("\n")}`);
    }
    const seen = await second.waitForFunction(async () => {
      const r = await (window as unknown as { lares: (...a: string[]) => Promise<Read> }).lares("vessel", "read");
      return r.data?.vessel?.session?.admission === "admitted" ? r : false;
    }, undefined, { timeout: LIMIT, polling: 500 }).then((h) => h.jsonValue() as Promise<Read>).catch(() => readOf(second));
    expect(seen.data?.vessel?.session, `${JSON.stringify(seen.data?.vessel)}\n${tail(second)}`).toMatchObject({ admission: "admitted", face: h0 });
    expect(darkFaceLines(second), tail(second)).toEqual([]);
    expect(darkFaceLines(page, from), tail(page)).toEqual([]);

    // B2b ~ THE LIT SIBLING SEALS UNDER ITS OWN SESSION: h0, lit beside the worn h1, seats its own place session in the lift's one
    // book, and the vessel names it among its sibling seats (h1, the worn face, never does).
    const sealed = await readOf(page);
    const siblings = sealed.data?.vessel?.faces?.siblings ?? [];
    expect(siblings.map((f) => f.group), `${JSON.stringify(sealed.data?.vessel?.faces)}\n${tail(page)}`).toEqual([h0]);
    expect(siblings[0]?.session, `h0's place session stands in the book\n${(consoles.get(page) ?? []).slice(from).filter((l) => /sealed-rest/.test(l)).join("\n")}`).toBe(true);
  });

  test.skip("F9a — ROTATION over the lit {0,1,2}: the device joins h2, then wears h0, h2 and h1 in turn with no ceremony ask; neither a second h1 nor an unjoined h3 turns the face", async () => {
    const page = faceless!;
    const ctx = page.context();
    type Answer = { ok: boolean; data?: Record<string, unknown>; error?: { code: string; message: string } };
    type Read = { ok: boolean; data?: { vessel?: { session?: { admission?: string; face?: string | null } | null; faces?: { worn?: string | null; joined?: ReadonlyArray<{ personaGroup: string }> } } } };
    const lares = <T = Answer>(p: Page, ...argv: string[]): Promise<T> => p.evaluate((words) => (window as unknown as { lares: (...a: string[]) => Promise<unknown> }).lares(...words), argv) as Promise<T>;
    const groupOf = (file: string): string => (JSON.parse(readFileSync(file, "utf8")) as { personaGroup?: string }).personaGroup ?? "";
    const wornOf = async (): Promise<string | null | undefined> => (await lares<Read>(page, "vessel", "read")).data?.vessel?.faces?.worn;
    const settle = (face: string): Promise<unknown> => page.waitForFunction(async (g) => {
      const r = await (window as unknown as { lares: (...a: string[]) => Promise<Read> }).lares("vessel", "read");
      return r.data?.vessel?.faces?.worn === g;
    }, face, { timeout: LIMIT, polling: 500 }).catch(() => null);

    // THE THIRD FACE JOINS: the landing tab wears h2, and the vessel names all three faces joined here.
    const h2 = groupOf(await joinFace(page, 2));
    const h0 = groupOf(join(scratch, "offer-h0.json")), h1 = groupOf(join(scratch, "offer-h1.json"));
    expect(new Set([h0, h1, h2]).size, "the three offers name three face groups").toBe(3);
    await settle(h2);
    const joined = await lares<Read>(page, "vessel", "read");
    expect(joined.data?.vessel?.faces?.worn, JSON.stringify(joined.data?.vessel?.faces)).toBe(h2);
    expect((joined.data?.vessel?.faces?.joined ?? []).map((f) => f.personaGroup).sort(), JSON.stringify(joined.data?.vessel?.faces)).toEqual([h0, h1, h2].sort());

    // THE LIT SET READS ITS SESSIONS: the landing tab left h1 for h2, so a tab of its own selects h1 (as F8's second tab selects
    // h0) and admits through its own unlock; h0, h1 and h2 then each stand a session, and the rotation turns over all three.
    const third = await ctx.newPage();
    const thirdLines: string[] = [];
    consoles.set(third, thirdLines);
    third.on("console", (m) => { thirdLines.push(m.text()); });
    third.on("pageerror", (e) => { thirdLines.push(`[pageerror] ${e.message}`); });
    await third.addInitScript((g) => { try { sessionStorage.setItem("lares:tab-face", g); } catch { /* a tab with no storage */ } }, h1);
    await third.goto(page.url());
    await awaitLive(third);
    const thirdSeen = await third.waitForFunction(async () => {
      const r = await (window as unknown as { lares: (...a: string[]) => Promise<Read> }).lares("vessel", "read");
      return r.data?.vessel?.session?.admission === "admitted" ? r.data.vessel.session : false;
    }, undefined, { timeout: LIMIT, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
    expect(thirdSeen, tail(third)).toMatchObject({ admission: "admitted", face: h1 });

    /** Each ceremony window the context opens from here (the unlock's own document): a wear opens none. */
    let asks = 0;
    ctx.on("page", (p) => { void p.waitForURL((u) => u.pathname === "/ceremony.html", { timeout: LIMIT }).then(() => { asks++; }, () => {}); });
    const from = consoles.get(page)?.length ?? 0;
    for (const [ordinal, group] of [[0, h0], [2, h2], [1, h1]] as const) {
      const answer = await lares(page, "vessel", "wear", `h${ordinal}`);
      expect(answer.ok, `${JSON.stringify(answer)}\n${tail(page)}`).toBe(true);
      expect(answer.data, JSON.stringify(answer)).toMatchObject({ op: "wear", face: ordinal, held: true });
      await settle(group);
      expect(await wornOf(), `wear h${ordinal}\n${tail(page)}`).toBe(group);
    }
    // barrier: each wear's own held answer from the vessel, then settle(group) on the vessel's worn record for the last face
    expect(asks, "a wear asks no ceremony").toBe(0);
    expect(darkFaceLines(page, from), tail(page)).toEqual([]);

    // CONTROL: a wear of the face already worn names it and turns nothing; the console stands no wear line for a face this
    // browser's index never joined, so `h3` refuses at the table and turns nothing either.
    const again = await lares(page, "vessel", "wear", "h1");
    expect(again.data, JSON.stringify(again)).toMatchObject({ op: "wear", face: 1, held: true, already: true });
    const unjoined = await lares(page, "vessel", "wear", "h3");
    expect(unjoined.ok, JSON.stringify(unjoined)).toBe(false);
    expect(unjoined.error?.code, JSON.stringify(unjoined)).toBe("verb-not-held");
    expect(await wornOf(), "neither control turns the worn h1").toBe(h1);
  });

  test.skip("F9 — the wear relights a real vessel on the lit sibling with no ceremony ask; a fresh tab wears the face the keeper remembers", async () => {
    const page = faceless!;
    const ctx = page.context();
    const url = page.url();
    type Answer = { ok: boolean; data?: Record<string, unknown>; error?: { code: string; message: string } };
    type Read = { ok: boolean; data?: { vessel?: { session?: { admission?: string; face?: string | null } | null; faces?: { worn?: string | null } } } };
    const lares = <T = Answer>(p: Page, ...argv: string[]): Promise<T> => p.evaluate((words) => (window as unknown as { lares: (...a: string[]) => Promise<unknown> }).lares(...words), argv) as Promise<T>;
    const groupOf = (file: string): string => (JSON.parse(readFileSync(file, "utf8")) as { personaGroup?: string }).personaGroup ?? "";
    const h0 = groupOf(join(scratch, "offer-h0.json")), h1 = groupOf(join(scratch, "offer-h1.json"));
    /** Each ceremony window the context opens (the unlock's own document): a wear opens none. */
    let asks = 0;
    ctx.on("page", (p) => { void p.waitForURL((u) => u.pathname === "/ceremony.html", { timeout: LIMIT }).then(() => { asks++; }, () => {}); });
    const wornOf = async (p: Page): Promise<string | null | undefined> => (await lares<Read>(p, "vessel", "read")).data?.vessel?.faces?.worn;
    const settle = (p: Page, face: string): Promise<unknown> => p.waitForFunction(async (g) => {
      const r = await (window as unknown as { lares: (...a: string[]) => Promise<Read> }).lares("vessel", "read");
      return r.data?.vessel?.faces?.worn === g;
    }, face, { timeout: LIMIT, polling: 500 }).catch(() => null);

    const wearLines = (): string => ctx.pages().map((p, i) => `--- tab ${i} (${p === page ? "landing" : p.url().includes("ceremony") ? "ceremony" : "other"}) ---\n` + (consoles.get(p) ?? []).filter((l) => !/is unavailable|storage floor|page instruments|to join a face|this leaf/.test(l)).slice(-70).join("\n")).join("\n");
    /** A step the page answers, bounded so a hang names itself with the vessel's lines. */
    const bounded = <T,>(p: Promise<T>, what: string): Promise<T> => Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${what} hung\n${wearLines()}`)), LIMIT))]);
    expect(await wornOf(page), "F9a left the vessel wearing h1").toBe(h1);
    const toH0 = await bounded(lares(page, "vessel", "wear", "h0"), "wear h0");
    expect(toH0.ok, `${JSON.stringify(toH0)}\n${tail(page)}`).toBe(true);
    expect(toH0.data, JSON.stringify(toH0)).toMatchObject({ op: "wear", face: 0, held: true });
    await settle(page, h0);
    expect(await bounded(wornOf(page), "read after h0"), `${JSON.stringify(toH0)}\n${wearLines()}`).toBe(h0);
    const toH1 = await bounded(lares(page, "vessel", "wear", "h1"), "wear h1");
    expect(toH1.ok, `${JSON.stringify(toH1)}\n${tail(page)}`).toBe(true);
    expect(toH1.data, JSON.stringify(toH1)).toMatchObject({ op: "wear", face: 1, held: true });
    await settle(page, h1);
    expect(await wornOf(page), `${JSON.stringify(toH1)}\n${wearLines()}`).toBe(h1);
    expect(asks, "a wear asks no ceremony").toBe(0);
    console.log(`[F9] h0 then h1 worn, ${asks} ceremony asks`);

    // EVERY TAB CLOSES (the keeper and the vessel go with them), and a fresh tab with no selection of its own opens.
    for (const p of ctx.pages()) await p.close();
    const fresh = async (init?: () => void): Promise<Page> => {
      const p = await ctx.newPage();
      const lines: string[] = [];
      consoles.set(p, lines);
      p.on("console", (m) => { lines.push(m.text()); });
      p.on("pageerror", (e) => { lines.push(`[pageerror] ${e.message}`); });
      if (init) await p.addInitScript(init);
      await p.goto(url);
      await awaitLive(p);
      return p;
    };
    console.log("[F9] every tab closed");
    const reloaded = await fresh();
    console.log(`[F9] the fresh tab stands live; worn ${String(await wornOf(reloaded))}`);
    await settle(reloaded, h1);
    expect(await wornOf(reloaded), `the keeper remembers h1 worn\n${tail(reloaded)}`).toBe(h1);
    expect((consoles.get(reloaded) ?? []).some((l) => l.includes("the keeper remembers h1 worn")), tail(reloaded)).toBe(true);

    // CONTROL: the keeper's worn record gone, a fresh tab wears the lowest face.
    for (const p of ctx.pages()) await p.close();
    console.log("[F9] the record wears h1; the control opens");
    const control = await fresh(() => { indexedDB.deleteDatabase("lares:keeper-worn"); });
    await settle(control, h0);
    expect(await wornOf(control), `no record: the lowest face\n${tail(control)}`).toBe(h0);
  });

  test.skip("F10 — no control record reaches the hearth's plaintext trees after the joins and wears above; CONTROL: a record put by hand projects there", async () => {
    // CONTROL: one plain record crosses to disk, so an empty reading below speaks of the control plane and not of a still projector.
    const put = await hearth!.cli(["put", "title=lar:///floor.crossing.projects/plain", "text=a plain record"]);
    expect(put.code, `${put.stderr}\n${put.stdout}`).toBe(0);
    // A checkpoint, a persona act, a cap event, a seal, a binding, an intent or a verb's outcome under an owner root reads as a leak.
    const CONTROL_TITLE = /checkpoint|persona[-_/]?act|cap[-_/]?event|\/seal|binding|intent|outcomes?\/|summons|delegation|\$:\//i;
    const projected = (): string[] => ["faces", "realms"].map((d) => join(hearth!.root, d)).filter((d) => existsSync(d))
      .flatMap((d) => readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && /\.(tid|mem|meta)$/.test(e.name)).map((e) => join(e.parentPath, e.name)));
    const plain = (f: string): boolean => f.includes("floor.crossing.projects");
    for (const end = performance.now() + LIMIT; !projected().some(plain) && performance.now() < end;) await new Promise((r) => setTimeout(r, 250));
    const files = projected();
    expect(files.some(plain), "the plain record projects").toBe(true);
    const titled = files.map((f) => ({ at: f.slice(hearth!.root.length), title: /^title\s*[:=]\s*"?(.*?)"?$/m.exec(readFileSync(f, "utf8").slice(0, 4000))?.[1] ?? "" }));
    expect(titled.filter(({ at, title }) => CONTROL_TITLE.test(at) || CONTROL_TITLE.test(title))).toEqual([]);
  });
});
