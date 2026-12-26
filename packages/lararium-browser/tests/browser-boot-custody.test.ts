import { describe, expect, test } from "vitest";
import { BrowserCustodyRefused, lockBrowserCustody, readBrowserCustody, readKeystoreRecord, sealBrowserKeystore, writeKeystoreRecord } from "../src/browser-custody.js";
import { openBrowserVessel } from "../src/open-browser-vessel.js";
import { generateOrLoadBrowserVesselIdentity } from "../src/browser-vessel-identity.js";
import { holdVesselLock, type LockHost } from "../src/vessel-lock.js";
import { clearCustodyVerb, standBrowserCustody, standFounderFace } from "../src/browser-boot-custody.js";
import { CLEAR_CUSTODY_CLEARS, CLEAR_CUSTODY_QUESTION } from "../src/browser-custody.js";
import { VESSEL_LOCKED, vesselLockedRefusal } from "@lararium/mesh/answer-home";

let serial = 0;
const vessel = () => `lares:test-boot-custody:${Date.now()}:${serial++}`;
function lockHost(): { host: LockHost; held: Set<string> } {
  const held = new Set<string>();
  const host: LockHost = {
    request: async (name, _opts, callback) => {
      if (held.has(name)) return callback(null);
      held.add(name);
      try { return await callback({ name }); } finally { held.delete(name); }
    },
    query: async () => ({ held: [...held].map((name) => ({ name, clientId: "test", mode: "exclusive" })) }),
  };
  return { host, held };
}

async function snapshot(idbName: string): Promise<unknown[]> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(idbName);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    const tx = db.transaction("keystore", "readonly");
    const store = tx.objectStore("keystore");
    const [keys, values] = await Promise.all([
      new Promise<IDBValidKey[]>((resolve, reject) => { const q = store.getAllKeys(); q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error); }),
      new Promise<unknown[]>((resolve, reject) => { const q = store.getAll(); q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error); }),
    ]);
    return keys.map((key, i) => [key, values[i]]);
  } finally { db.close(); }
}

