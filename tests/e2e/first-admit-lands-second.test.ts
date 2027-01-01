/**
 * e2e/first-admit-lands-second — a faceless vessel holds two pending joins (h0 and h1, one per face of the hearth it joins), the
 * join for h1 lands FIRST, and the vessel opens every face it holds with `unlock --all`, naming none.
 *
 *   L1 RED  the unlock mounts the face that landed (h1), never the pending h0 whose anchors stand absent, and the vessel stands
 *           sovereign on it: no `anchor-missing`.
 *   L2 RED  `lock --face 1` never slides the mount onto the pending h0, and a second unnamed `unlock --all` wears h1 again and
 *           stands sovereign: a `held: true` answer means the vessel wears a face.
 *   L3 RED  h0's join lands second, and h0 lights beside the worn h1, though nobody ever wore it on B.
 *   L4 RED  h0's own home calls A from beside the seat, so what h0 did on A arrives here.
 *           Two calls stand, one for each face, and each face keeps an admit of its own.
 *   L5 RED  h0's log came over that call, so h0 stands whole here: a page of its wiki reads at `lar://alpha@notes/`, and a page left
 *           at `alpha:lar:///` lands. Nobody lit h0 again, and nobody carried its name by hand.
 *   L6 RED  a fresh unnamed `unlock --all` wears h0 (it holds anchors now) and the vessel stands on h0's
 *           own planes, never the planes the bootstrap pin a sibling's landing left names.
 *
 * Scratch roots alone (`openStagedJoinee`), the test custody route, A with two faces.
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { cliFor, openStaged, openStagedJoinee, awaitRendezvous, type CliResult, type LarInstance, type StagedJoinee } from "../harness/instance.js";

const DOOR = join(new URL("../..", import.meta.url).pathname, "tools/unlock-test-custody.mjs");
const ROUTE = join(new URL("../..", import.meta.url).pathname, "tools/test-custody-route.mjs");
const PAGE = "ha.ka.ba/probe/first-house";
let joinee: StagedJoinee;
let B: LarInstance | null = null;
let unlocked: Record<string, unknown> | null = null;
/** The answer for face 0's join, kept aside while face 1's lands first. */
let answer0 = "";
let send: (frame: unknown) => Promise<Record<string, unknown> | null>;
let route: { kind: "passphrase"; passphrase: string }[];

beforeAll(async () => {
  let cliA: ((args: readonly string[]) => Promise<CliResult>) | null = null;
  joinee = await openStagedJoinee({
    tag: "admit-second-first", dial: "pin", bootB: false,
    // A's second face, founded with the hearth and named through A's standing door, so B can ask to join both.
    facesA: ["second-face"],
    afterA: async (standingA) => {
      const cli = standingA.cli;
      cliA = cli;
      const second = await cli(["persona", "new", "1", "name=second-face", "json=true"]);
      if (second.code !== 0) throw new Error(`A: persona new 1 failed (${second.code})\n${second.stderr.slice(-800)}`);
      // h0 wears the pet name its hearth was founded with, and keeps a wiki of its own.
      for (const act of [["put", "title=notes:lar:///", "create=true"], ["put", `title=lar://notes/${PAGE}`, "text=written at the desk", "create=true"]]) {
        const done = await cli([...act, "json=true"]);
        if (done.code !== 0) throw new Error(`A: ${act.join(" ")} failed (${done.code})\n${done.stdout.slice(-800)}\n${done.stderr.slice(-800)}`);
      }
    },
    // B already asked to join face 0 (its h0 stands reserved and pending). It asks for face 1 too (h1), A answers that ask,
    // and the answer for face 1 stands where the harness lands: the join for h1 lands FIRST, and h0 stays pending.
    beforeLand: async (cliB, files) => {
      const dir = dirname(files.offer);
      const offer1 = join(dir, "fleet-offer-1.json"), request1 = join(dir, "fleet-request-1.json"), answer1 = join(dir, "fleet-answer-1.json");
      const syncUrl = /ws:\/\/127\.0\.0\.1:\d+\/ws/.exec(readFileSync(files.answer, "utf8"))?.[0];
      if (!syncUrl) throw new Error("the face 0 answer names no sync url to reuse");
      // The fleet join serves the face A wears: A wears h1 for its offer and answer, then wears h0 again.
      const wore1 = await cliA!(["wear", "1", "yes=true"]);
      if (wore1.code !== 0) throw new Error(`A: wear 1 failed (${wore1.code})\n${wore1.stderr.slice(-1500)}`);
      const offer = await cliA!(["fleet", "join", "offer", `out=${offer1}`]);
      if (offer.code !== 0) throw new Error(`A: offer for face 1 failed (${offer.code})\n${offer.stderr.slice(-1500)}`);
      const request = await cliB(["fleet", "join", "request", offer1, `out=${request1}`]);
      if (request.code !== 0) throw new Error(`B: request for face 1 failed (${request.code})\n${request.stderr.slice(-1500)}`);
      const answer = await cliA!(["fleet", "join", "answer", request1, `sync-url=${syncUrl}`, `out=${answer1}`]);
      if (answer.code !== 0) throw new Error(`A: answer for face 1 failed (${answer.code})\n${answer.stderr.slice(-1500)}`);
      const wore0 = await cliA!(["wear", "0", "yes=true"]);
      if (wore0.code !== 0) throw new Error(`A: wear 0 failed (${wore0.code})\n${wore0.stderr.slice(-1500)}`);
      answer0 = join(dir, "fleet-answer-0.json");
      writeFileSync(answer0, readFileSync(files.answer));
      writeFileSync(files.answer, readFileSync(answer1));
    },
  });
  if (joinee.admitted.code !== 0) throw new Error(`B: the land of face 1's answer failed (${joinee.admitted.code})\n${joinee.admitted.stderr.slice(-1500)}`);
  // B stands at its floor; the unlock below names no face and opens every face the route fits.
  B = await openStaged({ tag: "admit-second-first-B", root: joinee.rootB, port: joinee.portB, found: async () => {}, locked: true });
  const { sendCustodyFrame } = await import(DOOR) as { sendCustodyFrame: (root: string, frame: unknown) => Promise<Record<string, unknown> | null> };
  const { TEST_PASSPHRASE } = await import(ROUTE) as { TEST_PASSPHRASE: string };
  route = [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }];
  send = (frame) => sendCustodyFrame(joinee.rootB, frame);
  unlocked = await send({ op: "unlock", credentials: route, all: true });
});
afterAll(async () => { await B?.stopDaemonOnly(); await joinee?.stop(); });

