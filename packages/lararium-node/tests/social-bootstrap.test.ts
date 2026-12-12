/**
 * social-bootstrap — the vessel's address book rides ONE plain carrier its readers parse once.
 *
 *   SB1 RED   the book's bytes read `{ format, entries }` at the top, with no TW5 plugin envelope (`plugin-type`, `tags`) and no
 *             entry map stringified inside a `text` field; one parse hands each entry back.
 *   SB2 RED   the TW5-plugin spelling the book once rode refuses by the shape it lacks; CONTROL: the plain book reads.
 *   SB3       one writer spelling: the same entries write the same bytes.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { SOCIAL_BOOTSTRAP_FORMAT, SocialBootstrapRefused, encodeSocialBootstrap, parseSocialBootstrap, readSocialBootstrap } from "../src/social-bootstrap.js";

const ENTRIES = { "lar:///ha.ka.ba/bags/daemon": { title: "lar:///ha.ka.ba/bags/daemon", text: "automerge:abc", kind: "registry" } };

test("SB1 RED the book reads { format, entries } with no plugin envelope; one parse hands each entry back", () => {
  const bytes = encodeSocialBootstrap(ENTRIES);
  const top = JSON.parse(bytes) as Record<string, unknown>;
  expect(Object.keys(top).sort()).toEqual(["entries", "format"]);
  expect(top["format"]).toBe(SOCIAL_BOOTSTRAP_FORMAT);
  expect(bytes).not.toMatch(/plugin-type|"tags"|\\"tiddlers\\"/);
  const path = join(mkdtempSync(join(tmpdir(), "lar-social-bootstrap-")), "social-bootstrap.json");
  writeFileSync(path, bytes);
  expect(readSocialBootstrap(path)).toEqual(ENTRIES);
});

test("SB2 RED the plugin-wrapped spelling refuses by the shape it lacks; CONTROL: the plain book reads", () => {
  const wrapped = JSON.stringify({ title: "lar:///ha.ka.ba/lararium/bootstrap/social", "plugin-type": "plugin", type: "application/json", text: JSON.stringify({ tiddlers: ENTRIES }) });
  expect(() => parseSocialBootstrap(wrapped)).toThrow(SocialBootstrapRefused);
  expect(() => parseSocialBootstrap(wrapped)).toThrow(/lacks the address book's shape/);
  expect(() => parseSocialBootstrap(JSON.stringify({ format: SOCIAL_BOOTSTRAP_FORMAT, entries: { x: "automerge:abc" } }))).toThrow(/holds no record/);
  expect(parseSocialBootstrap(encodeSocialBootstrap(ENTRIES))).toEqual(ENTRIES);
});

test("SB3 one writer spelling: the same entries write the same bytes", () => {
  expect(encodeSocialBootstrap(ENTRIES)).toBe(encodeSocialBootstrap(JSON.parse(JSON.stringify(ENTRIES)) as typeof ENTRIES));
  expect(encodeSocialBootstrap(ENTRIES).endsWith("}\n")).toBe(true);
});
