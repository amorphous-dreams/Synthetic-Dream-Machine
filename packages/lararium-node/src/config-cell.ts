/**
 * config-cell — one config record the vessel last read from a wiki, through the one tiddler-get door.
 *
 * The cell answers `now()` at once and `refresh()` reads the record afresh on the named recipe, so the bagstack resolves
 * the answer: a live override where one stands, the plugin shadow beneath it otherwise. The act that consumes the setting
 * refreshes it; no timer re-reads. A wiki that cannot answer returns the reading to its default and the reading carries
 * the cause; no side path writes the cell.
 */

/** The one door ask: a verb and its arguments in, the verb's answer out (a refusal throws). */
export type ConfigAsk = (verb: string, args: Record<string, unknown>) => Promise<unknown>;

export interface ConfigCell<R> {
  /** The reading as last read (the default before any read). */
  now(): R;
  /** Read the wiki's record afresh and hold what it says. */
  refresh(): Promise<R>;
}

export interface ConfigCellSpec<R> {
  readonly title: string;
  /** The recipe whose bagstack resolves the record. */
  readonly recipe: string;
  /** The record's text in (undefined where none stands), the reading out; `unreadable` names a wiki that could not answer. */
  readonly read: (text: string | undefined, unreadable?: string) => R;
  /** Called where a refresh moved the reading. */
  readonly moved?: (next: R, held: R) => void;
  readonly same: (a: R, b: R) => boolean;
}

export function makeConfigCell<R>(ask: ConfigAsk, spec: ConfigCellSpec<R>): ConfigCell<R> {
  let held: R = spec.read(undefined);
  return {
    now: () => held,
    async refresh() {
      let next: R;
      try {
        const answer = await ask("tiddler-get", { recipe: spec.recipe, title: spec.title, aperture: "arc" }) as { tiddler?: { fields?: { text?: unknown } } | null } | null;
        const text = answer?.tiddler?.fields?.text;
        next = spec.read(typeof text === "string" ? text : undefined);
      } catch (e: unknown) {
        next = spec.read(undefined, `the ${spec.recipe} wiki's ${spec.title} did not read (${e instanceof Error ? e.message : String(e)}); the default stands`);
      }
      if (!spec.same(next, held)) spec.moved?.(next, held);
      held = next;
      return held;
    },
  };
}
