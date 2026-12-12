/**
 * live-config — one house setting that follows its wiki once the wiki stands.
 *
 * Before any wiki stands, a vessel reads a setting from the house's config home (`readHouseConfig`): the BOOT reading. Once
 * the wiki that carries the setting stands, a change of that title in the wiki wakes one read through the tiddler-get door
 * ({@link makeConfigCell}), and the bagstack resolves it. The wiki's reading rules where it holds a live record; where the
 * wiki answers its shipped shadow alone (or cannot answer), the boot reading stands. Reads run one at a time: a change that
 * lands while one runs owes exactly one more. No timer re-reads; the change event alone wakes it.
 */
import type { ConfigReading } from "@lararium/mesh/config-defaults";
import type { ConfigCell } from "./config-cell.js";

export interface LiveConfig<V> {
  /** The standing value: the wiki's live record where one stands, else the boot reading. */
  now(): V;
  /** The wiki changed this setting's title (or just stood): owe one fresh read. */
  wake(): void;
  /** The drain's rest: resolves once no read waits and none runs. */
  settled(): Promise<void>;
}

export interface LiveConfigSpec<V> {
  /** The cell that reads the wiki's record through the door. */
  readonly cell: ConfigCell<ConfigReading>;
  /** The reading taken from the config home before any wiki stood. */
  readonly boot: ConfigReading;
  readonly value: (reading: ConfigReading) => V;
  readonly same: (a: V, b: V) => boolean;
  /** Called where a read moved the standing value; a throw or rejection leaves the value moved and says why. */
  readonly moved?: (next: V, held: V) => void | Promise<void>;
  readonly log?: (line: string) => void;
}

export function makeLiveConfig<V>(spec: LiveConfigSpec<V>): LiveConfig<V> {
  const log = spec.log ?? ((line: string) => console.log(line));
  let held: V = spec.value(spec.boot);
  let owed = false;
  let draining: Promise<void> | null = null;
  const read = async (): Promise<void> => {
    const wiki = await spec.cell.refresh();
    if (wiki.note !== null) log(`[config] ${wiki.note}`);
    const next = spec.value(wiki.source === "live" ? wiki : spec.boot);
    if (spec.same(next, held)) return;
    const before = held;
    held = next;
    try { await spec.moved?.(next, before); }
    catch (e: unknown) { log(`[config] a moved setting did not take: ${e instanceof Error ? e.message : String(e)}`); }
  };
  return {
    now: () => held,
    wake() {
      owed = true;
      if (draining) return;
      draining = (async () => {
        while (owed) { owed = false; await read(); }
        draining = null;
      })();
    },
    async settled() { while (draining) await draining; },
  };
}
