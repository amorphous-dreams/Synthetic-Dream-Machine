/**
 * found-face — the page's founding door: a person names a face, and the next boot asks the vessel for it.
 *
 * EVERY FACE WEARS A PET NAME A PERSON GAVE IT (`lar:///ha.ka.ba/memory/rulings/a-face-reads-who-at-daemon`), so this door takes
 * the name before any face gets made and refuses a blank one. A founding lands inside the vessel's boot (`foundFace` on the
 * hello), so the act rides this tab's sessionStorage for exactly one boot and the page loads again; no query string and no
 * fragment selects a founding, so the address bar stays the wiki's own. The act names the faces that stood when the person
 * asked: the vessel founds a first face where none stood, and one more beside exactly those otherwise.
 *
 * The names of the faces standing travel no further than this tab's own stash and its own vessel's hello.
 *
 * No DOM here: the caller hands in the storage, the reading of the faces standing, and the reload.
 */
import { ownerPetnameRefusal } from "@lararium/mesh/realm-prefix";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";

export const FOUND_STASH_KEY = "lares:found-face";

/** One founding act: the pet name the person gave, and the faces that stood when they asked. */
export interface FoundingAct { readonly name: string; readonly beside: readonly string[] }

type Stash = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The pet name a person typed, trimmed; a refusal in words where it names no face. */
export function petNameOf(typed: unknown): { readonly name: string } | { readonly refused: string } {
  const name = typeof typed === "string" ? typed.trim() : "";
  if (name === "") return { refused: "A face needs a pet name. Type one, then ask again." };
  const why = ownerPetnameRefusal(name);
  if (why === "owner-malformed") return { refused: `"${name}" cannot name a face: a pet name runs 2 to 32 characters, lowercase letters, digits and hyphens, opening on a letter.` };
  if (why !== null) return { refused: `"${name}" cannot name a face: the house keeps that word for itself.` };
  return { name };
}

/** How a line a person reads names the face: `<pet-name>@daemon`. */
export const faceWhoOf = (name: string): string => `${name}@${DAEMON_WIKI_SLUG}`;

/** Take the founding act this tab stashed, if any; the read removes it, so it rides one boot. */
export function takeStashedFounding(storage: Stash | null): FoundingAct | null {
  let asked: string | null = null;
  try { asked = storage?.getItem(FOUND_STASH_KEY) ?? null; } catch { return null; }
  if (!asked) return null;
  try { storage?.removeItem(FOUND_STASH_KEY); } catch { /* the read already holds the act */ }
  try {
    const act = JSON.parse(asked) as { name?: unknown; beside?: unknown } | null;
    const named = petNameOf(act?.name);
    if ("refused" in named || !Array.isArray(act?.beside) || !act.beside.every((face) => typeof face === "string")) return null;
    return { name: named.name, beside: act.beside as string[] };
  } catch { return null; }
}

/** What the hello carries for one founding act: the ask, and the name the new face wears. */
export function foundingHello(act: FoundingAct): { readonly foundFace: true | { readonly beside: readonly string[] }; readonly faceName: string } {
  return { foundFace: act.beside.length > 0 ? { beside: act.beside } : true, faceName: act.name };
}

export interface FoundingDoorEnv {
  /** This tab's sessionStorage, or null where the browser withholds it. */
  readonly storage: () => Stash | null;
  /** The faces that stand in this browser now, read off the vessel; none where no vessel stands yet. */
  readonly standing: () => Promise<readonly string[]>;
  readonly reload: () => void;
}

/**
 * The door `window.lares.foundFace`: name a face, and the page loads again to make it. It answers how the face will read; a
 * blank or unfit name, a roster the vessel did not read, or a browser that withholds the stash each refuse by throwing, and
 * nothing rides to the next boot.
 */
export function makeFoundingDoor(env: FoundingDoorEnv): (typed: unknown) => Promise<{ readonly who: string }> {
  return async (typed) => {
    const named = petNameOf(typed);
    if ("refused" in named) throw new Error(named.refused);
    const beside = await env.standing();
    const storage = env.storage();
    if (!storage) throw new Error("This browser withholds the tab's storage, so the ask cannot reach the next boot here.");
    const act: FoundingAct = { name: named.name, beside: [...beside] };
    try { storage.setItem(FOUND_STASH_KEY, JSON.stringify(act)); }
    catch { throw new Error("This browser withholds the tab's storage, so the ask cannot reach the next boot here."); }
    env.reload();
    return { who: faceWhoOf(named.name) };
  };
}
