/**
 * house-config — one `$:/config/lares/…` setting, read by a tool that runs with no house standing.
 *
 * The shipped default comes from the shadow `.tid` the plugin build writes into the house skin
 * (packages/lararium-tw5/tiddlers-lararium/config-<slug>.tid, from `CONFIG_DEFAULTS` in @lararium/mesh), so a tool and a
 * wiki read one source. An override rests in the house's config home, `$LAR_ROOT/config/config-<slug>.tid`: a `.tid` a
 * person edits by hand, which a re-founding keeps. `readHouseConfig` refuses an unnamed house root (`HouseRootUnnamed`);
 * no home directory stands in. `houseConfigOrShipped` serves the forge's own bounds: where the environment names no house
 * at all, no house configures them and the shipped default stands.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PREFIX = '$:/config/lares/';
const SHADOWS = join(dirname(fileURLToPath(import.meta.url)), '..', 'packages', 'lararium-tw5', 'tiddlers-lararium');

export class HouseRootUnnamed extends Error {
  name = 'HouseRootUnnamed';
  constructor() { super('LAR_ROOT names no house root — set LAR_ROOT to the house root (the container sets /lar); no home directory stands in for it'); }
}

/** The file a setting rests in: `config-<path joined by ->.tid`. */
export function configFileName(title) {
  if (!title.startsWith(PREFIX)) throw new Error(`[config] ${title} stands outside ${PREFIX}`);
  return `config-${title.slice(PREFIX.length).replace(/\//g, '-')}.tid`;
}

/** One `.tid`'s title and trimmed text; null for bytes that name no title. */
export function parseTid(bytes) {
  const text = String(bytes).replace(/\r\n/g, '\n');
  const at = text.indexOf('\n\n');
  const head = at < 0 ? text : text.slice(0, at);
  const title = /^title:[ \t]*(.*)$/m.exec(head)?.[1]?.trim();
  return title ? { title, text: (at < 0 ? '' : text.slice(at + 2)).trim() } : null;
}

/** The shipped default's text, off the tracked shadow source. */
export function shippedConfig(title, shadows = SHADOWS) {
  const tid = parseTid(readFileSync(join(shadows, configFileName(title)), 'utf8'));
  if (tid === null || tid.title !== title) throw new Error(`[config] the shipped shadow ${configFileName(title)} holds no ${title} tiddler`);
  return tid.text;
}

const rootOf = (env) => (typeof env.LAR_ROOT === 'string' && env.LAR_ROOT.trim() !== '' ? env.LAR_ROOT : null);

/** The standing text of one setting and where it came from (`live` from the config home, else `default`). */
export function readHouseConfig(title, env = process.env, shadows = SHADOWS) {
  const root = rootOf(env);
  if (root === null) throw new HouseRootUnnamed();
  const shipped = shippedConfig(title, shadows);
  const at = join(root, 'config', configFileName(title));
  let bytes;
  try { bytes = readFileSync(at, 'utf8'); } catch (e) {
    if (e.code === 'ENOENT') return { text: shipped, source: 'default', note: null };
    return { text: shipped, source: 'default', note: `${at} did not read (${e.message}); the default stands` };
  }
  const tid = parseTid(bytes);
  if (tid === null || tid.title !== title) return { text: shipped, source: 'default', note: `${at} holds no ${title} tiddler; the default stands` };
  return tid.text === '' || tid.text === shipped ? { text: shipped, source: 'default', note: null } : { text: tid.text, source: 'live', note: null };
}

/** A forge bound: the named house's setting, or the shipped default where the environment names no house. */
export function houseConfigOrShipped(title, env = process.env, shadows = SHADOWS) {
  return rootOf(env) === null ? { text: shippedConfig(title, shadows), source: 'default', note: null } : readHouseConfig(title, env, shadows);
}

/** A non-negative number off a reading; text that names none refuses by the setting's title. */
export function configNumber(title, reading) {
  const value = Number(reading.text);
  if (reading.text === '' || !Number.isFinite(value) || value < 0) throw new Error(`${title} must read a non-negative number; got "${reading.text}"`);
  return value;
}
