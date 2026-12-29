import { expect, test, vi } from "vitest";
import { unseatedPages } from "../src/unseated-pages.js";

const rig = () => {
  const hears = new Map<string, Set<() => void>>(), tell = vi.fn(), moved = vi.fn();
  const pages = unseatedPages({ tell, moved, onSeated: (key, hear) => { const at = hears.get(key) ?? new Set(); hears.set(key, at.add(hear)); return () => { at.delete(hear); }; } });
  return { pages, tell, moved, hearing: (key: string) => hears.get(key)?.size ?? 0, seat: (key: string) => { for (const hear of [...hears.get(key) ?? []]) hear(); } };
};

test("a seat that lands after the herm stands tells that face's pages alone, once each", () => {
  const { pages, tell, seat, hearing } = rig();
  pages.wait("tab-1", "aa"); pages.wait("tab-2", "aa"); pages.wait("tab-3", "bb");
  for (const tab of ["tab-1", "tab-2", "tab-3"]) pages.stood(tab);
  expect(pages.waits().map(({ wait }) => wait), "one wait a face").toEqual(["face-unseated/aa", "face-unseated/bb"]);
  seat("aa"); seat("aa");
  expect(tell.mock.calls).toEqual([["tab-1"], ["tab-2"]]);
  expect(pages.waits().map(({ wait }) => wait)).toEqual(["face-unseated/bb"]);
  expect(hearing("aa")).toBe(0);
});

test("a seat that lands before the herm stands waits for the page to hold a word", () => {
  const { pages, tell, seat } = rig();
  pages.wait("tab", "aa"); seat("aa");
  expect(tell).not.toHaveBeenCalled();
  pages.stood("tab");
  expect(tell).toHaveBeenCalledExactlyOnceWith("tab");
});

test("a page that left, or a wait its person ended, hears nothing", () => {
  const { pages, tell, seat, hearing } = rig();
  pages.wait("gone", "aa"); pages.wait("ended", "bb"); pages.stood("gone"); pages.stood("ended");
  pages.left("gone"); expect(pages.waits()).toHaveLength(1); pages.waits()[0]!.end("enough");
  seat("aa"); seat("bb");
  expect(tell).not.toHaveBeenCalled(); expect(hearing("aa") + hearing("bb")).toBe(0); expect(pages.waits()).toEqual([]);
});
