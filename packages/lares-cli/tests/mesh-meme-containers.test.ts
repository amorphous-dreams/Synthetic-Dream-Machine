import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";
import { containerArgs } from "../src/container-target.js";
import { parseArgs } from "../src/parse-args.js";

test("B projects and places into the same stacked book her successful meme read names, including after co-sign and partition", () => {
  const script = readFileSync(new URL("../../../tools/mesh-scenarios.sh", import.meta.url), "utf8");
  const commands = [...script.matchAll(/\$COMPOSE exec -T lararium-b \$LARES (?:meme project|put) [^\n]*?2>&1/g)]
    // A put of a whole place makes the wiki itself and stacks no bag.
    .filter(([command]) => !/title="?[^ "]*:lar:/.test(command));
  expect(commands).toHaveLength(4);
  // B stacks the book by the id its realm lists, never by the word its maker calls it.
  const shared = `id-${"b".repeat(26)}`;
  for (const [command] of commands) {
    // Expand the driver's actual shell arguments without Docker. The CLI's container reader then
    // receives those tokens: realm= never substitutes for the wiki that stacks the selected bag.
    const tokens = execFileSync("bash", ["-c", `
      COMPOSE=compose LARES=lares URI=lar:///t.witness.npc/inventory
      SHARED_BAG=${shared} SHORE=meme-shore AID_A=charter HASH_B=base HASH_C=cut
      compose() { printf '%s\\0' "$@"; }
      ${command}
    `]).toString().split("\0").filter(Boolean).slice(4);
    // Parse the container params under a door command, so put's carrier params reach the same
    // container reader as project without invoking a vessel or a write.
    const parsed = parseArgs(["meme", ...tokens]);
    // Each line names its wiki in the record's own address, and the bag beside it picks one layer there.
    const address = "lar://meme-shore/t.witness.npc/inventory";
    expect(tokens).toContain(tokens[0] === "put" ? `title=${address}` : address);
    expect(containerArgs(parsed, tokens[0]!, "read", address)).toEqual({ bag: shared });
    expect(tokens.some((token) => token.startsWith("recipe="))).toBe(false);
  }
});
