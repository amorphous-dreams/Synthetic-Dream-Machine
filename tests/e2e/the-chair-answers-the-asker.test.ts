/**
 * the-chair-answers-the-asker — two lit faces of one house ask to remove a canon bag. The steward's face holds the Kahu chair the
 * founding gave it; the other face holds none. Every ask runs dry. The act
 * speaks as the worn face, so each face gets worn in turn.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { foundStagedHearth, openStaged, stageDir, type LarInstance } from "../harness/instance.js";

const CANON = "lar:///ha.ka.ba/bags/lararium";
const root = mkdtempSync(join(stageDir(), "chair-"));
let lar: LarInstance;
beforeAll(async () => { lar = await openStaged({ root, tag: "chair", found: async (cli) => { await foundStagedHearth(cli, root, "chair", ["garden"]); } }); });
afterAll(async () => { await lar?.stop(); rmSync(root, { recursive: true, force: true }); });

const drop = async (face: number): Promise<string> => {
  const worn = await lar.cli(["wear", String(face)]);
  expect(worn.code, worn.stdout + worn.stderr).toBe(0);
  const said = await lar.cli(["lar://daemon/carriage.bag.drops", `bag=${CANON}`, "mu=_0", "json=true"]);
  console.log(`[chair] face ${face} (rc ${said.code}): ${said.stdout.slice(0, 900)}${said.stderr.slice(0, 500)}`);
  return said.stdout + said.stderr;
};

describe("the Kahu chair answers for the face that asks", () => {
  test("the face beside the steward's holds no chair, so a canon bag's removal refuses by name", async () => {
    expect(await drop(1)).toMatch(/kahu-reach.*Kahu cabal/s);
  });
  test("the steward's own face clears the gate", async () => {
    const said = await drop(0);
    expect(said).not.toContain("kahu-reach");
    expect(said, "the act itself answered").toContain('"verb":"DROP"');
  });
});
