import { expect, test } from "vitest";
import { scent } from "../src/filters/stream.js";

test("scent counts causally later other speakers, clamps, and honors supersession", () => {
  const records = new Map<string, { fields: Record<string, string> }>();
  const add = (title: string, stream: string, extra: Record<string, string> = {}) => records.set(title, { fields: { title, stream, note: title, topic: "work", ...extra } });
  add("a", "one");
  add("b", "two", { re: "a" });
  add("c", "one", { prev: "a", re: "b" });
  add("concurrent", "three");
  add("d", "four", { re: "c", supersedes: "b" });
  let previous = "d";
  for (let i = 0; i < 20; i++) { const title = `x${i}`; add(title, "five", { prev: previous }); previous = title; }
  const wiki = {
    each: (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title)),
    getTiddler: (title: string) => records.get(title),
  };
  const source = (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title));
  const titles = scent(source as never, { operand: "work" } as never, { wiki: wiki as never });
  const strength = (wiki as unknown as { laresScentStrength: Map<string, string> }).laresScentStrength;
  expect(titles.indexOf("d")).toBeLessThan(titles.indexOf("c"));
  expect(strength.get("a")).toBe("0.05");
  expect(strength.get("b")).toBe("0");
  expect(strength.get("concurrent")).toBe("1");
  expect(strength.get("x19")).toBe("1");
  expect(records.get("a")!.fields).not.toHaveProperty("strength");
});
