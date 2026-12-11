/**
 * K15 Wave D, slice 2: the roster family and the recognition book rest one entry per face. A locked face lists by its public
 * index alone; a command names the face it acts as and no choice rests on disk; each face's handle-book sits in its own entry.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { HandleBook } from "@lararium/mesh/handle-book";
import { generateOrLoadPersonaGroupRoot, listPersonaRoots, makeNodePersonaPetnameStore } from "../src/node-vessel-identity.js";
import { FaceNotNamed, resolveFace } from "../src/face-selector.js";
import { loadNodeHandleBook, saveNodeHandleBook, handleBookFile } from "../src/node-circle-store.js";
import { listFaceOrdinals } from "../src/identity-anchors.js";
import { faceDir } from "../src/face-index.js";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";

let seat: SeatedScratchCustody | null = null;
afterEach(async () => { await seat?.drop(); seat = null; });

async function twoFaces() {
  seat = await seatScratchCustody("per-face");
  await generateOrLoadPersonaGroupRoot(0);
  await generateOrLoadPersonaGroupRoot(1);
  const petnames = await makeNodePersonaPetnameStore();
  await petnames.set(0, "first");
  await petnames.set(1, "second");
  const index = (await seat.holder.faceStanding({ ordinal: 1 }))!;
  return { seat, petnames, second: index.custodyId };
}

describe("the roster family rests one entry per face", () => {
  test("RED: a locked face lists by its public index alone, and its name stays shut; CONTROL: unlocked, both show", async () => {
    const { seat: s, petnames, second } = await twoFaces();
    expect(listFaceOrdinals()).toEqual([0, 1]);
    await s.holder.lockFace(second);
    expect(await listPersonaRoots()).toEqual([0]);
    expect(await petnames.entries()).toEqual([[0, "first"]]);
    await expect(petnames.get(1)).rejects.toThrow(/rests unopened/);
    expect(listFaceOrdinals()).toEqual([0, 1]);              // the public list still names both
    await s.holder.unlockFace({ custodyId: second }, [{ kind: "passphrase", passphrase: "fixture-custody-passphrase" }]);
    expect(await listPersonaRoots()).toEqual([0, 1]);
  });

  test("no shared roster, pet-name map or anchor roster stands at the identity home", async () => {
    const { seat: s } = await twoFaces();
    const flat = readdirSync(s.homes.identity);
    expect(flat.filter((n) => /persona-(roster|petnames|declarations|public-handles)|anchor-roster|active-persona|handle-book/.test(n))).toEqual([]);
    expect(existsSync(join(faceDir(s.homes.identity, (await s.holder.faceStanding({ ordinal: 0 }))!.custodyId), ".persona-roster-h0.json"))).toBe(true);
  });
});

describe("the acting face is named per command", () => {
  test("naming writes no file; with two faces open and none named the command refuses by name; one open face resolves", async () => {
    const { seat: s, second } = await twoFaces();
    await expect(resolveFace()).rejects.toThrow(FaceNotNamed);
    expect(await resolveFace(1)).toBe(1);
    expect(readdirSync(s.homes.identity).some((n) => n.startsWith(".active-persona"))).toBe(false);
    await s.holder.lockFace(second);
    expect(await resolveFace()).toBe(0);                      // exactly one face stands open
  });
});

describe("each face keeps its own recognition book", () => {
  test("a book saved for face 0 reads in face 0 and is absent in face 1; its entry rests in face 0's directory", async () => {
    const { seat: s } = await twoFaces();
    const book = new HandleBook();
    await saveNodeHandleBook(0, book);
    expect(existsSync(join(faceDir(s.homes.identity, (await s.holder.faceStanding({ ordinal: 0 }))!.custodyId), handleBookFile(0)))).toBe(true);
    expect(existsSync(join(faceDir(s.homes.identity, (await s.holder.faceStanding({ ordinal: 1 }))!.custodyId), handleBookFile(0)))).toBe(false);
    expect((await loadNodeHandleBook(1)).snapshot().records).toEqual([]);
  });
});
