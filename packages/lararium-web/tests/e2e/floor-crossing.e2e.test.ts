/**
 * e2e/floor-crossing — a browser opens a house's own page, joins the house's face, and accepts the canon its cabal releases. A real
 * Chromium takes the page from a staged hearth's own origin, and every press goes through the page's own panes and notices.
 *
 *   F1  the banner hands a page URL with no gate key, no query string and no fragment; the floor card and the anchor ride lines of their own
 *   F2  a fresh browser stands with no face: it holds no session at the gate, names no Nexus and offers no release. A floor card and an
 *       anchor in the URL's fragment change nothing
 *   F2a a guest with no face hands in the card, then the key, through the Join pane's own field. The card alone names no Nexus. With both
 *       the page loads again, reads the house's board under that key, and joins nothing
 *   F3  the hearth's face joins through the Join pane, the page crosses the gate the answer pinned, and it reads its Nexus's board.
 *       CONTROL: before any release the board shows none and no notice stands
 *   F4  the cabal releases a floor. The page's next load raises one notice; the press asks for the password, the accept moves the pin
 *       along the release, and the notice says so
 *   F5  the page loads again: it wears the same face, stands on the accepted release, and raises no notice
 *   F6  no control record reaches the hearth's plaintext trees after the join and the accept. CONTROL: a record put by hand projects there
 *
 * Two faces lit together, a turn between them, a reload and a second tab walk in `two-faces`, `faced-walk`, `second-boot` and
 * `joined-face`, on the page alone.
 *
 * What each wait asks for ends it; no clock decides a step.
 */
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { foundStagedHearth, openStaged, stageDir, type CliResult, type LarInstance } from "../../../../tests/harness/instance.js";
import { mintStagedNexusKey } from "../../../../tests/harness/vessel-key.js";
// The published test route answers the custody form a fresh vessel raises (a harness door; never a person's passphrase).
import { armTestCustody } from "../../../lararium-node/dist/probes/browser-test-custody.js";
import { named } from "./page-rest.js";
import { LIMIT, reportsWaits } from "./walk-waits.js";

const REPO = resolve(import.meta.dirname, "../../../..");
const WEB_ROOT = join(REPO, "packages/lararium-web/dist");
const RECORD = join(REPO, ".pronaos-build/pronaos-artifact.json");
const RELEASE_NOTICE = "$:/temp/lares/alert/release-waiting/";

type Tw = { $tw: any; lares: any };
let hearth: LarInstance | null = null;
let browser: Browser | null = null;
let context: BrowserContext | null = null;
/** The page every reader below looks at: the person's own, and for one step the guest's. */
let page: Page;
let scratch = "";
let bannerUrl = "";
/** The place AID the banner prints on its own line, to hand across apart from the URL (the card never anchors itself). */
let bannerAnchor = "";
/** The floor card's carriage file, which the banner prints on a line of its own (`{"kind":"floor-card",…}`). */
let bannerCard = "";
let pinnedGate = "", nexus = "", accepted = "";
const lines: string[] = [];
const tail = (): string => lines.slice(-60).join("\n");
const said = (r: CliResult): string => `${r.stderr}\n${r.stdout}`.trim();
const act = async (...args: string[]): Promise<CliResult> => { const r = await hearth!.cli(args); expect(r.code, `${args.join(" ").slice(0, 120)}: ${said(r).slice(-900)}`).toBe(0); return r; };

