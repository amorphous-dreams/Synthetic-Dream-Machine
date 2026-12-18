/**
 * config-defaults — the house's `$:/config/lares/…` settings: one table of shipped defaults, one pure reader.
 *
 * A setting rides a tiddler. The plugin build writes each entry's default into the house skin as a shadow
 * (`config-<slug>.tid`), so a wiki with no override answers the shipped text and a deleted override lets the shadow
 * answer again. Every reader takes the tiddler's text and hands it to {@link configValue}: a wiki VM hands it
 * `wiki.getTiddlerText(title)`, the vessel hands it a `tiddler-get` answer (`makeConfigCell`), and a host tool with no
 * house standing hands it the body of `$LAR_ROOT/config/<slug>.tid` (`readHouseConfig`). Blank or absent text leaves the
 * default standing; text the entry's kind cannot read falls to the default and the note names the title.
 *
 * Imports nothing: the plugin build and every vessel read it.
 */

/** How an entry's text reads: one whole non-negative number, one non-negative number, a list of words, or text verbatim. */
export type ConfigKind = "whole" | "number" | "list" | "text";

export interface ConfigDefault {
  /** The shipped text; empty where the setting ships unset. */
  readonly text: string;
  readonly kind: ConfigKind;
}

const PREFIX = "$:/config/lares/";

export const PERSONA_SLOTS_TITLE = "$:/config/lares/persona/slots";
export const CARRIAGE_RADIUS_TITLE = "$:/config/lares/carriage/radius";
export const SIBLING_HERMS_TITLE = "$:/config/lares/mesh/sibling-herms";
export const BROKER_MAX_GB_TITLE = "$:/config/lares/forge/broker-max-gb";
export const DISK_MIN_C_GB_TITLE = "$:/config/lares/disk/min-c-gb";
export const DISK_MIN_ROOT_GB_TITLE = "$:/config/lares/disk/min-root-gb";
export const DISK_MAX_SPIRITS_TITLE = "$:/config/lares/disk/max-spirits";
export const DISK_MAX_CODEX_TITLE = "$:/config/lares/disk/max-codex";
export const MEMORY_PREWARM_TITLE = "$:/config/lares/sensorium/memory-prewarm";
export const TALOS_ERA_TITLE = "$:/config/lares/talos/era";
export const TRUNK_TITLE = "$:/config/lares/trunk";
/** The trunk the house ships: every work branch cuts from it and lands on it where no tiddler names another. */
export const TRUNK_DEFAULT = "develop";

/** Every setting the house ships, by title. */
export const CONFIG_DEFAULTS: Readonly<Record<string, ConfigDefault>> = {
  // How many faces this vessel carries; unset leaves the vessel class's own ceiling standing.
  [PERSONA_SLOTS_TITLE]: { text: "", kind: "whole" },
  // The carriage standing radius a node takes on the routing chart.
  [CARRIAGE_RADIUS_TITLE]: { text: "1", kind: "whole" },
  // The herms a face's sibling channel stands over, one per line; empty stands no sibling channel.
  [SIBLING_HERMS_TITLE]: { text: "", kind: "list" },
  // The forge's bounds: the broker root's size, the disk floors beneath the house, the lane and Codex worktree caps.
  [BROKER_MAX_GB_TITLE]: { text: "10", kind: "number" },
  [DISK_MIN_C_GB_TITLE]: { text: "35", kind: "number" },
  [DISK_MIN_ROOT_GB_TITLE]: { text: "40", kind: "number" },
  [DISK_MAX_SPIRITS_TITLE]: { text: "10", kind: "number" },
  [DISK_MAX_CODEX_TITLE]: { text: "12", kind: "number" },
  // Whether the vessel warms the memory sensorium's mempalace holder at boot: `on` warms it, anything else leaves it
  // cold until a first recall asks. Ships off while the sensorium stands deferred; the operator relights it here.
  [MEMORY_PREWARM_TITLE]: { text: "off", kind: "text" },
  // The era Talos's flow reads (lar:///ha.ka.ba/shrine/sprite/talos#/kulana): the house always catfoods, and the era names how
  // far the harnesses stand trusted. `alpha` readies a small-tier run, lands on the build, the bake and genesis parity, and
  // CI judges the pushed trunk after (fix forward); `beta` readies only a whole-tier run and lands a head only on CI's verdict
  // at that head. The bench gate's default tier, the talos pass's readiness and the land hand's gate all read it.
  [TALOS_ERA_TITLE]: { text: "alpha", kind: "text" },
  // The trunk every work branch cuts from and lands on (the operator, 2026-12-18): the bench gate merges it in, the land hand
  // pushes to it, Vulcan raises off it and the forge cuts benches from it. A wiki resolving its own override names its own
  // repo's trunk: a forge repo's wiki sets its tiddler, the house's config home sets the host tools'.
  [TRUNK_TITLE]: { text: TRUNK_DEFAULT, kind: "text" },
};

