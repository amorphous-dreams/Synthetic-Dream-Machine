/**
 * house-config-read — one `$:/config/lares/…` setting, read where no wiki stands.
 *
 * A host verb or a boot step that runs before any wiki answers reads the setting's `.tid` in the house's config home
 * (`$LAR_ROOT/config/config-<slug>.tid`, a file a person edits by hand, which a re-founding keeps). An unnamed house root
 * refuses (`HouseRootUnnamed`): no home directory stands in. An absent file, or one whose `title:` names another tiddler,
 * leaves the shipped default standing.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HouseRootUnnamed, larConfigHome } from "./vessel-paths.js";
import { REACH_FACE_TITLE, configFileName, configValue, type ConfigReading } from "@lararium/mesh/config-defaults";
import { parseTidCarrier } from "./temp-layer.js";

export function readHouseConfig(title: string, configHome: () => string = larConfigHome): ConfigReading {
  const at = join(configHome(), configFileName(title));
  let bytes: string;
  try { bytes = readFileSync(at, "utf8"); } catch (e: unknown) {
    return (e as NodeJS.ErrnoException).code === "ENOENT" ? configValue(title, undefined) : configValue(title, undefined, `${at} did not read (${(e as Error).message}); the default stands`);
  }
  const fields = parseTidCarrier(bytes);
  if (fields === null || fields.title !== title) return configValue(title, undefined, `${at} holds no ${title} tiddler; the default stands`);
  return configValue(title, fields["text"]);
}

/** One text setting, trimmed; null where it stands unset, or where no house root names a config home. */
export function houseSetting(title: string, configHome?: () => string): string | null {
  try { return readHouseConfig(title, configHome).text || null; }
  catch (err: unknown) { if (err instanceof HouseRootUnnamed) return null; throw err; }
}

/** The origin a browser or a peer reaches this vessel by: the house's setting, else the address whoever started it mapped. */
export const declaredReachFace = (configHome?: () => string): string | null =>
  houseSetting(REACH_FACE_TITLE, configHome) ?? (process.env["LAR_PUBLIC_URL"]?.trim() || null);
