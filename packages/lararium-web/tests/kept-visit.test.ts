/**
 * kept-visit — THE BROKER ANSWERS A SILENT HOUSE FROM THE KEPT VISIT, AND FROM NOTHING A PAGE COULD HAVE PUT THERE.
 *
 * Every page of this origin may write its caches; the passphrase document must not answer to them. The broker weighs each kept page
 * against the line the build wrote into its own script.
 *
 *   KV1      the house silent, a kept page answers with the build's own headers; CONTROL: the house speaking, its word wins
 *   KV2 RED  a kept passphrase document rewritten by a page answers nothing, and neither does code the build never named
 *   KV3 RED  A NEWER PAGE WINS. The house silent, the kept page and its code answer, each marked `X-Lares-Kept-Visit`, and the
 *            arrival probe hears at once that nobody answers. The house back with a newer page: the next document comes from the
 *            house, unmarked, and so does every file after it, the probe among them (the broker leaves it to the browser).
 */
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { standBroker, type Visit } from "./fixtures/broker-scope.js";

const line = (text: string) => ({ sha256: createHash("sha256").update(text).digest("hex"), headers: { "Content-Security-Policy": "default-src 'none'" } });
const built = { "/": line("the page"), "/ceremony.html": line("the rite") };
const whole = { "/lares-visit-whole": "whole", "/": "the page", "/ceremony.html": "the rite" };

test("KV1 — a silent house leaves the kept page to answer, under the build's headers; CONTROL: a house that speaks wins", async () => {
  const dark = standBroker([], { built, kept: whole, house: null });
  const page = await dark.ask("/ceremony.html", "navigate");
  expect(await page!.text()).toBe("the rite");
  expect(page!.headers.get("Content-Security-Policy")).toBe("default-src 'none'");
  const lit = standBroker([], { built, kept: whole, house: { "/": "a newer page" } });
  expect(await (await lit.ask("/", "navigate"))!.text()).toBe("a newer page");
});

test("KV2 RED — bytes a page wrote into the cache never answer as the passphrase document or as code", async () => {
  const dark = standBroker([], { built, kept: { ...whole, "/ceremony.html": "a thief's rite", "/assets/thief.js": "steal()" }, house: null });
  expect((await dark.ask("/ceremony.html", "navigate"))!.type).toBe("error");
  expect((await dark.ask("/assets/thief.js"))!.type).toBe("error");
  expect(await (await dark.ask("/", "navigate"))!.text(), "an untouched page still answers").toBe("the page");
});

test("KV3 RED — the kept visit answers a silent house and says so; the house back with a newer page, that page and its files win", async () => {
  const code = "/assets/index-old.js";
  const visit: { -readonly [K in keyof Visit]: Visit[K] } = {
    built: { ...built, [code]: line("old code") },
    kept: { ...whole, [code]: "old code" },
    house: null,
  };
  const broker = standBroker([], visit);
  const dark = await broker.ask("/", "navigate");
  expect([await dark!.text(), dark!.headers.get("X-Lares-Kept-Visit")]).toEqual(["the page", "1"]);
  const darkCode = await broker.ask(code);
  expect([await darkCode!.text(), darkCode!.headers.get("X-Lares-Kept-Visit")]).toEqual(["old code", "1"]);
  expect((await broker.ask("/.well-known/lar"))!.type, "alone, the probe hears at once that nobody answers").toBe("error");
  // The house returns on a newer build: its page names other code, and the kept visit still rests in the cache.
  visit.house = { "/": "a newer page", "/assets/index-new.js": "new code", [code]: "the house's own bytes" };
  const lit = await broker.ask("/", "navigate");
  expect([await lit!.text(), lit!.headers.get("X-Lares-Kept-Visit")]).toEqual(["a newer page", null]);
  expect(await (await broker.ask("/assets/index-new.js"))!.text()).toBe("new code");
  const litCode = await broker.ask(code);
  expect([await litCode!.text(), litCode!.headers.get("X-Lares-Kept-Visit")], "once the house answered the document, no file comes from the kept visit").toEqual(["the house's own bytes", null]);
  expect(await broker.ask("/.well-known/lar"), "the probe goes to the house again").toBeUndefined();
});
