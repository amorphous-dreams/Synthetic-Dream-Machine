/**
 * weave-source-over-report — the weave carries the #/source-over-report slot, its law, and a block check that still verifies.
 * The weave resolves through the CLI's own bags resolver (the road the weave walk takes); no house stands.
 */
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { verifyBcc } from "@lararium/memetic-frame";
import { bagsResolver } from "../src/commands/meme.js";

const CHECKOUT = fileURLToPath(new URL("../../../", import.meta.url));
const WEAVE_URI = "lar:///ha.ka.ba/lares/api/pono/weave";

describe("the weave's source-over-report slot", () => {
  const text = bagsResolver(CHECKOUT)(WEAVE_URI) ?? "";
  it("the resolver answers the weave carrier", () => {
    expect(text).toContain("<<!DOCTYPE");
  });
  it("RED: the slot stands once, and names the source each claim kind rests on", () => {
    expect(text.match(/<<~ ahu slot=`#\/source-over-report`>>/g)).toHaveLength(1);
    const slot = text.slice(text.indexOf("slot=`#/source-over-report`"), text.indexOf("<<~/ahu>>", text.indexOf("slot=`#/source-over-report`")));
    for (const word of ["pid", "file", "receipt", "title", "liveness", "health", "landed", "spawned", "running", "read-back"]) expect(slot).toContain(word);
  });
  it("RED: the carrier's block check verifies after the slot landed", () => {
    expect(verifyBcc(text)).toBe("ok");
  });
});
