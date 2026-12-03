/**
 * `lares spirit migrate [dry=true]` — THE ONE-SHOT MOVE OF EVERY OLD-ROOT SHRINE TO THE ONE ROOT
 * (lar:///ha.ka.ba/kahua/memory/work/spirit-lenses, step 1).
 *
 * A shrine stood under `kahua/memory/spirit/<pet>` or `kahua/memory/familiar/<pet>` before the one root
 * (`lar:///ha.ka.ba/shrine/spirit/<pet>`) took every spirit. This act walks each old root that holds slots (a handback record holds
 * none, a plain note under `familiar/` holds none), renames it through the rename door (the root takes its slots along, bytes
 * kept), then deletes the forwarder the rename leaves at the source title, so no source title answers after the act. A target already
 * standing skips its root and names it; the act repeats safely until it moves nothing.
 *
 * The door seam arrives as an argument, so the suite drives the walk without a wiki.
 */
import { MEMORY_PREFIX, PET_NAME, SPIRIT_RECIPE } from "@lararium/mesh/spirit-shrine";
import { spiritOf } from "@lararium/mesh/spirit-stack";

/** One door call the act makes: the verb and its args; the answer rides back as the door's output. */
export type MigrateDoor = (verb: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;

/** The roots a shrine may still stand under before the move. */
export const OLD_ROOTS = [`${MEMORY_PREFIX}spirit/`, `${MEMORY_PREFIX}familiar/`] as const;

/** What the act answers: each root moved, each skipped with its reason, and the forwarders it cleared. */
export interface Migration {
  readonly moved: ReadonlyArray<{ readonly from: string; readonly to: string }>;
  readonly skipped: ReadonlyArray<{ readonly from: string; readonly why: string }>;
  readonly cleared: number;
  readonly dry: boolean;
}

async function titlesUnder(door: MigrateDoor, prefix: string): Promise<string[]> {
  const out: string[] = [];
  let after: string | null = null;
  for (let page = 0; page < 200; page++) {
    const answer: Record<string, unknown> = await door("wiki-filter", { recipe: SPIRIT_RECIPE, filter: `[prefix[${prefix}]]`, ...(after !== null ? { after } : {}) });
    if (Array.isArray(answer["titles"])) out.push(...(answer["titles"] as unknown[]).map(String));
    const next = answer["next"];
    if (typeof next !== "string" || next === "") break;
    after = next;
  }
  return out;
}

/** Every old root that holds slots, in order: a title with `#` names its root; a handback record names none. */
export async function oldShrineRoots(door: MigrateDoor): Promise<string[]> {
  const roots = new Set<string>();
  for (const prefix of OLD_ROOTS) {
    for (const title of await titlesUnder(door, prefix)) {
      const at = title.indexOf("#");
      if (at < 0) continue;
      const root = title.slice(0, at);
      const pet = root.slice(prefix.length);
      if (pet.includes("-handback-") || !PET_NAME.test(pet)) continue;
      roots.add(root);
    }
  }
  return [...roots].sort();
}

export async function migrateShrines(door: MigrateDoor, dry: boolean): Promise<Migration> {
  const moved: Array<{ from: string; to: string }> = [];
  const skipped: Array<{ from: string; why: string }> = [];
  let cleared = 0;
  for (const from of await oldShrineRoots(door)) {
    const pet = from.slice(from.lastIndexOf("/") + 1);
    const to = spiritOf(pet);
    const standing = await door("tiddler-get", { recipe: SPIRIT_RECIPE, title: to });
    const held = standing["tiddler"];
    if (held !== null && held !== undefined) { skipped.push({ from, why: `${to} already stands` }); continue; }
    if (dry) { moved.push({ from, to }); continue; }
    const renamed = await door("tiddler-rename", { recipe: SPIRIT_RECIPE, title: from, to });
    const decision = String(renamed["decision"] ?? "");
    if (decision !== "renamed") { skipped.push({ from, why: `the rename door answered ${decision || "nothing"}${renamed["refusal"] ? ` (${String(renamed["refusal"])})` : ""}` }); continue; }
    moved.push({ from, to });
    // The forwarder leaves in the same act, with any slot title the rename left standing at the source root.
    for (const title of [from, ...(await titlesUnder(door, `${from}#`))]) {
      const gone = await door("tiddler-delete", { recipe: SPIRIT_RECIPE, title });
      if (String(gone["decision"] ?? "") === "removed") cleared++;
    }
  }
  return { moved, skipped, cleared, dry };
}
