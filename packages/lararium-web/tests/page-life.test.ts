import { expect, test, vi } from "vitest";
import { pageLifeOf, paintRest } from "../src/page-life.js";

test("the page's life feed: hidden, visible and pagehide reach the vessel's listener; an unsubscribed feed does not", () => {
  const page = new EventTarget();
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const listener = vi.fn();
  const stop = pageLifeOf(page, doc)(listener);
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(listener.mock.calls).toEqual([["visible"]]);
  doc.visibilityState = "hidden";
  doc.dispatchEvent(new Event("visibilitychange"));
  page.dispatchEvent(new Event("pagehide"));
  expect(listener.mock.calls).toEqual([["visible"], ["hidden"], ["pagehide"]]);
  stop();
  page.dispatchEvent(new Event("pagehide"));
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(listener).toHaveBeenCalledTimes(3);
});