describe("browser boot custody asks before secret records rest", () => {
  test("RED: the clear verb asks the custody door nothing before the yes; the yes asks once and clears", async () => {
    const idbName = vessel();
    await generateOrLoadBrowserVesselIdentity(idbName);
    const route = { kind: "passphrase", passphrase: "right route" } as const;
    await sealBrowserKeystore(idbName, route);
    const asked: unknown[] = [];
    const askCustody = async (question: { readonly kind: "clear" }) => { asked.push(question); return route; };
    for (const confirmed of [undefined, "no", "true", true]) {
      expect(await clearCustodyVerb({ idbName, confirmed, clears: CLEAR_CUSTODY_CLEARS, askCustody }), String(confirmed)).toEqual({ reading: "asks", question: CLEAR_CUSTODY_QUESTION });
    }
    // A yes binds to the scope its question named: a yes over any other scope, or none, clears nothing and asks the true question.
    for (const clears of [undefined, "", "the records of another face"]) {
      expect(await clearCustodyVerb({ idbName, confirmed: "yes", clears, askCustody }), String(clears)).toEqual({ reading: "asks", question: CLEAR_CUSTODY_QUESTION });
    }
    expect(asked, "no route was asked before a yes over the scope this act clears").toEqual([]);
    expect((await readBrowserCustody(idbName)).reading).toBe("sealed");

    const declined = await clearCustodyVerb({ idbName, confirmed: "yes", clears: CLEAR_CUSTODY_CLEARS, askCustody: async () => null });
    expect(declined).toEqual({ reading: "declined" });
    expect((await readBrowserCustody(idbName)).reading, "a declined route clears nothing").toBe("sealed");

    const cleared = await clearCustodyVerb({ idbName, confirmed: "yes", clears: CLEAR_CUSTODY_CLEARS, askCustody });
    expect(cleared.reading).toBe("cleared");
    expect(asked).toEqual([{ kind: "clear" }]);
    expect((await readBrowserCustody(idbName)).reading).toBe("clear");
  });

  test("RED (browser parity): a boot over a locked seal refuses sealed-locked, named `vessel-locked` as node names it, and gives the store lock back; the stand then opens and the same page reads", async () => {
    const idbName = vessel();
    await generateOrLoadBrowserVesselIdentity(idbName);
    await sealBrowserKeystore(idbName, { kind: "passphrase", passphrase: "right route" });
    await writeKeystoreRecord(idbName, "secret-home", new Uint8Array(32).fill(1));
    lockBrowserCustody(idbName);
    const { host, held } = lockHost();
    const refused = await openBrowserVessel({ wikiId: "w", idbName, locks: host } as never).catch((e: unknown) => e);
    expect(refused, String(refused)).toBeInstanceOf(BrowserCustodyRefused);
    expect((refused as BrowserCustodyRefused).reading).toBe("sealed-locked");
    // BROWSER PARITY: the locked boot answers the one name a node vessel's control acts and the CLI's direct holder answer.
    expect((refused as BrowserCustodyRefused).refusal).toBe(VESSEL_LOCKED);
    expect((refused as BrowserCustodyRefused).refusal).toBe(vesselLockedRefusal().refusal);
    expect(held.size, "the refused boot gave the store lock back").toBe(0);
    const retry = await holdVesselLock(idbName, host);
    expect(retry.held).toBe(true);
    await retry.release();
    const verdict = await standBrowserCustody({ idbName, ask: async () => ({ kind: "passphrase", passphrase: "right route" }) });
    expect(verdict.reading).toBe("opens");
    expect(await readKeystoreRecord(idbName, "secret-home"), "the sealed record opens in this page").not.toBeUndefined();
  });

  test("RED: a locked seal refuses the custody read sealed-locked; the stand opens on the right route and the same page reads", async () => {
    const idbName = vessel();
    await generateOrLoadBrowserVesselIdentity(idbName);
    await sealBrowserKeystore(idbName, { kind: "passphrase", passphrase: "right route" });
    await writeKeystoreRecord(idbName, "secret-home", new Uint8Array(32).fill(1));
    lockBrowserCustody(idbName);
    await expect(readKeystoreRecord(idbName, "secret-home")).rejects.toMatchObject({ reading: "sealed-locked" });
    const verdict = await standBrowserCustody({ idbName, ask: async () => ({ kind: "passphrase", passphrase: "right route" }) });
    expect(verdict.reading).toBe("opens");
    expect(await readKeystoreRecord(idbName, "secret-home")).not.toBeUndefined();
  });

  test("CONTROL: wrong routes make three asks and preserve every keystore record", async () => {
    const idbName = vessel();
    await generateOrLoadBrowserVesselIdentity(idbName);
    await sealBrowserKeystore(idbName, { kind: "passphrase", passphrase: "right route" });
    lockBrowserCustody(idbName);
    const before = await snapshot(idbName);
    const asks: unknown[] = [];
    const verdict = await standBrowserCustody({ idbName, attempts: 3, ask: async (q) => { asks.push(q); return { kind: "passphrase", passphrase: "wrong route" }; } });
    expect(verdict).toMatchObject({ reading: "no-slot-opens", attempts: 3 });
    expect(asks).toHaveLength(3);
    expect(asks.map((q) => (q as { attempt: number }).attempt)).toEqual([1, 2, 3]);
    expect(asks.map((q) => (q as { notes: readonly string[] }).notes)).toEqual([[], [], []]);
    expect(await snapshot(idbName)).toEqual(before);
  });

  test("RED: the default stand asks five times, never four, and its words climb from the third miss; the verdict carries no tries left", async () => {
    const idbName = vessel();
    await generateOrLoadBrowserVesselIdentity(idbName);
    await sealBrowserKeystore(idbName, { kind: "passphrase", passphrase: "right route" });
    lockBrowserCustody(idbName);
    const asks: Array<{ attempt: number; of: number; warning?: string }> = [];
    const verdict = await standBrowserCustody({ idbName, ask: async (q) => { asks.push(q as never); return { kind: "passphrase", passphrase: "wrong route" }; } });
    expect(asks.map((q) => q.attempt)).toEqual([1, 2, 3, 4, 5]);
    expect(asks.every((q) => q.of === 5)).toBe(true);
    expect(asks[0]!.warning).toBeUndefined();
    expect(asks[1]!.warning).toContain("4 of 5 tries remain");
    expect(asks[2]!.warning).not.toMatch(/CAREFUL|LAST TRY/);
    expect(asks[3]!.warning).toMatch(/^CAREFUL/);
    expect(asks[4]!.warning).toMatch(/^LAST TRY/);
    expect(verdict).toMatchObject({ reading: "no-slot-opens", attempts: 5, attemptsLeft: 0 });
    expect((verdict as { warning?: string }).warning).toMatch(/^SPENT/);
  });

  test("CONTROL: the right route on the fifth ask still opens", async () => {
    const idbName = vessel();
    await generateOrLoadBrowserVesselIdentity(idbName);
    await sealBrowserKeystore(idbName, { kind: "passphrase", passphrase: "right route" });
    lockBrowserCustody(idbName);
    let n = 0;
    const verdict = await standBrowserCustody({ idbName, ask: async () => ({ kind: "passphrase", passphrase: ++n === 5 ? "right route" : "wrong route" }) });
    expect(verdict.reading).toBe("opens");
  });

  test("declining unlock or first bind writes nothing; clear and held states ask only when required", async () => {
    const locked = vessel();
    await generateOrLoadBrowserVesselIdentity(locked);
    await sealBrowserKeystore(locked, { kind: "passphrase", passphrase: "x" });
    lockBrowserCustody(locked);
    const before = await snapshot(locked);
    expect((await standBrowserCustody({ idbName: locked, ask: async () => null })).reading).toBe("declined");
    expect(await snapshot(locked)).toEqual(before);
    const clear = vessel();
    await generateOrLoadBrowserVesselIdentity(clear);
    let calls = 0;
    expect((await standBrowserCustody({ idbName: clear, ask: async () => { calls++; return null; } })).reading).toBe("clear");
    expect(calls).toBe(0);
    expect((await standBrowserCustody({ idbName: clear, secretMintDue: true, ask: async (q) => { calls++; expect(q.kind).toBe("bind-first"); return null; } })).reading).toBe("declined");
    expect(calls).toBe(1);
    expect((await readBrowserCustody(clear)).reading).toBe("clear");
    await sealBrowserKeystore(clear, { kind: "passphrase", passphrase: "x" });
    calls = 0;
    expect((await standBrowserCustody({ idbName: clear, ask: async () => { calls++; return null; } })).reading).toBe("held");
    expect(calls).toBe(0);
    await expect(standBrowserCustody({ idbName: clear, attempts: 0, ask: async () => { calls++; return null; } })).rejects.toThrow(RangeError);
    await expect(standBrowserCustody({ idbName: clear, attempts: 1.5, ask: async () => { calls++; return null; } })).rejects.toThrow(RangeError);
    expect(calls).toBe(0);
  });

  test("RED: a clear keystore binds its first slot before a walk record rests, and the write that refused lands after", async () => {
    const idbName = vessel();
    const ROSTER = { roots: [{ tree: "f".repeat(32), verifyingKey: "a".repeat(64) }] };
    await generateOrLoadBrowserVesselIdentity(idbName);
    await expect(writeKeystoreRecord(idbName, "persona-root-roster", ROSTER)).rejects.toMatchObject({ reading: "no-custody-slot" });
    const walk = { nexusAid: "nexus-a" };
    await expect(writeKeystoreRecord(idbName, "walk/ab", walk)).rejects.toMatchObject({ reading: "no-custody-slot" });
    const verdict = await standBrowserCustody({ idbName, secretMintDue: true, ask: async () => ({ kind: "passphrase", passphrase: "first route" }) });
    expect(verdict.reading).toBe("bound");
    await writeKeystoreRecord(idbName, "persona-root-roster", ROSTER);
    expect(await readKeystoreRecord(idbName, "persona-root-roster")).toEqual(ROSTER);
    await writeKeystoreRecord(idbName, "walk/ab", walk);
    expect(await readKeystoreRecord(idbName, "walk/ab")).toEqual(walk);
  });

  test("RED: the founder face's tree stands before its first record on the first bind's one route; a declined bind or no door refuses no-custody-slot", async () => {
    const idbName = vessel();
    await generateOrLoadBrowserVesselIdentity(idbName);
    await expect(standFounderFace({ idbName })).rejects.toMatchObject({ reading: "no-custody-slot" });
    await expect(standFounderFace({ idbName, ask: async () => null })).rejects.toMatchObject({ reading: "no-custody-slot" });
    expect((await readBrowserCustody(idbName)).reading, "a declined bind binds nothing").toBe("clear");
    const asked: string[] = [];
    const face = await standFounderFace({ idbName, ask: async (q) => { asked.push(q.kind); return { kind: "passphrase", passphrase: "first route" }; } });
    expect(asked).toEqual(["bind-first"]);
    expect(face).toMatch(/^unnamed:[0-9a-f]{32}$/);
    expect((await readBrowserCustody(idbName)).reading, "the same route bound the place tree").toBe("sealed");
    expect(await standFounderFace({ idbName, ask: async () => { throw new Error("asked twice"); } }), "the held unnamed face answers without an ask").toBe(face);
  });
});
