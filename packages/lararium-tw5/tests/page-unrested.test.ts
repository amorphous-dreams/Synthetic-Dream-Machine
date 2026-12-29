/** What a page says of a change no storage took. */
import { expect, test } from "vitest";
import { unrestedFields } from "../src/page-unrested.js";

const listed = (titles: readonly string[]): string => titles.map((title) => `[[${title}]]`).join(" ");
const hand = (title: string, why: string, waits = true) => ({ title, why, waits });

test("a page whose changes rest says nothing", () => { expect(unrestedFields([], 0, listed)).toBeNull(); });
test("full storage names each title and its cause, and tells the person what closing the page costs", () => {
  const said = unrestedFields([hand("Tide", "QuotaExceededError: no room"), hand("Moon", "QuotaExceededError: no room", false)], 3, listed)!;
  expect(said).toMatchObject({ title: "$:/temp/lares/unrested", list: "[[Tide]] [[Moon]]", waits: "[[Tide]]", files: "3", cause: "no-room" });
  expect(said["text"]).toMatch(/no room left.*2 changes wait.*Tide.*Moon.*Keep this page open.*closing it can lose them/s);
});
test("another refusal reads as refused; a later page hears a number and no title", () => {
  expect(unrestedFields([hand("Tide", "the vessel answered no", false)], 0, listed)).toMatchObject({ cause: "refused", waits: "" });
  const later = unrestedFields([], 2, listed)!;
  expect(later).toMatchObject({ list: "", files: "2", cause: "no-room" });
  expect(later["text"]).toMatch(/sealed.*closing the last one loses them/s);
});