/** The file an entry rests in, as a plugin shadow source and under `$LAR_ROOT/config/`: `config-<path joined by ->.tid`. */
export function configFileName(title: string): string {
  if (!title.startsWith(PREFIX)) throw new Error(`[config] ${title} stands outside ${PREFIX}`);
  return `config-${title.slice(PREFIX.length).replace(/\//g, "-")}.tid`;
}

/** Where a reading came from: a live record (an override in the layer the reader resolves), or the shipped default. */
export type ConfigSource = "live" | "default";

export interface ConfigReading {
  /** The standing text, trimmed. */
  readonly text: string;
  readonly source: ConfigSource;
  /** Why the default stands where a record could not set it; null where the record set it or named nothing. */
  readonly note: string | null;
}

const reads = (kind: ConfigKind, text: string): boolean => {
  if (kind === "whole") return /^\d+$/.test(text) && Number.isSafeInteger(Number(text));
  if (kind === "number") return /^\d+(\.\d+)?$/.test(text);
  return true;
};

/**
 * Read one setting from its tiddler's text. `unreadable` names a source that could not answer (the cause, in words):
 * the default stands and the note carries that cause.
 */
export function configValue(title: string, text: string | undefined | null, unreadable?: string): ConfigReading {
  const entry = CONFIG_DEFAULTS[title];
  if (entry === undefined) throw new Error(`[config] ${title} names no shipped setting`);
  if (unreadable !== undefined) return { text: entry.text, source: "default", note: unreadable };
  const live = (text ?? "").trim();
  if (live === "" || live === entry.text) return { text: entry.text, source: "default", note: null };
  if (!reads(entry.kind, live)) {
    return { text: entry.text, source: "default", note: `${title} reads "${live}", which names no ${entry.kind === "whole" ? "whole number" : "number"}; the default stands` };
  }
  return { text: live, source: "live", note: null };
}

/** A numeric setting's standing number; undefined where the setting stands unset. */
export function configNumber(reading: ConfigReading): number | undefined {
  return reading.text === "" ? undefined : Number(reading.text);
}

/** A list setting's words: lines and commas both part them. */
export function configList(reading: ConfigReading): string[] {
  return reading.text.split(/[\n,]/).map((w) => w.trim()).filter((w) => w.length > 0);
}

/** A switch setting's standing answer: `on` alone lights it. */
export function configOn(reading: ConfigReading): boolean {
  return reading.text.toLowerCase() === "on";
}

/** The two eras Talos's flow reads. */
export const TALOS_ERAS = ["alpha", "beta"] as const;
export type TalosEra = (typeof TALOS_ERAS)[number];

/** The era a reading names: `beta` alone (any case) flips it; every other word leaves the shipped `alpha` standing. */
export function talosEra(reading: ConfigReading): TalosEra {
  return reading.text.trim().toLowerCase() === "beta" ? "beta" : "alpha";
}

/** The trunk a reading names: its first line, trimmed (a branch name carries no space); blank leaves the shipped `develop`. */
export function trunkName(reading: ConfigReading): string {
  return reading.text.split("\n")[0]!.trim() || TRUNK_DEFAULT;
}

/** The `.tid` bytes an entry's shadow source carries. */
export function configShadowBody(title: string): string {
  const entry = CONFIG_DEFAULTS[title];
  if (entry === undefined) throw new Error(`[config] ${title} names no shipped setting`);
  return entry.text.length > 0
    ? `title: ${title}\ntype: text/vnd.tiddlywiki\n\n${entry.text}\n`
    : `title: ${title}\ntype: text/vnd.tiddlywiki\n`;
}
