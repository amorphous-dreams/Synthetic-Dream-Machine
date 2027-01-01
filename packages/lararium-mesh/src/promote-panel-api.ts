import { promoteCommand, type PromoteCommandDeps } from "./promote-command.js";

export type PromotePanelListing = Awaited<ReturnType<ReturnType<PromoteCommandDeps["promotionsFor"]>["list"]>>;
export type PromotePanelSnapshot = { wikis: Array<({ wiki: string } & PromotePanelListing) | { wiki: string; error: string }> };
export type PromotePanelApi = ReturnType<typeof promotePanelApi>;

/** Adapt the promotion doors to a wiki-indexed panel. */
export function promotePanelApi(deps: PromoteCommandDeps & { wikis: () => Promise<readonly string[]> }) {
  const act = (action: "commit" | "drop" | "orphan" | "raise" | "lower", wiki: string, digest: string, decision?: "keep" | "drop", ward?: unknown) =>
    promoteCommand({ action, recipe: wiki, digest, ...(decision ? { decision } : {}), ...(ward !== undefined ? { ward } : {}) }, deps);
  const snapshot = async (): Promise<PromotePanelSnapshot> => {
    const wikis = await deps.wikis();
    return { wikis: await Promise.all(wikis.map(async wiki => {
      try { return { wiki, ...await deps.promotionsFor(wiki).list() }; }
      catch (error) { return { wiki, error: error instanceof Error ? error.message : String(error) }; }
    })) };
  };
  const allQuiet = async (): Promise<boolean> =>
    (await Promise.all((await deps.wikis()).map((wiki) => deps.promotionsFor(wiki).quiet().catch(() => false)))).every(Boolean);
  // A panel starts quiet.
  let wasQuiet = true;
  return {
    snapshot,
    /**
     * What a stirred board gives the panel to paint; null where a quiet panel stays quiet, and then no wiki's pages get read. `whole`
     * carries a person's own refresh, which always lists.
     */
    async news(whole = false): Promise<PromotePanelSnapshot | null> {
      if (wasQuiet && !whole && await allQuiet()) return null;
      const now = await snapshot(), quiet = isQuietSnapshot(now), same = quiet && wasQuiet;
      wasQuiet = quiet;
      return same && !whole ? null : now;
    },
    commit: (wiki: string, digest: string, ward?: unknown) => act("commit", wiki, digest, undefined, ward),
    drop: (wiki: string, digest: string) => act("drop", wiki, digest),
    orphan: (wiki: string, digest: string, decision: "keep" | "drop") => act("orphan", wiki, digest, decision),
    raise: (wiki: string, digest: string) => act("raise", wiki, digest),
    lower: (wiki: string, digest: string, ward?: unknown) => act("lower", wiki, digest, undefined, ward),
  };
}

/**
 * True when no wiki shows a rite waiting, promoted, shadowed or a read error. A boot with a quiet snapshot pushes nothing to the island:
 * a push is a verb tiddler in the daemon document, and a boot mints no content head (the second-boot law). Code a wiki simply runs
 * (`running`) asks nothing of a hand, so it stays quiet; the panel's refresh reads it.
 */
export function isQuietSnapshot(snapshot: PromotePanelSnapshot): boolean {
  return snapshot.wikis.every(entry => !("error" in entry) && Object.entries(entry).every(([name, value]) => name === "running" || !Array.isArray(value) || value.length === 0));
}