describe("e2e/first-admit-lands-second", () => {
  test("L1 RED: unlock --all mounts the landed h1, never the pending h0, and the vessel stands sovereign on it", async () => {
    expect(unlocked, JSON.stringify(unlocked)).toMatchObject({ op: "unlock", held: true, wears: 1 });
    expect(unlocked?.["refused"], `the composition refused: ${B!.bootLog().slice(-2000)}`).toBeUndefined();
    expect(B!.bootLog()).not.toContain("anchor-missing");
    expect(await awaitRendezvous(B!)).toBe(true);
  });

  test("L2 RED: lock --face 1 never slides onto the pending h0, and a second unlock --all wears h1 again", async () => {
    // THE OPERATOR'S OWN LOCK, through the CLI: it composes the vessel again, down to the floor, and where its line closes with the
    // sovereign composition it leaves, it confirms by a fresh census and exits 0 (`lock-receipt`).
    const cliB = cliFor({ LAR_ROOT: joinee.rootB, LAR_PORT: String(joinee.portB) });
    const locked = await cliB(["vault", "lock", "face=1", "json=true"]);
    expect(locked.code, `${locked.stdout.slice(-800)}\n${locked.stderr.slice(-800)}`).toBe(0);
    expect(JSON.stringify(locked.json)).toContain('"locked":true');
    expect(B!.bootLog()).toContain("no open face holding anchors takes h1's mount; the vessel stands at the floor");
    // BETWEEN THE LOCK AND THE REOPEN: no composition stands for h1 (its key dropped), and no default mount stands on the pending h0;
    // the vessel reads the floor.
    let between: Record<string, unknown> | null = null;
    for (let look = 0; look < 120 && (between === null || between["standing"] === "recomposing"); look++) {
      between = await send({ op: "census" });
      if (between === null || between["standing"] === "recomposing") await new Promise((r) => setTimeout(r, 500));
    }
    expect(between, B!.bootLog().slice(-2000)).not.toBeNull();
    expect(between?.["worn"], `h1's composition outlived its key: ${JSON.stringify(between)}`).toBeUndefined();
    expect(between?.["facesLit"] ?? [], JSON.stringify(between)).not.toContain(1);
    expect(between?.["standing"], "the vessel composed again, off h1's sovereign standing").not.toBe(unlocked?.["standing"]);
    const again = await send({ op: "unlock", credentials: route, all: true });
    expect(again, JSON.stringify(again)).toMatchObject({ op: "unlock", held: true, wears: 1 });
    expect(again?.["refused"], `the composition refused: ${B!.bootLog().slice(-2000)}`).toBeUndefined();
    expect(B!.bootLog()).not.toContain("anchor-missing");
  });

  test("L3 RED: h0's join lands, and h0 lights beside the worn h1, though nobody ever wore h0 here", async () => {
    // h0's answer lands through B's standing door (no client process opens a vessel key, eb185f0db).
    const landed = await B!.cli(["fleet", "join", "land", answer0]);
    expect(landed.code, `${landed.stdout.slice(-800)}\n${landed.stderr.slice(-1500)}`).toBe(0);
    const beside = await send({ op: "unlock", credentials: route, all: true, face: 1 });
    expect(beside, JSON.stringify(beside)).toMatchObject({ op: "unlock", wears: 1, faceReadings: [{ face: 0, reading: "opened" }, { face: 1, reading: "opened" }] });
    expect(await awaitRendezvous(B!)).toBe(true);
    // Each face answers to its own fleet's board, whichever one sits. So h0 lights here, with no root of it on this device.
    expect((await B!.cli(["vessel", "roster", "skip-build=true", "json=false"])).stdout).toContain("wears second-face");
    await expect.poll(() => B!.bootLog(), { timeout: 60_000 }).toMatch(/\[daemon\] face [0-9a-f]+… lit/);
    expect(B!.bootLog()).not.toContain("SET ASIDE");
  });

  test("L4 RED: h0 hears its other device from beside the seat, and nobody wore it here", async () => {
    // The roster reads each lit face's own log, and the join handed over the acts that vouch for h0, so whatever A signed since came over h0's own call.
    const roster = async (): Promise<string> => (await B!.cli(["vessel", "roster", "skip-build=true", "json=false"])).stdout;
    const heard = async (): Promise<string> => /^.* (?:h0|alpha@daemon) +last heard at .*$/m.exec(await roster())?.[0] ?? "";
    await expect.poll(heard, { timeout: 120_000, message: B!.bootLog().slice(-3000) }).toContain("stands");
    expect(await roster(), "nobody moved the seat").toContain("wears second-face");
    // One link for each home, and one admit for each face: neither names the other.
    const calls = new Set([...B!.bootLog().matchAll(/crossing open → \S+ \(home (\S+)…\)/g)].map((m) => m[1]!));
    expect(calls.size).toBe(2);
    const kept = join(B!.root, "hearth"), admits = readdirSync(kept, { recursive: true, encoding: "utf8" }).filter((path) => /carriage-admit\/[^/]+\.json$/.test(path));
    const names = admits.map((path) => (JSON.parse(readFileSync(join(kept, path), "utf8")) as { admit: { nym: string } }).admit.nym);
    expect(new Set(names).size).toBe(2);
    for (const [i, path] of admits.entries()) expect(readFileSync(join(kept, path), "utf8")).not.toContain(names[1 - i]);
  });

  test("L5 RED: h0 stands whole here once its planes and its name come, and nobody lit it again", async () => {
    const said = async (args: readonly string[]): Promise<string> => { const out = await B!.cli([...args, "json=false"]); return `${out.stdout}\n${out.stderr}`; };
    await expect.poll(() => said(["get", `title=lar://alpha@notes/${PAGE}`]), { timeout: 180_000, interval: 3_000 }).toContain("written at the desk");
    const left = await B!.cli(["put", "title=alpha:lar:///ha.ka.ba/probe/left", "text=left for alpha", "create=true", "json=false"]);
    expect(left.code, `${left.stdout.slice(-1200)}\n${left.stderr.slice(-1200)}\n${B!.bootLog().slice(-3000)}`).toBe(0);
    await expect.poll(() => said(["get", "title=alpha:lar:///ha.ka.ba/probe/left"]), { timeout: 60_000, interval: 2_000 }).toContain("left for alpha");
    expect((await B!.cli(["vessel", "roster", "skip-build=true", "json=false"])).stdout, "nobody moved the seat").toContain("wears second-face");
  });

  test("L6 RED: a fresh unlock --all wears h0 and stands on h0's own planes", async () => {
    await B!.stopDaemonOnly();
    B = await openStaged({ tag: "admit-second-first-B2", root: joinee.rootB, port: joinee.portB, found: async () => {}, locked: true });
    const fresh = await send({ op: "unlock", credentials: route, all: true });
    expect(fresh, JSON.stringify(fresh)).toMatchObject({ op: "unlock", held: true, wears: 0 });
    expect(fresh?.["refused"], `the composition refused: ${B.bootLog().slice(-2000)}`).toBeUndefined();
    expect(B.bootLog()).not.toContain("anchor-missing");
    expect(await awaitRendezvous(B)).toBe(true);
  });
});
