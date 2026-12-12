import { PromoteRefused } from "./promote.js";
import type { PromotePanelApi } from "./promote-panel-api.js";
import { handCodeOf } from "./hand-refusal.js";
import { HERM_WIKI_SLUG } from "./wiki-recipe.js";

export const PROMOTE_PANEL_VERBS = ["promote-commit", "promote-drop", "promote-keep", "promote-orphan-drop", "kapae-raise", "kapae-lower"] as const;
/** The panel's verbs by the code each refuses under: a view of the one hand table (every panel verb stands in it). */
export const PROMOTE_PANEL_HAND_CODES: Readonly<Record<typeof PROMOTE_PANEL_VERBS[number], string>> = Object.freeze(
  Object.fromEntries(PROMOTE_PANEL_VERBS.map((verb) => [verb, handCodeOf(verb)!])) as Record<typeof PROMOTE_PANEL_VERBS[number], string>,
);

/** The island admits the gesture; these handlers act and return a fresh view. */
export function promoteMainVerbs({ api, push }: { api: PromotePanelApi; push: (data: string) => Promise<void> }): Record<string, (args: Record<string, unknown>) => Promise<Record<string, unknown>>> {
  const refresh = async () => { await push(JSON.stringify(await api.snapshot())); };
  // A ward act's summoned verb names the host's one-use route ref (`wardRef`); the mesh hands it on and never reads it.
  const acts: Record<typeof PROMOTE_PANEL_VERBS[number], (wiki: string, digest: string, ward?: unknown) => Promise<unknown>> = {
    "promote-commit": (w, d, ward) => api.commit(w, d, ward), "promote-drop": (w, d) => api.drop(w, d),
    "promote-keep": (w, d) => api.orphan(w, d, "keep"), "promote-orphan-drop": (w, d) => api.orphan(w, d, "drop"),
    "kapae-raise": (w, d) => api.raise(w, d), "kapae-lower": (w, d, ward) => api.lower(w, d, ward),
  };
  const handlers: Record<string, (args: Record<string, unknown>) => Promise<Record<string, unknown>>> = {};
  for (const verb of PROMOTE_PANEL_VERBS) handlers[verb] = async (args) => {
    const { digest } = args;
    // The store door's CLI tiddler names no wiki unless `--wiki` does: absent means the herm wiki, as `promoteCommand` reads it.
    const wiki = typeof args["wiki"] === "string" && args["wiki"].trim() ? args["wiki"] : HERM_WIKI_SLUG;
    if (typeof digest !== "string" || !/^[0-9a-f]{64}$/i.test(digest)) throw new PromoteRefused("promote-digest-malformed", "a hex digest must be named");
    // The act's ward is named by a ref bound to this very verb and these arguments; the host resolves it, the mesh never reads it.
    await acts[verb](wiki, digest, args["wardRef"] === undefined ? undefined : { ref: args["wardRef"], verb, args });
    await refresh();
    return { done: verb };
  };
  handlers["promote-refresh"] = async () => { await refresh(); return { pushed: true }; };
  return handlers;
}

/**
 * The store-door tiddlers whose ISLAND route the panel owns: the panel's main-thread handler of this name answers a summoned verb (and pushes
 * the fresh snapshot), while the door's own reactor of the same name serves its socket and CLI road alone. Any other shared name is a clash
 * and the verb table refuses it.
 */
export const PROMOTE_PANEL_OWNED_VERBS: ReadonlySet<string> = new Set(["promote-commit", "promote-drop", "kapae-raise", "kapae-lower"]);