/** The page stands: its river draws and its join pane's listener hears. */
const stood = async (): Promise<void> => {
  const read = (): Promise<string | false> => page.evaluate(() => {
    const house = (window as unknown as Tw).lares;
    if (document.querySelector(".tc-story-river") !== null && house?.page !== undefined && (window as unknown as Tw).$tw.wiki.tiddlerExists("$:/temp/lares/join/state")) return "stood";
    const line = document.querySelector("[data-lar-boot-line]")?.textContent ?? "";
    return /did not stand/.test(line) ? line : false;
  });
  expect(await until("the page stands", read, (at) => at !== false), tail()).toBe("stood");
};
/** Read until it settles. A page that loads again mid-read answers at the next look. */
const until = async <T,>(what: string, read: () => Promise<T>, settled: (at: T) => boolean): Promise<T> => {
  let at: T | undefined;
  const looks = async (): Promise<T> => {
    for (;;) {
      const got = await read().then((value) => ({ value }), (error: unknown) => { if (/context was destroyed|navigat/i.test(String(error))) return null; throw error; });
      if (got !== null) { at = got.value; if (settled(got.value)) return got.value; }
      await new Promise((done) => setTimeout(done, 500));
    }
  };
  return named(what, looks(), async () => ({ at, page: lines.slice(-5) }));
};
interface FloorPinRead { readonly ok: boolean; readonly refusal?: string; readonly nexus?: string; readonly board?: string; readonly newest?: string | null; readonly fastForward?: boolean; readonly pinned?: { readonly release: string | null } }
interface VesselRead { readonly floorPin: FloorPinRead; readonly faces: { readonly worn?: string | null } }
const vesselRead = (): Promise<VesselRead> => page.evaluate(() => (window as unknown as Tw).lares.boot.state().stood.vessel.verb(["vessel", "read"], location.origin));
const gate = (): Promise<{ status: string; peer?: { gatePubKey: string } }> => page.evaluate(() => (window as unknown as Tw).lares.boot.state().stood.vessel.connectionState.getSnapshot());
const text = (title: string): Promise<string | null> => page.evaluate((t) => { const { $tw } = window as unknown as Tw; return $tw.wiki.tiddlerExists(t) ? $tw.wiki.getTiddlerText(t) : null; }, title);
const notices = (): Promise<string[]> => page.evaluate((prefix) => (window as unknown as Tw).$tw.wiki.filterTiddlers(`[prefix[${prefix}]]`), RELEASE_NOTICE);
const standing = (): Promise<{ release?: string; "release-stop"?: string }> => page.evaluate(() => { const f = (window as unknown as Tw).$tw.wiki.getTiddler("$:/temp/lares/canon/standing")?.fields ?? {}; return { release: f.release, "release-stop": f["release-stop"] }; });

/** Control Panel, Info, Join. */
const joinPane = async () => {
  await page.evaluate(() => { const { $tw } = window as unknown as Tw; $tw.wiki.addTiddler(new $tw.Tiddler({ title: "$:/StoryList", text: "", list: ["$:/ControlPanel"] })); });
  const at = page.locator('.tc-tiddler-frame[data-tiddler-title="$:/ControlPanel"]');
  await at.locator(".tc-tab-buttons button", { hasText: /^Info$/ }).first().click();
  await at.locator(".tc-tab-buttons button", { hasText: /^Join$/ }).first().click();
  return at;
};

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

