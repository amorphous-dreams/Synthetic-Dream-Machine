/**
 * weave-value — WHAT TWO HANDS' VERSIONS OF ONE JSON VALUE MAKE TOGETHER, read from the value both began with.
 *
 * A value one hand alone moved takes that hand's words. Two objects meet key by key, at every depth. Two lists take each hand's new
 * items and let go what either let go; a list both hands rewrote at one item stands apart. So does a value both moved two ways, and one
 * that a hand let go while the other wrote it: `WOVEN_APART` says a person settles it, never this.
 *
 * DAM: no clock, no state, no engine. The caller orders the two sides, so every device answers the same.
 */
import { canonicalJson, isContainer } from "../field-form-structure.js";

/** No one value holds what both hands said. */
export const WOVEN_APART: unique symbol = Symbol("woven-apart");

const same = (a: unknown, b: unknown): boolean => a === undefined || b === undefined ? a === b : canonicalJson(a) === canonicalJson(b);
const isMap = (value: unknown): value is Record<string, unknown> => isContainer(value) && !Array.isArray(value);
const own = (map: Record<string, unknown>, key: string): unknown => Object.hasOwn(map, key) ? map[key] : undefined;

/** The items `list` holds beyond `other`, a doubled item counted each time. */
function beyond(list: readonly unknown[], other: readonly unknown[]): unknown[] {
  const left = other.map(canonicalJson);
  return list.filter((item) => { const at = left.indexOf(canonicalJson(item)); if (at < 0) return true; left.splice(at, 1); return false; });
}

function weaveLists(began: readonly unknown[], ours: readonly unknown[], theirs: readonly unknown[]): unknown {
  const oursLet = beyond(began, ours), theirsLet = beyond(began, theirs), oursNew = beyond(ours, began);
  const bothLet = beyond(oursLet, beyond(oursLet, theirsLet));
  if (bothLet.length > 0 && oursNew.length > 0 && beyond(theirs, began).length > 0) return WOVEN_APART;
  const woven = beyond(theirs, beyond(oursLet, theirsLet));
  // Each new item of ours follows the item it followed on our side.
  let after = -1;
  const fresh = oursNew.map(canonicalJson);
  for (const item of ours) {
    const said = canonicalJson(item), isNew = fresh.indexOf(said);
    if (isNew < 0) { const at = woven.findIndex((held, place) => place > after && canonicalJson(held) === said); if (at >= 0) after = at; continue; }
    fresh.splice(isNew, 1);
    woven.splice(++after, 0, item);
  }
  return woven;
}

export function weaveValue(began: unknown, ours: unknown, theirs: unknown): unknown {
  if (same(ours, theirs) || same(began, ours)) return theirs;
  if (same(began, theirs)) return ours;
  if (Array.isArray(ours) && Array.isArray(theirs)) return weaveLists(Array.isArray(began) ? began : [], ours, theirs);
  if (!isMap(ours) || !isMap(theirs)) return WOVEN_APART;
  const from = isMap(began) ? began : {}, out: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(theirs), ...Object.keys(ours)])) {
    const value = weaveValue(own(from, key), own(ours, key), own(theirs, key));
    if (value === WOVEN_APART) return WOVEN_APART;
    if (value !== undefined) out[key] = value;
  }
  return out;
}
