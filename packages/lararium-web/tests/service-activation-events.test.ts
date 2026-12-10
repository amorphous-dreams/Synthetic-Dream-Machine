/**
 * service-activation-events — A HOST DOOR OPENS ON THE BROWSER'S OWN ACTIVATION AND ONE UNSPENT ACT, NEVER ON AN AGE.
 *
 * The page once stamped each act with `performance.now()` and let a five-second window OR around the browser's own
 * verdict. Now two readings must both hold at the ask: the browser reads the person's activation live, and the page
 * holds their unspent act for the asking surface under its current mount epoch. Each vector stands beside its control.
 */
import { describe, expect, test, vi } from "vitest";
import { browserActivation, createActLicense } from "../src/act-license.js";
import sinkSource from "../src/projection-sink.ts?raw";
import licenseSource from "../src/act-license.ts?raw";

const act = { surface: "w", epoch: 7, target: "r1" } as const;

describe("★ the act license reads events, never a clock ★", () => {
  test("RED: a stored act never ORs around the browser — CONTROL: the same act opens once the browser reads active", () => {
    let active = false;
    const license = createActLicense(() => active);
    license.note(act);
    expect(license.spend("w", 7), "the page's own act alone opens nothing").toBe(false);
    expect(license.held(), "a refused ask leaves the act unspent").toEqual(act);
    active = true;
    expect(license.spend("w", 7)).toBe(true);
  });

  test("RED: no time jump grants or withholds a door, and the license reads no clock", () => {
    vi.useFakeTimers();
    const perf = vi.spyOn(performance, "now"), date = vi.spyOn(Date, "now");
    try {
      let active = false;
      const license = createActLicense(() => active);
      license.note(act);
      vi.advanceTimersByTime(60 * 60 * 1000);
      expect(license.spend("w", 7), "an hour's wait grants nothing while the browser reads inactive").toBe(false);
      active = true;
      vi.advanceTimersByTime(60 * 60 * 1000);
      expect(license.spend("w", 7), "an hour's wait withholds nothing while the browser reads active").toBe(true);
      expect(perf).not.toHaveBeenCalled();
      expect(date).not.toHaveBeenCalled();
    } finally { vi.restoreAllMocks(); vi.useRealTimers(); }
  });

  test("RED: browser activation with no act opens nothing — CONTROL: one act opens one door, the second ask refuses", () => {
    const license = createActLicense(() => true);
    expect(license.spend("w", 7)).toBe(false);
    license.note(act);
    expect(license.spend("w", 7)).toBe(true);
    expect(license.held()).toBeNull();
    expect(license.spend("w", 7), "a consumed act never opens").toBe(false);
  });

  test("a wrong surface, a wrong epoch, an unmounted epoch and a cleared act never open; a replacing act carries its own bearing", () => {
    const license = createActLicense(() => true);
    license.note(act);
    expect(license.spend("other", 7)).toBe(false);
    expect(license.spend("w", 8), "the surface remounted since the act").toBe(false);
    expect(license.spend("w", null)).toBe(false);
    license.note({ surface: "w", epoch: null, target: "r1" });
    expect(license.spend("w", null), "an act under no mount opens nothing").toBe(false);
    license.note(act);
    license.note({ surface: "v", epoch: 3, target: "r9" });
    expect(license.spend("w", 7), "the replaced act never opens").toBe(false);
    expect(license.spend("v", 3)).toBe(true);
    license.note(act);
    license.clear();
    expect(license.spend("w", 7)).toBe(false);
  });

  test("the browser's word reads navigator.userActivation.isActive, and an absent reading answers false", () => {
    const nav = globalThis.navigator as Navigator;
    const set = (value: unknown): void => { Object.defineProperty(nav, "userActivation", { configurable: true, value }); };
    try {
      set({ isActive: true }); expect(browserActivation()).toBe(true);
      set({ isActive: false }); expect(browserActivation()).toBe(false);
      set(undefined); expect(browserActivation()).toBe(false);
    } finally { delete (nav as unknown as { userActivation?: unknown }).userActivation; }
  });

  test("RED: the sink names no activation window", () => {
    for (const source of [sinkSource, licenseSource]) expect(source).not.toMatch(/ACTIVATION_MS|activation\.at|performance\.now\(\)/);
    expect(licenseSource).not.toMatch(/Date\.now\(\)|setTimeout/);
    expect(sinkSource).toMatch(/license\.spend\(ask\.surface, stateOf\(ask\.surface\)\.epoch\)/);
  });
});
