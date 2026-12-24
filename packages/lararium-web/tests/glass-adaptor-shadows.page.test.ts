/**
 * THE MIRROR KEEPS SHADOWS OFF THE PORT, on today's page boot (six startups off, the camera in its shadow root) over a real engine:
 * a plugin that lands live crosses as its own record and never as the titles it packs, and a deleted override whose title a
 * plugin's shadow still answers crosses as a tombstone. `glass-port-adaptor-trued.test.ts` holds the same laws over a bare store.
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { stockBoot } from "./stock-boot-rig.js";

const SHADOWED = "$:/config/Witness/Shadowed";
const plugin = (title: string, shadows: Record<string, string>) => ({ title, type: "application/json", "plugin-type": "plugin",
  text: JSON.stringify({ tiddlers: Object.fromEntries(Object.entries(shadows).map(([shadow, text]) => [shadow, { title: shadow, text }])) }) });
type Wire = { title: string; fields: Record<string, string>; tombstone?: boolean };

let boot: Awaited<ReturnType<typeof stockBoot>>;
beforeAll(async () => {
  boot = await stockBoot({ mode: "mirror", plugins: [plugin("$:/plugins/witness/base", { [SHADOWED]: "the plugin's word" })],
    records: [{ title: SHADOWED, fields: { text: "the wiki's own word" } }] });
  await boot.settle(50);
}, 120_000);
afterAll(() => boot?.close());
const writes = (): Wire[] => boot.r.messages.filter(m => m.type === "port:write").flatMap(m => m.records as Wire[]);

test("mirror-sends-no-shadow-title: a plugin landing live on today's mirror crosses as one record", async () => {
  const { tw } = boot;
  expect([...tw.boot.disabledStartupModules].sort()).toEqual(["favicon", "password", "render", "rootwidget", "story", "windows"]);
  tw.wiki.addTiddler(new tw.Tiddler(plugin("$:/plugins/witness/live", { "$:/config/Witness/LiveA": "a", "$:/witness/live-b": "b" })));
  await boot.settle(100);
  // PRECONDITION: the engine unpacked it live, so the shadow changes fired.
  expect(tw.wiki.getTiddlerText("$:/config/Witness/LiveA")).toBe("a");
  expect(tw.wiki.tiddlerExists("$:/config/Witness/LiveA")).toBe(false);
  const titles = writes().map(record => record.title);
  expect(titles).toContain("$:/plugins/witness/live");
  expect(titles.filter(title => title === "$:/config/Witness/LiveA" || title === "$:/witness/live-b")).toEqual([]);
});

test("mirror-tombstones-a-deleted-override: the shadow beneath never crosses as the wiki's own words", async () => {
  const { tw } = boot;
  expect(tw.wiki.getTiddlerText(SHADOWED)).toBe("the wiki's own word");
  tw.wiki.deleteTiddler(SHADOWED);
  await boot.settle(100);
  expect(tw.wiki.getTiddlerText(SHADOWED)).toBe("the plugin's word");
  const crossed = writes().filter(record => record.title === SHADOWED);
  expect(crossed.length).toBe(1);
  expect(crossed[0]!.tombstone).toBe(true);
  expect(crossed[0]!.fields["text"]).toBeUndefined();
});
