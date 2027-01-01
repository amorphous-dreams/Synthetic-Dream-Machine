/**
 * ONE SEAT, MANY LINES (@lararium/mesh config-defaults `FORGE_LINES`): the forge keeps one mirror and one lock per (forge, repo),
 * and each line under that seat names a second trunk. Every hand that asks "where does this head land" or "has it landed" asks here.
 */
import { FORGE_LINES, forgeLinePrefix, forgeRepoTitle, sameSeat, seatUnder } from '../packages/lararium-mesh/src/config-defaults.ts';
import { forgeLayers, forgeRecord, houseTitles } from './forge-config.mjs';

/** A seat's line entries: those the tree ships and those the forge wiki holds, each `{ line, trunk }`; a blank trunk rests its line. */
export async function readForgeLines(at, { read = forgeRecord, titles = houseTitles } = {}) {
  const prefix = forgeLinePrefix(at);
  const shipped = FORGE_LINES.filter((e) => sameSeat(seatUnder(e), seatUnder(at))).map((e) => forgeRepoTitle(e));
  const held = (await titles(`[all[tiddlers]prefix[${prefix}]]`)).filter((t) => t.startsWith(prefix));
  const out = [];
  for (const title of [...new Set([...shipped, ...held])].sort()) {
    const fields = await forgeLayers(title, read);
    const trunk = String(fields?.trunk ?? '').split('\n')[0].trim();
    if (trunk) out.push({ line: title.slice(prefix.length), trunk });
  }
  return out;
}

/** The line of this name, or a refusal by name listing those that stand. */
export function lineNamed(lines, name) {
  const found = lines.find((l) => l.line === name);
  if (!found) throw new Error(`forge-line-unnamed: no line ${name} stands under this seat (${lines.map((l) => l.line).join(' ') || 'none'})`);
  return found;
}

/**
 * THE LINE A HEAD RIDES, read off its history: the line whose trunk's own commits (its first-parent chain past the seat's trunk) the
 * head holds, the one it holds most of where several do; null where it holds none, so it rides the seat's trunk. A bench merged into
 * a line enters that chain as a second parent, so its own head still reads as the seat trunk's. Once the seat's trunk takes a line
 * whole, no commit of the line stands past it, and each head reads as the trunk's again. A LINE STARTS WITH A COMMIT OF ITS OWN: one
 * that still names a commit of the seat's trunk claims no head, and neither does a line with no trunk here. A read that FAILS throws,
 * since a guess of "the seat's trunk" would land a whole line there. `git(args)` -> stdout over the repo.
 */
export async function lineOf(git, rev, { trunk, lines }) {
  let best = null;
  for (const line of lines) {
    const ref = `refs/remotes/origin/${line.trunk}`;
    if (words(await git(['for-each-ref', '--format=%(objectname)', ref])).length === 0) continue;
    const chain = new Set(words(await git(['rev-list', '--first-parent', ref, `^refs/remotes/origin/${trunk}`])));
    if (chain.size === 0) continue;
    const own = words(await git(['rev-list', rev, `^refs/remotes/origin/${trunk}`]));
    const count = own.filter((sha) => chain.has(sha)).length;
    if (count > (best?.count ?? 0)) best = { line, count };
  }
  return best?.line ?? null;
}
const words = (out) => String(out).split('\n').map((l) => l.trim()).filter(Boolean);

/** Each mirror's seats: the seat itself, then one per line it keeps, so a keeper of trunks hears every trunk. */
export const landingsOf = (mirrors, lines = readForgeLines) => async () => {
  const out = [];
  for (const m of await mirrors()) {
    out.push(m);
    for (const { line } of await lines(m.at)) out.push({ ...m, at: { ...m.at, line } });
  }
  return out;
};
