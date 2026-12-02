import { describe, expect, test } from "vitest";
import { burnGate } from "../src/memory-burn-gate.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";

const a = "lar:///ha.ka.ba/kahua/memory/work/a";
const b = "lar:///ha.ka.ba/kahua/memory/work/b";

test("the gate fails closed on a missing verdict and preserves retain reasons", () => {
  expect(burnGate([a], [`REVIEW ${a} · kind=log`])).toEqual({ ok: true });
  expect(burnGate([a, b], [`REVIEW ${a} · kind=log`])).toMatchObject({ ok: false, code: "burn-retained", detail: expect.stringContaining(`${b} · no verdict`) });
  expect(burnGate([a], [`RETAIN ${a} · hold dissent`])).toMatchObject({ ok: false, detail: expect.stringContaining("hold dissent") });
});

describe.skipIf(wikiSkip)(`the gate answers through the wiki filter door${skipNote}`, () => {
  test("an unbound profile retains the requested title", async () => {
    const e = await bootTestWiki();
    const rows = e.wiki.filterTiddlers(`[[${a}]lares.burn-gate[]]`);
    expect(rows).toHaveLength(1);
    expect(JSON.parse(rows[0]!)).toMatchObject({ ok: false, code: "burn-retained", detail: expect.stringContaining(a) });
  }, 60000);
});
