/**
 * custody-holder-attempts.test — each distinct passphrase offered counts as one attempt against the boot's limit.
 *
 * One unlock may carry many credentials. Charged once per call, the bound's attempts carried any number of guesses. Now
 * every distinct passphrase (NFKC-equal spellings count once) spends one attempt, and the sheets of a paper route,
 * which make up ONE route, spend one together. Passphrases past the attempts left never reach a derivation: the
 * call reads `attempts-spent`. A route that opens spends nothing, as before.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { draftPaperPin, confirmPaperPin, type Credential, type SlotSpec } from "@lararium/mesh/keyslot-door";
import { FsCustodyIo } from "../src/custody-io.js";
import { foundCustody } from "../src/custody-session.js";
import { makeCustodyHolder, seatFaceAutoFounder, UNLOCK_ATTEMPTS_PER_BOOT as BOUND } from "../src/custody-holder.js";
import type { CustodyHomes } from "../src/vault-carriers.js";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";

vi.setConfig({ testTimeout: 180_000 });

const pass = (passphrase: string): Credential => ({ kind: "passphrase", passphrase });
const RIGHT = "attempts-test-passphrase";
const roots: string[] = [];

function stage(): { homes: CustodyHomes; io: FsCustodyIo } {
  const dir = mkdtempSync(join(tmpdir(), "lar-attempts-"));
  roots.push(dir);
  const homes = { identity: join(dir, "identity"), storage: join(dir, "vessel"), seal: join(dir, "nexus") };
  mkdirSync(homes.identity, { recursive: true });
  return { homes, io: new FsCustodyIo(homes) };
}
async function found(slots: readonly SlotSpec[]) {
  const target = stage();
  await foundCustody({ ...target, slots });
  return makeCustodyHolder(target);
}
beforeEach(() => seatFaceAutoFounder(() => [{ t: 1, pins: [pass(RIGHT)] }]));
let seat: SeatedScratchCustody | null = null;
afterEach(async () => {
  await seat?.drop(); seat = null;
  seatFaceAutoFounder(null);
  for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true });
});

describe("one attempt per distinct passphrase", () => {
  test("an unlock offering two wrong passphrases spends two attempts", async () => {
    const h = await found([{ t: 1, pins: [pass(RIGHT)] }]);
    expect(await h.unlock([pass("wrong-1"), pass("wrong-2")])).toEqual({ reading: "no-slot-opens", attemptsLeft: BOUND - 2 });
  });

  test("an unlock offering one passphrase past the bound spends every attempt left, and the last refuses unread", async () => {
    const h = await found([{ t: 1, pins: [pass(RIGHT)] }]);
    const wrongs = Array.from({ length: BOUND }, (_, i) => pass(`wrong-${i + 1}`));
    expect(await h.unlock([...wrongs, pass(RIGHT)])).toEqual({ reading: "attempts-spent" });
    expect(h.isUnlocked()).toBe(false);
    expect(h.attemptsLeft()).toBe(0);
    expect(await h.unlock([pass(RIGHT)])).toEqual({ reading: "attempts-spent" });
  });

  test("a proof offering two wrong passphrases spends two attempts", async () => {
    const h = await found([{ t: 1, pins: [pass(RIGHT)] }]);
    expect((await h.unlock([pass(RIGHT)])).reading).toBe("opens");
    expect(await h.proves([pass("wrong-1"), pass("wrong-2")])).toEqual({ reading: "no-slot-opens", attemptsLeft: BOUND - 2 });
  });

  test("CONTROL: one wrong passphrase spends one attempt; NFKC-equal spellings count once", async () => {
    const h = await found([{ t: 1, pins: [pass(RIGHT)] }]);
    expect(await h.unlock([pass("wrong-1")])).toEqual({ reading: "no-slot-opens", attemptsLeft: BOUND - 1 });
    expect(await h.unlock([pass("ﬁne"), pass("fine")])).toEqual({ reading: "no-slot-opens", attemptsLeft: BOUND - 2 });
  });

  test("CONTROL: a right route beside a wrong one opens and spends nothing", async () => {
    const h = await found([{ t: 1, pins: [pass(RIGHT)] }]);
    expect((await h.unlock([pass("wrong-1"), pass(RIGHT)])).reading).toBe("opens");
    expect(h.attemptsLeft()).toBe(BOUND);
  });

  test("CONTROL: a paper 2-of-3 offering that misses spends one attempt", async () => {
    const held = draftPaperPin({ threshold: 2, count: 3 });
    const other = draftPaperPin({ threshold: 2, count: 3 });
    const h = await found([{ t: 1, pins: [{ kind: "paper", confirmed: confirmPaperPin(held, held.sheets) }] }]);
    expect(await h.unlock([{ kind: "paper", sheets: other.sheets.slice(0, 2) }])).toEqual({ reading: "no-slot-opens", attemptsLeft: BOUND - 1 });
  });

  test("a face unlock offering one passphrase past the bound spends the face's attempts, and the last refuses unread", async () => {
    seat = await seatScratchCustody("attempts-face");
    const { holder } = seat;
    const a = await holder.foundFace({ group: personaGroupDigest("group-attempts-a"), slots: [{ t: 1, pins: [pass("route-a")] }] });
    await holder.lockFace(a.custodyId);
    const offered = [...Array.from({ length: BOUND }, (_, i) => pass(`wrong-${i + 1}`)), pass("route-a")];
    expect(await holder.unlockFace({ custodyId: a.custodyId }, offered)).toEqual({ reading: "attempts-spent", custodyId: a.custodyId, attemptsLeft: 0 });
    expect((await holder.unlockFace({ custodyId: a.custodyId }, [pass("route-a")])).reading).toBe("attempts-spent");
  });
});
