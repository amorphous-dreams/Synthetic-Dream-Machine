/**
 * test-hand — a harness lends a hand to the house it staged and to no other.
 *
 *   · a staged house its route opens reads an unread peer as a hand;
 *   · RED: a marked root holding another passphrase still reads `unknown`, as does a marked root with no keys;
 *   · RED: a house whose passphrase changed under a standing vessel stops reading a hand at the next ask;
 *   · RED: a peer that reads `ai` stays `ai`; an unmarked root and an unseated process get no reader at all;
 *   · no package's `src/` seats a route.
 */
import { afterEach, describe, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import type { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { foundCustody } from "../src/custody-session.js";
import { FsCustodyIo } from "../src/custody-io.js";
import { seatTestHand, testHandReader } from "../src/test-hand.js";
import type { PeerKind } from "../src/uds-peer.js";
import { TEST_PASSPHRASE } from "./found-route.js";

const SOCK = {} as Socket;
const ROUTE = [{ kind: "passphrase" as const, passphrase: TEST_PASSPHRASE }];
const unread = async (): Promise<PeerKind> => "unknown";
const roots: string[] = [];
afterEach(() => { seatTestHand(null); for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

async function house(passphrase: string | null, marked = true) {
  const rootDir = mkdtempSync(join(tmpdir(), "test-hand-")); roots.push(rootDir);
  const homes = { identity: join(rootDir, "identity"), storage: join(rootDir, "storage"), seal: join(rootDir, "seal") };
  for (const dir of Object.values(homes)) mkdirSync(dir, { recursive: true });
  const io = new FsCustodyIo(homes);
  if (marked) writeFileSync(join(rootDir, ".lar-test-scratch"), "");
  const found = (word: string) => foundCustody({ io, homes, slots: [{ t: 1, pins: [{ kind: "passphrase", passphrase: word }] }] });
  if (passphrase !== null) await found(passphrase);
  return { rootDir, io, homes, found };
}

describe("a lent hand stays inside the house its harness staged", () => {
  test("a staged house the route opens reads an unread peer as a hand", async () => {
    seatTestHand(ROUTE);
    const reads = testHandReader(await house(TEST_PASSPHRASE), unread)!;
    expect([await reads(SOCK), await reads(SOCK)]).toEqual(["hand", "hand"]);
  });

  test("RED: a marked root holding another passphrase, or no keys, still reads unknown", async () => {
    seatTestHand(ROUTE);
    expect(await testHandReader(await house("a passphrase somebody lives by"), unread)!(SOCK)).toBe("unknown");
    expect(await testHandReader(await house(null), unread)!(SOCK)).toBe("unknown");
  });

  test("RED: new keys under a standing vessel prove themselves again", async () => {
    seatTestHand(ROUTE);
    const at = await house(TEST_PASSPHRASE), other = await house("a passphrase somebody lives by");
    const reads = testHandReader(at, unread)!;
    expect(await reads(SOCK)).toBe("hand");
    for (const name of readdirSync(at.homes.identity)) unlinkSync(join(at.homes.identity, name));
    for (const name of readdirSync(other.homes.identity)) writeFileSync(join(at.homes.identity, name), readFileSync(join(other.homes.identity, name)));
    expect(await reads(SOCK)).toBe("unknown");
  });

  test("RED: a marker taken away ends the loan at the next ask", async () => {
    seatTestHand(ROUTE);
    const at = await house(TEST_PASSPHRASE), reads = testHandReader(at, unread)!;
    expect(await reads(SOCK)).toBe("hand");
    unlinkSync(join(at.rootDir, ".lar-test-scratch"));
    expect(await reads(SOCK)).toBe("unknown");
  });

  test("RED: an AI peer stays an AI peer in a staged house", async () => {
    seatTestHand(ROUTE);
    expect(await testHandReader(await house(TEST_PASSPHRASE), async () => "ai")!(SOCK)).toBe("ai");
  });

  test("an unmarked root and an unseated process get no reader", async () => {
    const at = await house(TEST_PASSPHRASE);
    expect(testHandReader(at, unread)).toBeNull();
    seatTestHand(ROUTE);
    expect(testHandReader(await house(TEST_PASSPHRASE, false), unread)).toBeNull();
  });

  test("RED: no package's src seats a route; the harness file alone does", () => {
    const packages = join(import.meta.dirname, "..", "..");
    const sources = readdirSync(packages).flatMap((name) => {
      try { return readdirSync(join(packages, name, "src"), { recursive: true, encoding: "utf8" }).filter((f) => /\.(?:ts|mjs|js)$/.test(f)).map((f) => join(packages, name, "src", f)); }
      catch { return []; }
    });
    expect(sources.length).toBeGreaterThan(100);
    expect(sources.filter((f) => !f.endsWith("test-hand.ts") && /\bseatTestHand\s*\(/.test(readFileSync(f, "utf8")))).toEqual([]);
    expect(readFileSync(join(packages, "..", "tools", "test-ward-route.mjs"), "utf8")).toMatch(/\bseatTestHand\s*\(/);
  });
});
