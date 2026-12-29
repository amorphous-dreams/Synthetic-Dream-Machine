/**
 * dyad-reader-required.test — the daemon island's two dyad consults take a reader or refuse by name.
 *
 * R1 NO READER, NO BIND AND NO SEAT. `requireDyadReader` hands back the reader it received and throws
 *    `DyadReaderAbsent`, naming its gate, when it received none. Control: a standing reader comes back whole and
 *    answers its word.
 * R2 BOTH CONSULTS PASS THROUGH IT (a source weld, comments stripped, strip pinned). The behavior calls
 *    `requireDyadReader(` once per gate; no consult defaults a missing reader to `clear`; and no
 *    gate reads any reader but the vessel's (`dyadReading`, asked across the port on node and in the browser alike).
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { requireDyadReader } from "../src/operator-daemon-behavior.js";

describe("the island's dyad consults take a reader or refuse", () => {
  test("R1 no reader refuses by name; a reader comes back whole", async () => {
    const reader = (): "owing" => "owing";
    expect(requireDyadReader(reader, "the join gate")).toBe(reader);            // control
    expect(await requireDyadReader(reader, "the Binding Gate")("0x" + "ab".repeat(32), "cd".repeat(32))).toBe("owing");
    expect(() => requireDyadReader(undefined, "the join gate")).toThrow(/DyadReaderAbsent/);
    expect(() => requireDyadReader(undefined, "the join gate")).toThrow(/the join gate/);
    expect(() => requireDyadReader(undefined, "the Binding Gate")).toThrow(/the Binding Gate/);
    expect(() => requireDyadReader(undefined, "the seat summons")).toThrow(/the seat summons/);
  });

  test("R2 both consults pass through the guard and none defaults to clear", () => {
    // The island, the bindings it shares with a vessel, the doors each face answers by, and the join its worn face pays.
    const src = ["operator-daemon-behavior.ts", "face-bindings.ts", "face-votums.ts", "face-join-effect.ts"].map((file) => readFileSync(join(__dirname, "..", "src", file), "utf8")).join("\n");
    const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
    expect(code, "the comment strip ate the file").toMatch(/runFaceJoinOperation\(/);
    // No island-side reader stands: the gates read the vessel's alone.
    expect(code).not.toMatch(/readDyadFromBoard|dyadLedger|boardDyadReader\(/);
    expect((code.match(/requireDyadReader\(ports\.dyadReading, "the join gate"\)\(/g) ?? []).length).toBe(1);
    // The mounted face's boot and each joined face's boot each pass the guard.
    expect((code.match(/requireDyadReader\((?:at\.)?dyadReading, "the Binding Gate"\)\(/g) ?? []).length).toBe(2);
    // The intent door folds its standings over the island's own replicas (`intentDoorStandings`), never through a reader on another shore.
    expect((code.match(/intentDoorStandings\(\{/g) ?? []).length).toBe(1);
    expect(code).not.toMatch(/"the intent door"/);
    // The seat summons (the joinee's half of the intent door) reads its OWN edge's standing through the same guard: never a summons from an edge set aside.
    expect((code.match(/requireDyadReader\(ports\.dyadReading, "the seat summons"\)\(/g) ?? []).length).toBe(1);
    expect(code).not.toMatch(/dyadReading\s*\?(?!:)/);     // no ternary over the reader: no optional consult, no default
    expect(code).toMatch(/dyadReading\?: DyadReader;/);     // control for the line above: the option's own declaration stands
    expect(code).not.toMatch(/await (?:at\.|ports\.)?dyadReading\(/);       // no raw ask around the guard
    expect(code).not.toMatch(/:\s*"clear"\s*;/);
  });
});
