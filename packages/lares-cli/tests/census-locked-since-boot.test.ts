/**
 * census-locked-since-boot — a vessel that stood locked since it booted holds nothing by construction, and its census says so.
 *
 *   L1  locked, and the custody door names its key never opened in this life (`everOpened: false`): CLEAN, exit 0, one line
 *       naming why.
 *   L3  locked after its key opened in this life (`everOpened: true`), or a door too old to say: UNREAD, exit 2, the unlock
 *       cure; never assumed clean and never assumed lost.
 */
import { describe, test, expect, vi, afterEach } from "vitest";
import { LOCKED_SINCE_BOOT_CENSUS, VESSEL_LOCKED_CENSUS, cmdCensus, readCensus, type CensusLines } from "../src/commands/census.js";
import type { ParsedArgs } from "../src/parse-args.js";

const args = (json: boolean): ParsedArgs => ({ command: "vessel", positional: [], flags: { json } }) as unknown as ParsedArgs;
/** A locked hearth: its islands refuse `vessel-locked`, so the shore census answers nothing. */
const locked = (custody: Record<string, unknown>): CensusLines => ({
  socketPresent: () => true,
  custody: async () => ({ op: "census", standing: "hearth", locked: true, ...custody }),
  shore: async () => ({ carriers: [], unanswered: [{ part: "the disk projector", why: "vessel-locked: no act reads or writes its control document until `lares wear` opens it" }] }),
});
afterEach(() => { vi.restoreAllMocks(); });
function capture(): { out: string[]; err: string[] } {
  const out: string[] = [], err: string[] = [];
  vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => { out.push(a.join(" ")); });
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => { err.push(a.join(" ")); });
  return { out, err };
}

describe("RED the census over a vessel locked since it booted", () => {
  test("L1 never opened: clean, exit 0, and the line names why nothing stood at risk", async () => {
    expect(await readCensus(locked({ everOpened: false }))).toMatchObject({ clean: true, items: [], unanswered: [], lockedSinceBoot: true });
    const said = capture();
    expect(await cmdCensus(args(false), locked({ everOpened: false }))).toBe(0);
    expect(said.out).toEqual([LOCKED_SINCE_BOOT_CENSUS]);
    expect(LOCKED_SINCE_BOOT_CENSUS).toMatch(/^census: clean — the vessel stood locked since it booted/);
    expect(said.err.join("\n")).not.toMatch(/vessel locked: run/);
  });

  test("L1b the no-write reading needs no shore census", async () => {
    const lines = locked({ everOpened: false });
    const shore = vi.fn(async () => { throw new Error("shore must not be asked"); });
    expect(await readCensus({ ...lines, shore })).toMatchObject({ clean: true, lockedSinceBoot: true });
    expect(shore).not.toHaveBeenCalled();
  });

  test("L3 a key that opened in this life and shut again, or a door that names no `everOpened`, reads UNREAD: exit 2 and the unlock cure", async () => {
    for (const custody of [{ everOpened: true }, {}]) {
      const reading = await readCensus(locked(custody));
      expect(reading.clean).toBe(false);
      expect(reading.unanswered).toEqual([{ part: "the vessel", why: VESSEL_LOCKED_CENSUS }]);
      expect(await cmdCensus(args(true), locked(custody))).toBe(2);
    }
  });
});
