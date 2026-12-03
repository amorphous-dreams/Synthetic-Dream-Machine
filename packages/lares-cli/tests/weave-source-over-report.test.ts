/**
 * weave-source-over-report — the weave carries the #/source-over-report slot, its law, and a block check that still verifies.
 * Reads the tracked carrier alone; no house stands.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { verifyBcc } from "@lararium/memetic-frame";

const WEAVE = fileURLToPath(new URL("../../../bags/lares/ha.ka.ba/lares/api/pono/weave.mem", import.meta.url));

describe("the weave's source-over-report slot", () => {
  const text = readFileSync(WEAVE, "utf8");
  it("RED: the slot stands once, and names the source each claim kind rests on", () => {
    expect(text.match(/<<~ ahu slot=`#\/source-over-report`>>/g)).toHaveLength(1);
    const slot = text.slice(text.indexOf("slot=`#/source-over-report`"), text.indexOf("<<~/ahu>>", text.indexOf("slot=`#/source-over-report`")));
    for (const word of ["pid", "file", "receipt", "title", "liveness", "health", "landed", "spawned", "running", "read-back"]) expect(slot).toContain(word);
  });
  it("RED: the carrier's block check verifies after the slot landed", () => {
    expect(verifyBcc(text)).toBe("ok");
  });
});
