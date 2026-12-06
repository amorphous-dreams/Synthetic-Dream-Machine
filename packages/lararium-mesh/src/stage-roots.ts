/**
 * stage-roots: the ONE place that names the memory stage's roots (operator ruling 2026-12-05,
 * lar:///ha.ka.ba/memory/rulings/kahua-names-a-layer: `kahua` names a layer, never a title path).
 *
 * Writes land under `STAGE_ROOT`. The prior era's records keep their `lar:///ha.ka.ba/kahua/memory/` titles and stay
 * readable: every reader that scans the stage reads both roots (`STAGE_READ_ROOTS`), and the prefix segregates the
 * old era so an o-takiage dry run reads with confidence. Every write site derives from `STAGE_ROOT`; no site spells the
 * root again.
 *
 * Class words keep their names under the new root (`stream/`, `seat/`, `state/`, `aftermath/`, `lane-head/`, `touch/`).
 * One class changes place: a forge lane's work mandate lands at `FORGE_BRANCH` (`memory/forge/<slug>`), and the old
 * `work/<slug>` titles keep reading.
 *
 * Meme: lar:///ha.ka.ba/memory/rulings/kahua-names-a-layer
 */

/** Where every new record lands: the memory stage's root. */
export const STAGE_ROOT = "lar:///ha.ka.ba/memory/";
/** The prior era's root: read, never written. */
export const OLD_STAGE_ROOT = "lar:///ha.ka.ba/kahua/memory/";
/** Every root a reader scans, the new root first. */
export const STAGE_READ_ROOTS: readonly string[] = [STAGE_ROOT, OLD_STAGE_ROOT];
/** The branch a forge lane's work mandate lands under (the prior era held it at `work/`). */
export const FORGE_BRANCH = `${STAGE_ROOT}forge/`;
/** The prior era's work class prefix, read only. */
export const OLD_WORK_CLASS = `${OLD_STAGE_ROOT}work/`;

/** The root a title stands under, or null where it stands outside the stage. */
export function stageRootOf(title: string): string | null {
  return STAGE_READ_ROOTS.find((root) => title.startsWith(root)) ?? null;
}

/** True where a title stands in the stage under either root. */
export const isStageTitle = (title: string): boolean => stageRootOf(title) !== null;

/** A title's path past its stage root (`stream/x`), or null where it stands outside the stage. */
export function stagePathOf(title: string): string | null {
  const root = stageRootOf(title);
  return root === null ? null : title.slice(root.length);
}

/** The title a NEW record lands at: the new root and the path. */
export const stageTitleOf = (path: string): string => `${STAGE_ROOT}${path}`;

/** True where a title starts with `class` + path under either root: `startsWithStage(t, "stream/")`. */
export const startsWithStage = (title: string, path: string): boolean => STAGE_READ_ROOTS.some((root) => title.startsWith(`${root}${path}`));

/** Every title a path reads as, one per root, the new root first. */
export const stageTitlesOf = (path: string): readonly string[] => STAGE_READ_ROOTS.map((root) => `${root}${path}`);

/** A TiddlyWiki filter run over a path's prefix under both roots: `[prefix[new/path]] [prefix[old/path]]`. */
export const stagePrefixFilter = (path: string): string => stageTitlesOf(path).map((t) => `[prefix[${t}]]`).join(" ");

/** A record read from either root: the new root's first, the prior era's after. */
export function getStaged<T>(get: (title: string) => T | undefined, path: string): T | undefined {
  for (const title of stageTitlesOf(path)) { const found = get(title); if (found !== undefined) return found; }
  return undefined;
}

/** The titles a prefix lists under both roots (a `titles(prefix)` reader), the new root's first. */
export const titlesStaged = (titles: (prefix: string) => string[], path: string): string[] => stageTitlesOf(path).flatMap((prefix) => titles(prefix));

/** The old-era twin of a title under the new root, or null where the title stands elsewhere. */
export const oldTwinOf = (title: string): string | null => (title.startsWith(STAGE_ROOT) ? `${OLD_STAGE_ROOT}${title.slice(STAGE_ROOT.length)}` : null);

/**
 * THE DUAL VIEW: a wiki-shaped reader (`get`, `titles`) that answers a new-root title from the prior era when the new root holds
 * nothing, and lists a new-root prefix across both roots. Writes (`put`, `remove`) pass through untouched, so they land where the
 * caller named, under the new root. A title listed from the prior root reads its path through `stagePathOf`.
 */
export function stageView<W extends { get(title: string): unknown; titles(prefix: string): string[] }>(wiki: W): W {
  return new Proxy(wiki, {
    get(target, key, receiver) {
      if (key === "get") return (title: string) => { const here = target.get(title); const twin = oldTwinOf(title); return here !== undefined || twin === null ? here : target.get(twin); };
      if (key === "titles") return (prefix: string) => { const twin = oldTwinOf(prefix); const here = target.titles(prefix); return twin === null ? here : [...here, ...target.titles(twin)]; };
      const value = Reflect.get(target, key, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
