/**
 * host-house — the one reading of the house root for a tool that runs on the host.
 *
 * Inside a vessel, a suite or a rehearsal, `LAR_ROOT` names the house. A host shell carries none: there the house stands
 * where the host shim (tools/lares-container.sh) reads it, `LARES_HOUSE` from the environment, else the last plain
 * `LARES_HOUSE=` line of the operator's surface env file (`$HOME/.lares/lares-surface.env`), an absolute path. This module
 * reads by that same law and adds none: no home directory stands in for a house, and where `HOME` names nothing no file
 * reads. A caller that needs a house refuses by name on `null` (`HouseRootUnnamed`, tools/house-config.mjs).
 */
import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

/** The surface env file `HOME` names, or null where `HOME` names nothing. */
export function surfaceEnvFile(env = process.env) {
  const home = typeof env.HOME === 'string' ? env.HOME.trim() : '';
  return home === '' ? null : join(home, '.lares', 'lares-surface.env');
}

/** The value one name carries: the environment first, else the surface env file's last plain KEY=VALUE line (as the shim reads). */
export function surfaceValue(name, env = process.env) {
  const set = typeof env[name] === 'string' ? env[name].trim() : '';
  if (set !== '') return set;
  const file = surfaceEnvFile(env);
  if (file === null) return '';
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { return ''; }
  let last = '';
  for (const line of text.split('\n')) {
    const m = new RegExp(`^\\s*${name}=(.*)$`).exec(line);
    if (m) last = m[1].trim();
  }
  return last;
}

/**
 * The house root this process acts under: `LAR_ROOT` where one stands named, else the host house the shim would bind
 * (`LARES_HOUSE`). Null where neither names one. A `LARES_HOUSE` that reads relative refuses by name, as the shim refuses it.
 */
export function hostHouseRoot(env = process.env) {
  const lar = typeof env.LAR_ROOT === 'string' ? env.LAR_ROOT.trim() : '';
  if (lar !== '') return lar;
  const house = surfaceValue('LARES_HOUSE', env);
  if (house === '') return null;
  if (!isAbsolute(house)) throw new Error(`LARES_HOUSE (${house}) reads relative — name the host house root by an absolute path`);
  return house;
}
