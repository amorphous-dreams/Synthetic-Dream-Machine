/**
 * e2e/hosted-walk — the hosted walk behind the sealed gate: THE WALKER ROUTE SHIPS SHUT BY NAME.
 *
 * The shut-routes house ruling (stable-founding-road #/rulings): walker arms, the sibling dial and the herm membership relay
 * ship SHUT by name, and a closed route grants no silent authority. It flips on a proven gate-native caller; while it stands
 * shut, this suite asserts the SHUT: it is never skipped to get green.
 *
 *   A   the hearth — a charter seated by its own quorum, PRIVATE; its daemon stands throughout.
 *   B   a node that takes A's invite as its worn face and stands.
 *   C   a node that takes an invite as the second walker (B's wallet is empty, so it takes A's second invite).
 *
 * Proven, in order:
 *   ① A's roll and invite still run INSIDE A's standing vessel (`via: daemon`) — the hearth's hosting is not the shut route;
 *   ② B stands, takes the invite through its standing vessel, and stands again: its boot says `walker-route-shut` by name, A counts NO redemption, and B's wallet stays
 *     empty — no walk arm reached the gate;
 *   ③ C does the same on a second invite: still shut by name, A still counts none.
 *
 * The walker's browser shape (the platform-blind walk client over the sealed adapter) is shut the same way: the adapter
 * carries no walk identity, so `walkOver` settles no invite (mesh walk-client, `walker-route-shut`).
 */

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { openStaged, freePort, stageDir, awaitRendezvous, foundStagedHearth, growStagedQuorum, STAGED_KAHU_FACES, type LarInstance } from "../harness/instance.js";
import { hostingDocUrl, decodeInvite } from "../../packages/lararium-mesh/src/index.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN   = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_MAIN = join(REPO_ROOT, "packages/lararium-node/dist/src/main.js");
const said = (r: { stdout: string; stderr: string }): string => `${r.stdout}\n${r.stderr}`;
const dataOf = (r: { json: Record<string, unknown> | null }): Record<string, unknown> => (r.json?.["data"] ?? {}) as Record<string, unknown>;
const RULING = "the shut-routes house ruling";

function missing(): string[] {
  const out: string[] = [];
  if (!existsSync(CLI_BIN))   out.push(`built CLI at ${CLI_BIN}`);
  if (!existsSync(NODE_MAIN)) out.push(`built node vessel at ${NODE_MAIN}`);
  if (process.env["LAR_TARGET"] === "live") out.push("a STAGED target — this witness founds three vessels");
  return out;
}
const gaps = missing();
if (gaps.length > 0) console.error(`hosted-walk: SKIPPED — missing ${gaps.join("; ")}`);

let A: LarInstance | null = null;
let B: LarInstance | null = null;
let C: LarInstance | null = null;
let relayA = "";
let gateA = "";
let nexusA = "";
let inviteB = "";

/** The count A keeps for its current epoch and the one before it. */
async function redeemedAtA(): Promise<number> {
  const st = await A!.cli(["host", "json=true"]);
  const entries = (dataOf(st)["nexuses"] ?? []) as Array<{ redeemed: number; redeemedPrevious: number }>;
  return entries.reduce((n, r) => n + r.redeemed + r.redeemedPrevious, 0);
}

/**
 * A shut route redeems nothing, and a count read the instant the boot lands proves only that no redemption has landed YET.
 * An open walk redeems within a few seconds of the take, so hold the count at zero across that whole window: every read
 * inside it reads none, and the last does too.
 */
async function noRedemptionWithin(windowMs: number): Promise<void> {
  const until = Date.now() + windowMs;
  do {
    expect(await redeemedAtA(), "a walker redeemed an invite at A though the route ships shut").toBe(0);
    if (Date.now() < until) await new Promise((r) => setTimeout(r, 1_000));
  } while (Date.now() < until);
}
const OPEN_WALK_WINDOW_MS = 10_000;

