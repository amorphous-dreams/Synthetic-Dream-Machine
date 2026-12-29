/**
 * summon-origin — a summon's origin comes from where it was written: a page's own engine, on a title that rests in that page alone. No field
 * the tiddler claims moves it.
 */
import { afterEach, expect, test } from "vitest";
import { recordSurface, type RecordedSurface } from "./recorded-surface.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

let surface: RecordedSurface | undefined;
afterEach(() => { surface?.stop(); surface = undefined; });
const summon = (title: string, verb: string): Record<string, unknown> => ({ title, verb, "lares-dispatch": "yes", listenable: "place" });

test.skipIf(wikiSkip)(`a store-written summon cannot claim the surface leg${skipNote}`, async () => {
  surface = await recordSurface("origin");
  surface.wiki.addTiddler({ ...summon("lar:///test/origin/synced", "pin"), origin: "surface", "lar-origin": "channel" });
  await surface.flush();
  expect(surface.events.filter((e) => e["verb"] === "pin")).toHaveLength(1);
  expect(surface.events.at(-1)).toMatchObject({ verb: "pin", origin: "content" });
});

test.skipIf(wikiSkip)(`a page's press reads surface; a saved summons beside it, and the same press in a worker's engine, read content${skipNote}`, async () => {
  surface = await recordSurface("origin");
  const pressed = "lar:///lararium.local.vm/verb/pin", tw = surface.engine.$tw as unknown as { browser: unknown };
  const of = (verb: string) => surface!.events.filter((e) => e["verb"] === verb).at(-1);
  surface.wiki.addTiddler(summon(pressed, "pin"));
  await surface.flush();
  expect(of("pin"), "no page stands here, so no person pressed").toMatchObject({ origin: "content" });
  tw.browser = {};
  try {
    surface.wiki.addTiddler({ ...summon(pressed, "pin"), text: "again" });
    surface.wiki.addTiddler(summon("lar:///test/origin/neighbour", "unpin"));
    await surface.flush();
  } finally { tw.browser = null; }
  expect(of("pin")).toMatchObject({ origin: "surface" });
  expect(of("unpin")).toMatchObject({ origin: "content" });
});
