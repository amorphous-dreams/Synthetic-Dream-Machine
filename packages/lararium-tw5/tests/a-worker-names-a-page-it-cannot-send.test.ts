/**
 * A WIKI WITH NO FAR SAVES SAYS WHAT STAYED. An action inside a worker's wiki may write a page of another wiki, and nothing there sends it.
 */
import { afterEach, expect, test } from "vitest";
import { farAlertTitle } from "../src/far-writes.js";
import { shore, stopShores, workingBag } from "./wiki-shore-rig.js";

const SOUP = "lar://camp/#Soup";
afterEach(stopShores);

test("another wiki's page rests in no layer, and a notice names it until the page leaves", async () => {
  const s = await shore(), wiki = s.engine.$tw.wiki as unknown as { filterTiddlers(filter: string): string[]; getTiddlerText(title: string): string | undefined; deleteTiddler(title: string): void };
  s.type("Home note", "stays"); s.type(SOUP, "my words"); await s.rest();
  const rests = (): string[] => Object.keys(s.doc(workingBag).tiddlers);
  expect(rests()).toContain("Home note");
  expect(rests().filter((title) => title.startsWith("lar://camp") || title.startsWith("Draft of"))).toEqual([]);
  expect(wiki.filterTiddlers("[tag[$:/tags/Alert]]")).toEqual([farAlertTitle(SOUP)]);
  expect(wiki.getTiddlerText(farAlertTitle(SOUP))).toMatch(/lar:\/\/camp\/#Soup.*did not land.*Write it in ''camp'' itself/);
  s.type(SOUP, "my words again"); await s.rest();
  expect(wiki.filterTiddlers("[tag[$:/tags/Alert]]"), "one notice, however often it writes").toHaveLength(1);
  wiki.deleteTiddler(SOUP); await s.rest();
  expect(wiki.filterTiddlers("[tag[$:/tags/Alert]]")).toEqual([]);
});
