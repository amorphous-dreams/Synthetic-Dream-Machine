/**
 * kept-visit — THE BROKER ANSWERS A SILENT HOUSE FROM THE KEPT VISIT, AND FROM NOTHING A PAGE COULD HAVE PUT THERE.
 *
 * Every page of this origin may write its caches; the passphrase document must not answer to them. The broker weighs each kept page
 * against the line the build wrote into its own script.
 *
 *   KV1      the house silent, a kept page answers with the build's own headers; CONTROL: the house speaking, its word wins
 *   KV2 RED  a kept passphrase document rewritten by a page answers nothing, and neither does code the build never named
 */
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { standBroker } from "./fixtures/broker-scope.js";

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
