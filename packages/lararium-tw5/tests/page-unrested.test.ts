/** What a page says of a change no storage took. */
import { expect, test } from "vitest";
import { unrestedFields } from "../src/page-unrested.js";

const listed = (titles: readonly string[]): string => titles.map((title) => `[[${title}]]`).join(" ");
const hand = (title: string, why: string, waits = true) => ({ title, why, waits });

const none = { files: 0, rest: "kept" } as const;

test("a page whose changes rest says nothing", () => { expect(unrestedFields([], none, listed)).toBeNull(); });
test("a full database names each title; files kept beside it promise the person their words again", () => {
  const said = unrestedFields([hand("Tide", "QuotaExceededError: no room"), hand("Moon", "QuotaExceededError: no room")], { files: 3, rest: "kept" }, listed)!;
  expect(said).toMatchObject({ title: "$:/temp/lares/unrested", list: "[[Tide]] [[Moon]]", waits: "[[Tide]] [[Moon]]", files: "3", cause: "no-room" });
  expect(said["text"]).toMatch(/no room left.*2 changes wait.*find them here again/s);
});
test("no promise stands while a title waits nowhere, or before the place beside answered", () => {
  for (const said of [unrestedFields([hand("Tide", "QuotaExceededError"), hand("Moon", "QuotaExceededError", false)], { files: 3, rest: "kept" }, listed)!, unrestedFields([hand("Tide", "QuotaExceededError")], { files: 1, rest: "asking" }, listed)!])
    expect(said).toMatchObject({ cause: "no-room", text: expect.stringMatching(/closing it can lose them/) });
});
test("where nothing took the files, closing the page loses them, and the tiddler says so, to a later page as well", () => {
  for (const hands of [[hand("Tide", "QuotaExceededError")], []])
    expect(unrestedFields(hands, { files: 1, rest: "memory" }, listed)).toMatchObject({ cause: "memory-only", text: expect.stringMatching(/only while the house stays open here: closing its page loses them/) });
});
test("a title reaches the list alone, never the sentence a wiki would run as markup", () => {
  const title = 'a """ b <$button>';
  const said = unrestedFields([hand(title, "QuotaExceededError")], { files: 1, rest: "kept" }, listed)!;
  expect(said["list"]).toContain(title);
  expect(said["text"]).not.toMatch(/"""|<\$|a "/);
});
test("another refusal reads as refused", () => { expect(unrestedFields([hand("Tide", "the vessel answered no", false)], none, listed)).toMatchObject({ cause: "refused", waits: "" }); });
