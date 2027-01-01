/**
 * share-verbs — the daemon's two share doors over the vessel's fixed-title state (its secret home) (the share config, `share-config.ts`).
 *
 *   share-set   writes (or removes) one entry `$:/config/lares/share/<owner>/<slug>` (no owner yet: `<slug>`); its filters read as a title list of faces,
 *               a wiki tiddler may name a `workspace`, the daemon wiki refuses `share-face-private`, and an entry of the other
 *               kind standing for the slug refuses `share-kind-standing` (unshare it first)
 *   share-list  answers every entry the vessel state holds
 *
 * The vessel state rests under the vessel's key and no face reads it, so the entries name faces where no face hive does
 * ("faces don't know each other"). The CLI door writes the same entry through to `$LAR_ROOT/config/share.tid`, and each boot
 * reconciles the file in (the file wins). Neither door resolves who reads: the one resolver (`resolveShare`) does, where the
 * faces stand.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { spellsId } from "@lararium/mesh/place-book";
import {
  assertShareKindFree,
  parseShareFilter,
  shareEntryFields,
  shareEntryOf,
  shareEntryAgainst,
  shareEntryTitle,
  shareEntryWorkspace,
  ShareConfigRefusal,
  SHARE_CONFIG_PREFIX,
  type ShareEntry,
  shareEntryHandle,
} from "@lararium/mesh/share-config";
import { mutableLarRecord } from "@lararium/mesh/base-doc";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import type { VerbReactor } from "./verb-dispatcher.js";

const ORIGIN = { kind: "lares-verb", requestId: "share-config" } as const;

/** Every share entry the vessel state holds. */
export async function readShareEntries(state: CompositeStore): Promise<ShareEntry[]> {
  const out: ShareEntry[] = [];
  for (const title of await state.listVisible()) {
    if (!title.startsWith(SHARE_CONFIG_PREFIX)) continue;
    const record = await state.get(title);
    const entry = record ? shareEntryOf(record.tiddler as Record<string, unknown>) : null;
    if (entry) out.push(entry);
  }
  return out.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : (a.owner ?? "") < (b.owner ?? "") ? -1 : 1));
}

export function makeShareSetReactor(opts: { readonly state: () => CompositeStore }): VerbReactor {
  return async (args) => {
    const slug = typeof args["slug"] === "string" ? args["slug"].trim() : "";
    let title: string;
    const kind: ShareEntry["kind"] = args["kind"] === "wiki" ? "wiki" : "bag";
    // THE ENTRY KEEPS ITS OWNER, by key, as the file's entry does, and its title names that owner: two faces each share a wiki of one word.
    const owner = typeof args["owner"] === "string" ? args["owner"].trim() : "";
    // A malformed slug and the daemon wiki (face-private, `share-face-private`) both refuse by their own name.
    try { title = shareEntryTitle(slug, kind, owner); } catch (e) { throw new VerbRefusal(e instanceof ShareConfigRefusal ? e.reason : "share-slug-malformed", e instanceof Error ? e.message : String(e)); }
    const control = opts.state();
    if (args["remove"] === true) {
      await control.remove(title, ORIGIN);
      return { ok: true, slug, removed: true };
    }
    const read = typeof args["read"] === "string" ? args["read"] : "";
    const write = typeof args["write"] === "string" ? args["write"] : "";
    for (const f of [read, write]) {
      try { parseShareFilter(f); } catch (e) { throw new VerbRefusal("share-filter-unsupported", e instanceof Error ? e.message : String(e)); }
    }
    const workspace = typeof args["workspace"] === "string" ? args["workspace"].trim() : "";
    const handle = typeof args["handle"] === "string" ? args["handle"].trim() : "";
    const wiki = typeof args["wiki"] === "string" && spellsId(args["wiki"]) ? args["wiki"] : "";
    const standing = shareEntryAgainst(await readShareEntries(control), { slug, kind, ...(wiki ? { wiki } : {}), ...(owner ? { owner } : {}) })?.kind;
    try { assertShareKindFree(slug, kind, standing); } catch (e) { throw new VerbRefusal("share-kind-standing", e instanceof Error ? e.message : String(e)); }
    const entry: ShareEntry = {
      slug, kind, read, write,
      ...(workspace ? { workspace } : {}),
      ...(owner ? { owner } : {}),
      ...(wiki ? { wiki } : {}),
      ...(handle ? { handle } : {}),
      ...(typeof args["note"] === "string" && args["note"].length > 0 ? { note: args["note"] } : {}),
    };
    try { shareEntryWorkspace(entry); } catch (e) { throw new VerbRefusal("share-workspace-malformed", e instanceof Error ? e.message : String(e)); }
    try { shareEntryHandle(entry); } catch (e) { throw new VerbRefusal(e instanceof ShareConfigRefusal ? e.reason : "share-name-wordless", e instanceof Error ? e.message : String(e)); }
    const { title: _t, ...fields } = shareEntryFields(entry);
    await control.put(mutableLarRecord(title, fields, "share-config"), ORIGIN);
    // The entry no owner claimed turns into this one: a share names one maker's wiki, so no second entry stays beside it.
    if (owner) await control.remove(shareEntryTitle(slug, kind), ORIGIN);
    return { ok: true, slug, entry: { ...entry } };
  };
}

export function makeShareListReactor(opts: { readonly state: () => CompositeStore }): VerbReactor {
  return async () => ({ ok: true, entries: (await readShareEntries(opts.state())).map((r) => ({ ...r })) });
}
