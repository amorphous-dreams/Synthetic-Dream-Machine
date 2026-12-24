/**
 * THE STOCK-BOOT WITNESS, WITH THE CENTRED PLUGINS (plan step 0, count 5): TW5-Graph + vis-network, Volantis Mark 3, Mentat Mark 3
 * and Relink ride the boot set of a stock boot over this page's own document. The file counts and prints under `[stock-witness]`;
 * `stock-boot-plugins.ts` names where the shelf files come from.
 */
import { expect, test } from "vitest";
import { countPlugins } from "./stock-boot-plugins.js";

test("stock-witness 5: graph, vis-network, Volantis, Mentat and Relink on a stock-booted page (a count)", async () => {
  const { boot, lines } = await countPlugins("stock");
  try { expect(boot.tw.boot.disabledStartupModules).toEqual([]); expect(lines.length).toBeGreaterThan(0); }
  finally { boot.close(); }
}, 180_000);
