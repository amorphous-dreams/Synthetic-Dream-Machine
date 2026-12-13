/**
 * fewer-front-doors — the UX collapse's second fold.
 *
 * The operator's front door holds no entry for these spellings; the door that owns each island answers instead (`watch` stands as
 * a call verb, a filter subscription):
 *
 *   receipt · cancel   -> vessel request <id> [cancel=true]
 *   draft              -> lares lar:///carriage.draft.pulls uri=<uri>
 *   raise sign         -> persona raise-sign <challenge-json>
 *   wing-of · test-quine -> out of the front door (tools/wing-of.mjs; `pnpm --filter @lararium/node test:quine`)
 *
 * An old spelling meets the plain unknown-command refusal, which names `lares help`. Each seat holds: `cancel=true` stays an
 * explicit param, `persona raise-sign` signs under the persona door's own `signs` seat.
 */
import { describe, test, expect, vi, afterEach } from "vitest";
import { dispatch, COMMANDS } from "../src/bin/lares.js";

async function run(argv: string[]): Promise<{ code: number; out: string; err: string }> {
  const out: string[] = []; const err: string[] = [];
  const lo = vi.spyOn(console, "log").mockImplementation((...a) => { out.push(a.map(String).join(" ")); });
  const le = vi.spyOn(console, "error").mockImplementation((...a) => { err.push(a.map(String).join(" ")); });
  try { const code = await dispatch(argv); return { code, out: out.join("\n"), err: err.join("\n") }; }
  finally { lo.mockRestore(); le.mockRestore(); }
}
afterEach(() => vi.restoreAllMocks());

/** The spellings outside the front door: each meets the plain unknown-command refusal. */
const FOLDED: readonly string[] = ["receipt", "cancel", "draft", "raise", "wing-of", "test-quine", "act", "promote"];

describe("fewer front doors", () => {
  test("★ a spelling outside the front door meets the plain unknown-command refusal, naming `lares help` ★", async () => {
    const names = COMMANDS.map((c) => c.name);
    for (const old of FOLDED) {
      expect(names, old).not.toContain(old);
      const r = await run([old]);
      expect(r.code, old).toBe(2);
      expect(r.err, old).toContain(`lares: unknown command "${old}".  Run \`lares help\` for the list.`);
    }
  });

  // THE COUNT PINS THE FRONT DOOR, so a new top-level verb lands as a named choice, never a drift. 44 after the fold; 45 with
  // `spirit` (a spirit's record by its pet name: om · ah · hum · hoʻoili · residue · otakiage). Its acts ride the `tiddler`
  // door's daemon verbs beneath, yet it carries a lifecycle that door never reads (the card's lease and epoch, slot budgets,
  // the ash ledger), and `sense`/`sensorium` read captured conversation, not a spirit's card; so it stands its own entry. 48 with the
  // call shape (comms-ux-enacts landing 8): `tiddler` burned and the four call verbs `get` · `put` · `delete` · `rename` stand. 47 when
  // landing 9 folds the `act` door into the one call; 48 with `msg` (landing 14): one entry lands in its stream; 49 with `watch`
  // (landing 16): a call verb whose line holds its calls in a loop, one has line per change. 50 with `floor`, which seats
  // resource-governed commands through the house's floor door. 51 with `memory` (the Aftermath cast); 50 again once o-takiage
  // burns by scope and `memory` burns. 51 with `found` at the root (REFOUND step 5): it arrives as `vessel found` and
  // `vessel rite founding` leave, one spelling at the shim and inside the keeper; 49 with `export` and `import` burned (the keep pushes each owner tree, and a restore clones it); 48 once the floor burns `ingest`.
  test("the front door holds 49 top-level verbs: `spirit`, `floor` and `found` named past the fold, the call verbs in `tiddler`'s place", () => {
    const names = COMMANDS.map((c) => c.name);
    expect(names).toContain("spirit");
    expect(names).toEqual(expect.arrayContaining(["get", "put", "delete", "rename", "msg", "watch", "floor", "found"]));
    expect(names).not.toContain("tiddler");
    expect(names).not.toContain("memory");
    expect(names).not.toEqual(expect.arrayContaining(["export"]));
    expect(names).not.toEqual(expect.arrayContaining(["import"]));
    expect(COMMANDS.length).toBe(49);
  });

  test("★ the signing seats stay: vessel and persona sign, and ingest keeps its own seat ★", () => {
    const entry = (n: string) => COMMANDS.find((c) => c.name === n)!;
    expect(entry("vessel").signs).toBe(true);
    expect(entry("persona").signs).toBe(true);
    expect(entry("ingest").signs).not.toBe(true);
  });


  test("vessel request names its usage and exits 2 with no id", async () => {
    const r = await run(["vessel", "request", "json=false"]);
    expect(r.code).toBe(2);
    expect(r.err).toContain("usage: lares vessel request <requestId>");
    const c = await run(["vessel", "request", "cancel=true", "json=false"]);
    expect(c.code).toBe(2);
    expect(c.err).toContain("usage: lares vessel request <requestId> cancel=true");
  });


  test("an address rides the call door: a dash flag beside it refuses `dash-flag-refused`, naming the address's help", async () => {
    const r = await run(["lar:///carriage.draft.pulls", "--draft"]);
    expect(r.code).toBe(2);
    expect(r.err).toContain("dash-flag-refused: dash flags refused; params ride as name=value (lares help lar:///carriage.draft.pulls)");
  });


});