/**
 * A walker vessel: founds, stands, takes the invite through its standing vessel, and stands again over the same root. The
 * take rides the vessel's custody door (sealed-act-door: no command opens the vessel key in its own process, so a take
 * before the stand refuses `no vessel answers at this store's custody door`), and a vessel reads the walks it keeps at its
 * composition (`walkingAt`), so the boot after the take names the shut by name.
 */
async function standWalker(tag: string, name: string, invite: string): Promise<LarInstance> {
  const root = mkdtempSync(join(stageDir(), `lares-staged-${tag}-`));
  const first = await openStaged({ tag, root, found: async (cli, r) => { await foundStagedHearth(cli, r, name); } });
  // A walker walks as the face it names (the refusal for several faces open and none named is pinned in walk-doors).
  const take = await first.cli(["walk", "take", invite, "face=0", "json=true"]);
  if (take.code !== 0) { await first.stop(); throw new Error(`${tag}: walk take failed (${take.code})\n${said(take).slice(-800)}`); }
  await first.stopDaemonOnly();
  return openStaged({ tag: `${tag}-walking`, root, port: first.port, found: async () => {} });
}

describe.skipIf(gaps.length > 0)("★ the walker route ships SHUT by name beside a standing hearth ★", () => {
  beforeAll(async () => {
    const portA = await freePort();
    relayA = `ws://127.0.0.1:${portA}/ws`;
    A = await openStaged({ tag: "hostA", port: portA, found: async (cli, root) => {
      await foundStagedHearth(cli, root, "hearth-keeper", STAGED_KAHU_FACES);
    } });
    await growStagedQuorum(A.cli, A.root, ["Kahu Alpha", "Kahu Beta", "Kahu Gamma"]);
    if (!(await awaitRendezvous(A))) throw new Error(`A reached live but bound no rendezvous:\n${A.bootLog().slice(-800)}`);
  }, 400_000);

  afterAll(async () => {
    if (C) await C.stop();
    if (B) await B.stop();
    if (A) await A.stop();
  });

  test("① A's roll and invite still run inside A's standing vessel — hosting is not the shut route", async () => {
    const roll = await A!.cli(["host", "roll", "face=0", "json=true"]);
    expect(roll.code, said(roll)).toBe(0);
    expect(dataOf(roll)["via"]).toBe("daemon");
    nexusA = String(dataOf(roll)["nexusAid"]);
    const inv = await A!.cli(["host", "invite", `relay=${relayA}`, "json=true"]);
    expect(inv.code, said(inv)).toBe(0);
    expect(dataOf(inv)["via"]).toBe("daemon");
    gateA = decodeInvite(String(dataOf(inv)["invite"]))!.gatePubKey;
    expect(dataOf(roll)["docUrl"]).toBe(hostingDocUrl(nexusA, gateA));
    inviteB = String(dataOf(inv)["invite"]);
  }, 60_000);

  test(`② B takes the invite and stands: the boot names \`walker-route-shut\` (${RULING}), A counts no redemption, B's wallet stays empty`, async () => {
    B = await standWalker("walkB", "wayfarer", inviteB);
    // The shut is a line the boot wrote before it went live: no clock to wait on.
    expect(B.bootLog(), "B's boot never named the shut walker route").toMatch(/walker-route-shut/);
    // A closed route grants no silent authority: nothing redeemed across the window an open walk redeems in, nothing vested.
    await noRedemptionWithin(OPEN_WALK_WINDOW_MS);
    const walks = (dataOf(await B.cli(["walk", "json=true"]))["walks"] ?? []) as Array<{ wallet: number; grant: unknown }>;
    expect(walks[0]?.wallet).toBe(0);
    expect(walks[0]?.grant ?? null).toBeNull();
  }, 400_000);

  test("③ a second walker meets the same shut: named, and A still counts none", async () => {
    const inv = await A!.cli(["host", "invite", `relay=${relayA}`, "json=true"]);
    expect(inv.code, said(inv)).toBe(0);
    C = await standWalker("walkC", "second-wayfarer", String(dataOf(inv)["invite"]));
    expect(C.bootLog(), "C's boot never named the shut walker route").toMatch(/walker-route-shut/);
    await noRedemptionWithin(OPEN_WALK_WINDOW_MS);
  }, 400_000);
});
