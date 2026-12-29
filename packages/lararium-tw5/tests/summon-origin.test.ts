/**
 * summon-origin — a summon's origin comes from the mark a host lays beside the write (`__larSurfaceWrites`), never from a field
 * the tiddler claims.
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

test.skipIf(wikiSkip)(`a marked write reads surface once, and its neighbour in the same batch reads content${skipNote}`, async () => {
  surface = await recordSurface("origin");
  const title = "lar:///test/origin/pressed", wiki = surface.wiki as typeof surface.wiki & { __larSurfaceWrites?: Map<string, unknown> };
  wiki.addTiddler(summon(title, "pin"));
  (wiki.__larSurfaceWrites = new Map()).set(title, wiki.getTiddler(title));
  wiki.addTiddler(summon("lar:///test/origin/neighbour", "unpin"));
  await surface.flush();
  const of = (verb: string) => surface!.events.filter((e) => e["verb"] === verb).at(-1);
  expect(of("pin")).toMatchObject({ origin: "surface" });
  expect(of("unpin")).toMatchObject({ origin: "content" });
  expect(wiki.__larSurfaceWrites.size, "the router takes the mark with the event").toBe(0);
  wiki.addTiddler({ ...summon(title, "pin"), text: "again" });
  await surface.flush();
  expect(of("pin"), "a later write of the same title reads content").toMatchObject({ origin: "content" });
});
