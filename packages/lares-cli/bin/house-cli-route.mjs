// THE BENCH SPEAKS THE HOUSE'S DOORS (lar:///ha.ka.ba/kahua/memory/work/raise-follows, act 2): a bench that seats a house CLI
// (`<bench>/.lares/house-cli`, written by tools/house-cli.mjs at the house's served revision) hands each call to that CLI, so
// a CLI built from a newer develop never speaks a door the house lacks. Plain JS beside the committed bin: it runs before
// the dist loads.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export const HOUSE_CLI_ENV = "LARES_HOUSE_CLI";

/** The house CLI bin a call from `cwd` should run, or null where this bin answers (no seat, the same bin, a routed call). */
export function houseCliRoute({ cwd, self, env }) {
  // a routed call never routes again
  if ((env[HOUSE_CLI_ENV] ?? "").trim() !== "") return null;
  let dir = resolve(cwd);
  for (;;) {
    const seat = join(dir, ".lares", "house-cli");
    if (existsSync(seat)) {
      let bin;
      try { bin = readFileSync(seat, "utf8").split("\n")[0].trim(); } catch { return null; }
      if (!bin.startsWith("/") || resolve(bin) === resolve(self) || !existsSync(bin)) return null;
      return bin;
    }
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}
