import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { personaBagIdFor } from "@lararium/mesh/persona-scope";
import { loadIdentityAnchors } from "../../dist/src/index.js";
import { setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

test("a face refuses to light and wear another face's persona plane", async () => {
  await two.wear(0);
  const ana = await loadIdentityAnchors(0), ben = await loadIdentityAnchors(1);
  expect(ana).not.toBeNull(); expect(ben).not.toBeNull();
  await two.dropKey(1);
  await vi.waitFor(() => {
    expect(two.vessel.backupDoor.lit(1)).toBe(false);
    expect(two.vessel.faceLife.state(1).kind).not.toBe("closing");
  }, { timeout: 60_000 });
  const path = join(two.root, "hearth", "vessel", "social-bootstrap.json");
  const book = JSON.parse(readFileSync(path, "utf8")) as { entries: Record<string, { text: string }> };
  const first = personaBagIdFor(ana!.personaGroupId), second = personaBagIdFor(ben!.personaGroupId);
  expect(book.entries[first]!.text).not.toBe(book.entries[second]!.text);
  book.entries[second]!.text = book.entries[first]!.text;
  writeFileSync(path, `${JSON.stringify(book, null, 2)}\n`);
  await two.openKeys();
  setMountedFace(1);
  const answer = await two.vessel.wearMounted();
  expect(JSON.stringify(answer)).toMatch(/persona/i);
  expect(answer).toMatchObject({ turned: false });
  expect(two.vessel.wornOrdinal()).toBe(0);
});
