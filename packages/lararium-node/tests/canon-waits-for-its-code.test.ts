/**
 * CANON WAITS FOR ITS CODE: a checkout whose packages moved past what a house got built from cuts nothing there, a checkout that
 * reads alike cuts at once, and a cut asked while git still writes the checkout comes again when git lets go.
 */
import { expect, test, vi } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

let carriers: string[] = [];
vi.mock("@lararium/tw5", async (importOriginal) => ({ ...await importOriginal<typeof import("@lararium/tw5")>(), carrierFiles: () => [...carriers] }));
import { forgetCarrierFiles } from "@lararium/tw5";
import { frameCarrier } from "@lararium/memetic-frame";
import { builtHouseSource, checkoutMoves, houseSourceOf, HOUSE_SOURCE_FILE, sourceAheadOf } from "../src/house-source.js";
import { CheckoutAheadOfCode, checkoutFloorPorts, cutCheckoutFloor, lastVerifiedCheckoutFloor, readCheckoutFloorPointer } from "../src/checkout-floor.js";

const carrierOf = (uri: string, body: string): string => frameCarrier({ head: { uri }, body: ["```toml meta", `title = "${uri}"`, 'type  = "text/memetic-wikitext+tiddlywiki"', "```", "", "<<~ ahu slot=`#/head`>>", "", body, "", "<<~/ahu>>"].join("\n") });

test("a card whose verb the house lacks waits, and goes live the moment the checkout reads as the house runs", async () => {
  const tree = mkdtempSync(join(tmpdir(), "canon-waits-"));
  const lay = (file: string, text: string): void => { mkdirSync(dirname(join(tree, file)), { recursive: true }); writeFileSync(join(tree, file), text); };
  const uri = "lar:///ha.ka.ba/lararium/api/probe-card", file = `bags/lararium/${uri.slice("lar:///".length)}.mem`;
  const card = (body: string): void => { lay(file, carrierOf(uri, body)); carriers = [file]; forgetCarrierFiles(tree); };
  try {
    lay("packages/node/package.json", JSON.stringify({ name: "@lararium/node", dependencies: { "@lararium/mesh": "workspace:*" } }));
    lay("packages/mesh/package.json", JSON.stringify({ name: "@lararium/mesh" }));
    lay("packages/web/package.json", JSON.stringify({ name: "@lararium/web" }));
    lay("packages/mesh/src/verbs.ts", "one");
    lay("packages/node/src/main.ts", "one");
    lay(".git/index", "");
    card("first");
    expect(builtHouseSource(tree)).toBeNull();
    lay(HOUSE_SOURCE_FILE, JSON.stringify(houseSourceOf(tree)));
    const built = builtHouseSource(tree)!;
    expect(Object.keys(built).sort()).toEqual(["mesh", "node"]);

    const casDir = join(tree, "house", "cas"), landed: string[] = [], said: (string | null)[] = [];
    let heard: () => void = () => undefined;
    const git = checkoutMoves(tree, () => { void ports.catchUp().then(() => heard()); });
    const cut = () => cutCheckoutFloor({ repoRoot: tree, casDir, engine: "engine", plugins: "b".repeat(64), ahead: () => sourceAheadOf(built, tree), moving: git.moving });
    const ports = checkoutFloorPorts({ cut, moved: (c) => { landed.push(c.manifestCid); }, waits: (why) => { said.push(why); }, log: () => undefined });
    try {
      await ports.catchUp();
      const first = readCheckoutFloorPointer(casDir);
      expect(landed).toEqual([first]);

      // Neither a test, a generated file, a module a build compiled, nor a package this house never runs moves its code.
      lay("packages/mesh/tiddlers/src/verbs.js", "two"); lay("packages/mesh/tests/verbs.test.ts", "two"); lay("packages/mesh/src/docs.generated.ts", "two"); lay("packages/web/src/page.ts", "two");
      expect(sourceAheadOf(built, tree)).toEqual([]);

      // Git writes the card first, and its code after: nothing cuts between the two, and the held cut comes when git lets go.
      lay(".git/index.lock", "");
      card("second, calling a new verb");
      await ports.wave([]);
      expect([landed.length, readCheckoutFloorPointer(casDir)]).toEqual([1, first]);
      lay("packages/mesh/src/verbs.ts", "two");
      const asked = new Promise<void>((resolve) => { heard = resolve; });
      rmSync(join(tree, ".git/index.lock"));
      await asked;
      expect(cut).toThrow(CheckoutAheadOfCode);
      expect(said.at(-1)).toMatch(/other code than this house runs \(mesh\).*wait for the next raise/);
      expect([landed.length, readCheckoutFloorPointer(casDir)]).toEqual([1, first]);
      expect((await lastVerifiedCheckoutFloor(casDir)).cid, "a boot of the older house reads the floor it had").toBe(first);

      // The raised house got built from this very tree.
      lay(HOUSE_SOURCE_FILE, JSON.stringify(houseSourceOf(tree)));
      expect(sourceAheadOf(builtHouseSource(tree)!, tree)).toEqual([]);
      lay("packages/mesh/src/verbs.ts", "one");
      await ports.catchUp();
      expect([landed.length, said.at(-1)]).toEqual([2, null]);
      expect(existsSync(join(tree, ".git/index.lock"))).toBe(false);
    } finally { git.stop(); }
  } finally { rmSync(tree, { recursive: true, force: true }); carriers = []; forgetCarrierFiles(); }
});
