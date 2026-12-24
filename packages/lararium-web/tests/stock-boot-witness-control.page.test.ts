/**
 * THE CONTROL beside the stock-boot witness: the same plugins and records under TODAY's page boot (six startups off, the camera in a
 * shadow root). The plan reads each plugin as failing there; this file counts whether it does, so the witness's passes mean something.
 */
import { expect, test } from "vitest";
import { countPlugins } from "./stock-boot-plugins.js";

test("stock-witness 5 CONTROL: the same plugins under today's mirror (a count)", async () => {
  const { boot, lines } = await countPlugins("mirror");
  try { expect([...boot.tw.boot.disabledStartupModules].sort()).toEqual(["favicon", "password", "render", "rootwidget", "story", "windows"]); expect(lines.length).toBeGreaterThan(0); }
  finally { boot.close(); }
}, 180_000);
