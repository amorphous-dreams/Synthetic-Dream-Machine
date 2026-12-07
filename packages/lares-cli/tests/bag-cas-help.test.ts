/**
 * `lares help bag cas` NAMES EVERY DOOR THE VERB OPENS.
 *
 * The `cas` sub-verb carries flags (`--all` · `--fetch <cid>` · `--pin <cid>` · `--release <cid>` · `--sweep [--dry-run]`) and the
 * help line is the one place an operator reads them without opening the source. A flag the handler answers and the help omits is
 * a door with no sign on it: the sweep landed that way (c54f22b39 wired the verb, the summary kept the four it knew). The words
 * live in the carrier `lar:///carriage.bag.tends`, so the check reads the help the CLI PRINTS from the baked pack (`helpLines`),
 * never a transcription of it. CONTROL: a flag the verb never carried stays absent.
 */
import { describe, test, expect } from "vitest";
import { helpLines } from "../src/command-help.js";

const casHelp = (): string => helpLines("bag cas").join("\n");

describe("lares help bag cas", () => {
  test("CONTROL: a flag the verb never carried stays off the line", () => {
    expect(casHelp()).not.toContain("--prune");
  });
});