beforeAll(async () => {
  scratch = mkdtempSync(join(stageDir(), "floor-crossing-"));
  hearth = await openStaged({
    tag: "floor-crossing",
    // The face stands at its own hearth's Nexus, so a fleet join certifies the device's face-scoped key there.
    found: async (cli, root) => { await foundStagedHearth(cli, root, "hearth"); await mintStagedNexusKey(root); },
    daemonEnv: { LAR_PRONAOS_WEB_ROOT: WEB_ROOT, LAR_PRONAOS_ARTIFACT_RECORD: RECORD },
  });
  // The seat signs once the vessel stands unlocked: its key session owns the sealed seat lines, and no host process opens them.
  await approveGenesisFloor(hearth.cli);
  // The banner's crossing line names the URL a device opens: `[lararium]   <url>   (<face kind>)`.
  await until("the hearth prints its banner", async () => {
    bannerUrl = /^\[lararium\] {3}(https?:\/\/\S+) {3}\(/m.exec(hearth!.bootLog())?.[1] ?? "";
    bannerAnchor = /^\[lararium\] floor anchor: ([0-9a-f]{64}) /m.exec(hearth!.bootLog())?.[1] ?? "";
    bannerCard = /^\[lararium\] {3}(\{"kind":"floor-card".*\})$/m.exec(hearth!.bootLog())?.[1] ?? "";
    return bannerUrl !== "" && bannerAnchor !== "" && bannerCard !== "";
  }, (whole) => whole);
  browser = await chromium.launch({ headless: true, ...(process.env["LAR_CHROMIUM"] ? { executablePath: process.env["LAR_CHROMIUM"] } : {}) });
  context = reportsWaits(await browser.newContext({ viewport: { width: 1300, height: 900 } }));
  await armTestCustody(context, "floor-crossing");
  page = await context.newPage();
  page.setDefaultTimeout(LIMIT);
  page.on("console", (m) => { lines.push(m.text().slice(0, 500)); });
  page.on("pageerror", (e) => { lines.push(`[pageerror] ${e.message}`); });
});

afterAll(async () => {
  // What each side said, kept beside the run's scratch for a reader of a red.
  if (scratch) { writeFileSync(join(scratch, "hearth.log"), hearth?.bootLog() ?? ""); writeFileSync(join(scratch, "page.log"), lines.join("\n")); }
  if (process.env["LAR_WALK_LOG"]) writeFileSync(process.env["LAR_WALK_LOG"], `${lines.join("\n")}\n=== hearth\n${hearth?.bootLog() ?? ""}`);
  await browser?.close();
  await hearth?.stop();
});

describe("a browser on a house's own page joins its face and accepts the canon its cabal releases", () => {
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

  test("F2 — a fresh browser stands with no face: no session at the gate, no Nexus, no release offered, whatever the fragment carries", async () => {
    await page.goto(`${bannerUrl}#floor=${(JSON.parse(bannerCard) as { card: string }).card}&anchor=${bannerAnchor}`);
    await stood();
    // barrier: the page drew itself, and its vessel answered with the reading a notice would come from
    const read = await vesselRead();
    expect(read.faces.worn ?? null, tail()).toBeNull();
    expect(read.floorPin, tail()).toMatchObject({ ok: false, refusal: "floor-no-nexus" });
    expect((await gate()).status, tail()).toBe("floor");
    expect(await notices()).toEqual([]);
  });

  test("F2a — a guest checks the house before joining: the card alone names no Nexus, the card and the key together read its board, and no face joins", async () => {
    const mine = page;
    const apart = reportsWaits(await browser!.newContext({ viewport: { width: 1300, height: 900 } }));
    await armTestCustody(apart, "floor-crossing-guest");
    page = await apart.newPage();
    try {
      page.setDefaultTimeout(LIMIT);
      page.on("console", (m) => { lines.push(`[guest] ${m.text().slice(0, 500)}`); });
      await page.goto(bannerUrl); await stood();
      const hands = async (carried: string): Promise<void> => {
        const pane = await joinPane();
        await pane.locator('textarea[placeholder^="the card, the key"]').fill(carried);
        await pane.locator("button", { hasText: "Keep these" }).click();
      };
      await hands(bannerCard);
      expect(await until("the pane answers the card", () => text("$:/temp/lares/join/said"), (now) => now !== null), tail()).toContain("by another road");
      await page.reload(); await stood();
      expect((await vesselRead()).floorPin, `the card alone\n${tail()}`).toMatchObject({ ok: false, refusal: "floor-no-nexus" });
      const loads = page.waitForEvent("load");
      await hands(bannerAnchor); await loads; await stood();
      const read = await until("the guest reads the house's board", vesselRead, (now) => now.floorPin.ok || now.floorPin.refusal !== "floor-vessel-unlit");
      expect(read.floorPin, `${JSON.stringify(read.floorPin)}\n${tail()}`).toMatchObject({ ok: true, newest: null, fastForward: false });
      expect(read.faces.worn ?? null, "no face joined").toBeNull();
      nexus = read.floorPin.nexus!;
    } finally { page = mine; await apart.close(); }
  });

  test("F3 — the hearth's face joins through the Join pane, the page crosses the pinned gate, and its Nexus's board shows no release yet", async () => {
    const file = (name: string): string => join(scratch, `${name}.json`);
    await act("fleet", "join", "offer", `out=${file("offer")}`);
    const pane = await joinPane();
    await pane.locator('textarea[placeholder="the invitation"]').fill(readFileSync(file("offer"), "utf8"));
    await pane.locator('input[placeholder="a pet name"]').fill("hearth");
    await pane.locator("button", { hasText: "Take this invitation" }).click();
    const reply = await until("the pane shows the reply", async () => await text("$:/temp/lares/join/request") ?? await text("$:/temp/lares/join/said"), (at) => at !== null);
    expect(reply, tail()).toMatch(/^\s*\{/);
    writeFileSync(file("request"), reply!);
    const url = new URL(bannerUrl);
    await act("fleet", "join", "answer", file("request"), `sync-url=ws://${url.host}/ws`, `out=${file("answer")}`);
    pinnedGate = (JSON.parse(readFileSync(file("answer"), "utf8")) as { carriage: { gatePin: { signingKey: string } } }).carriage.gatePin.signingKey;
    await pane.locator('textarea[placeholder="the welcome"]').fill(readFileSync(file("answer"), "utf8"));
    await Promise.all([page.waitForEvent("load"), pane.locator("button", { hasText: "Come in" }).click()]);
    await stood();
    const at = await until("the page crosses the hearth's gate", gate, (now) => now.status === "connected" || now.status === "refused");
    expect(at, tail()).toMatchObject({ status: "connected", peer: { gatePubKey: pinnedGate } });
    const read = await until("the page reads its Nexus's board", vesselRead, (now) => now.floorPin.ok);
    expect(read.faces.worn ?? null).not.toBeNull();
    expect(read.floorPin, JSON.stringify(read.floorPin)).toMatchObject({ newest: null, fastForward: false, pinned: { release: null } });
    expect(read.floorPin.nexus, "the joined face follows the Nexus the guest checked").toBe(nexus);
    expect(await notices(), "CONTROL: no release stands, so none gets offered").toEqual([]);
  });

  test("F4 — the cabal releases a floor: one notice stands at the next load, and its press accepts the release behind the password", async () => {
    await releaseGenesisFloor();
    await page.reload(); await stood();
    // barrier: the release's own notice drew on the page, so the reading that draws notices ran
    const [notice, ...others] = await until("the release notice stands", notices, (now) => now.length > 0);
    expect(others).toEqual([]);
    const board = (await vesselRead()).floorPin;
    accepted = board.newest!;
    expect(notice).toBe(`${RELEASE_NOTICE}${accepted}`);
    expect(board, "showing the notice accepts nothing").toMatchObject({ nexus, fastForward: true, pinned: { release: null } });
    expect(await standing()).toEqual({ release: accepted, "release-stop": "" });

    // The corner's mark opens the notices board, which holds the offer.
    await page.locator(".lar-notices-mark:visible").first().click();
    await page.locator("button", { hasText: "Accept this release" }).click();
    // barrier: the notice says how the vessel ended the accept
    const words = await until("the notice says how the accept ended", () => text(notice!), (now) => now !== null && !now.includes("Accept this release"));
    expect(words, tail()).toContain("Accepted.");
    expect((await vesselRead()).floorPin).toMatchObject({ newest: accepted, fastForward: false, pinned: { release: accepted } });
    expect((await standing()).release).toBe("");
  });

  test("F5 — the page loads again under the same face, stands on the accepted release, and raises no notice", async () => {
    const before = (await vesselRead()).faces.worn;
    await page.reload(); await stood();
    // barrier: the page read its release board again after the load
    const read = await until("the page reads its board again", vesselRead, (now) => now.floorPin.ok);
    expect(read.faces.worn).toBe(before);
    expect(read.floorPin).toMatchObject({ fastForward: false, pinned: { release: accepted } });
    await until("the canon standing names no release", standing, (now) => now.release !== undefined);
    expect(await notices()).toEqual([]);
    expect(await until("the page crosses the gate again", gate, (now) => now.status === "connected" || now.status === "refused"), tail()).toMatchObject({ status: "connected", peer: { gatePubKey: pinnedGate } });
  });

  test("F6 — no control record reaches the hearth's plaintext trees after the join and the accept above; CONTROL: a record put by hand projects there", async () => {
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
    // THE FACE'S OWN BOOK OF NAMES rests in its private layer, and that layer's folder holds it (`ingest-scan.ts`): things by
    // chance id, people by handle, and the ids the face itself signs by (`user-id.ts`). A name entry anywhere else reads as a leak.
    const ownBook = ({ at, title }: { at: string; title: string }): boolean => /^\$:\/lares\/names\/((id|handle)-[a-z0-9]+|[0-9a-f]{12})$/.test(title) && /^\/faces\/[^/]+\/daemon\/wikis\/daemon\/personal\/[^/]+$/.test(at);
    expect(titled.filter((file) => !ownBook(file) && (CONTROL_TITLE.test(file.at) || CONTROL_TITLE.test(file.title))).map(({ at, title }) => `${title} at ${at}`)).toEqual([]);
  });
});
