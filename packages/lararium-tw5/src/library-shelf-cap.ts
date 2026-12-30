/**
 * library-shelf-cap — THE LIBRARY WIKI SHOWS ITS SHELF BODIES THROUGH THE INDEX, never through a copy
 * (lar:///iris.the-shelf.shows-its-bodies).
 *
 * The library wiki keeps one index record per shelf (`lar:///ha.ka.ba/lares/library/<custody>/<content>`): a short page that names the
 * shelf's catalogue by its anchor. This cap draws each catalogue by its cid (`readShelfIndex`) and lays its entries, one small tiddler
 * per body tagged with the shelf, as one volatile plugin per shelf (`shelfCataloguePlugin`), so the page's table and any filter read them. Each entry pins one body:
 * `library@<commit>:shelves/<custody>/<content>/<name>` beside its `ni:///sha-256;…` anchor. The cap reads those lines in the wiki VM, asks the
 * house for each pinned `.mem` body by its cid (`resolveByCid`: the vessel serves it out of the library realm's git at the commit the line
 * pins, `libraryBlobReader`), checks the bytes against the line's anchor and byte count, and splits each body that declares a carrier
 * frame into its records (`deserializeCarrier`: the root under the title its own meta declares, and each `#/slot`). It lays them into
 * TiddlyWiki's SHADOW layer as one volatile plugin (`LIBRARY_SHELF_PLUGIN`, the island book's road): the wiki renders a reading and a
 * cast record's `{{…#/reading}}` transclusion from the shelf, and no store, bag or CRDT document holds a copy. A record a hand
 * authors under the same title overrides its shadow, as TiddlyWiki lets any tiddler do.
 *
 * THE ANCHOR DECIDES, NEVER A FALLBACK. A line that names no commit, a pin whose path leaves its line's shelf, bytes the house serves
 * none of, bytes whose digest or size misses the line, a body declaring a title outside the library or claiming an index title, and two
 * bodies claiming one title each lay a REFUSED record (`shelf-refused` names why) at the line's own address
 * (`lar:///ha.ka.ba/lares/library/<custody>/<content>/<name>`) and at every title the unverified bytes claim inside the library, so the reader meets
 * the refusal where the words would stand, and no projection file, cache or bag twin answers in their place. A frameless
 * `.mem` that verifies lays nothing. A MARKDOWN CHAPTER lays whole at its shelf-line title after the same checks, wearing what its
 * catalogue entry tells of it (author, book, order, original title, source, licence), so nothing writes into its bytes. No Markdown
 * parser stands in the house's wikis, and the core would read `#` as a numbered list, so the page shows its text as written
 * (`code-body`). The cap asks for no other body: a shelf of thousands of images costs
 * one index read, its lines still refuse where their pin fails, and each body serves by cid alone (`library:<custody>/<content>/<cid>`), re-hashed
 * at that read.
 *
 * NO CLOCK DECIDES. The cap lays once at ea and again on each change event that touches an index title; a laying a newer one overtakes
 * drops its result, and an unchanged laying writes nothing.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/content-resolution
 */
import { hearChanges } from "./leave-the-walk.js";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { LIBRARY_INDEX_PREFIX, isStandingKind, libraryIndexTitle, readShelfIndex, renderRests, shelfPath, type ShelfIndexLine, type ShelfIndexReading } from "@lararium/mesh/library-tier";
import { ORACLE_LIBRARY_RECIPE } from "@lararium/mesh/oracle-cast";
import { deserializeCarrier } from "./deserializer.js";
import type { IslandCap } from "./island-caps.js";

/** The volatile plugin the shelf bodies lay as: under `$:/temp/`, so it rests in memory alone. */
export const LIBRARY_SHELF_PLUGIN = "$:/temp/lares/library/shelf";

/** The volatile plugin one shelf's catalogue entries lay as. */
export function shelfCataloguePlugin(kind: string): string {
  return `$:/temp/lares/library/catalogue/${kind}`;
}

/** The field a refused record names its refusal under. */
export const SHELF_REFUSED_FIELD = "shelf-refused";
/** The fields every laid record carries: the pin it read through and the anchor its bytes answered. */
export const SHELF_RESTS_FIELD = "shelf-rests";
export const SHELF_ANCHOR_FIELD = "shelf-anchor";

/** The extension every carrier body wears on a shelf. */
const CARRIER_EXT = ".mem";

/** One index record as the wiki holds it: the kind its title names, and its text. */
export interface ShelfIndexRead {
  readonly kind: string;
  readonly text: string;
}

/** One shelf's index, read whole: its lines, its entries as tiddlers, and why a catalogue it names stayed away. */
export type ShelfRead = { readonly kind: string } & ShelfIndexReading & { readonly why?: string };

/** Read each index record's lines, a catalogue drawn by the cid its page names. */
export async function readShelves(indexes: readonly ShelfIndexRead[], resolveByCid: (cid: string) => Promise<Uint8Array | null>): Promise<ShelfRead[]> {
  const out: ShelfRead[] = [];
  for (const { kind, text } of indexes) out.push({ kind, ...(await readShelfIndex(text, resolveByCid)) });
  return out;
}

type ShadowFields = Record<string, string | string[]>;

/** The line's own address in the library wiki: `<index title>/<name>`, where its refusal reads. */
export function shelfLineTitle(kind: string, name: string): string {
  return `${libraryIndexTitle(kind)}/${name}`;
}

/** The kind an index title names, or null where the title names no index (`<custody>/<content>` under the library prefix, or a one-folder shelf). */
export function shelfKindOf(title: string): string | null {
  if (!title.startsWith(LIBRARY_INDEX_PREFIX)) return null;
  const kind = title.slice(LIBRARY_INDEX_PREFIX.length);
  return isStandingKind(kind) ? kind : null;
}

/** A record's fields in the plain form a plugin carries: a list stays a list, every other value reads as text. */
function plainFields(record: Readonly<Record<string, unknown>>): ShadowFields {
  const out: ShadowFields = {};
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined || value === null) continue;
    out[key] = Array.isArray(value) ? value.map(String) : String(value);
  }
  return out;
}

/** The titles a body's bytes claim inside the library, read off bytes no anchor vouches for: a refusal's places, never content. */
function claimedTitles(bytes: Uint8Array | null): string[] {
  if (!bytes) return [];
  try {
    return deserializeCarrier(new TextDecoder().decode(bytes), {}).records
      .map((r) => String(r["title"] ?? ""))
      .filter((t) => t.startsWith(LIBRARY_INDEX_PREFIX));
  } catch { return []; }
}

/**
 * THE SHADOWS ONE SET OF INDEXES LAYS: each pinned body the house serves under its line's anchor, split into its carrier records, and
 * a refused record wherever a line fails. Indexes and lines read in order; nothing here reads a clock or a file.
 */
export async function shelfShadows(indexes: readonly ShelfRead[], resolveByCid: (cid: string) => Promise<Uint8Array | null>): Promise<ShadowFields[]> {
  const indexTitles = new Set(indexes.map((i) => libraryIndexTitle(i.kind)));
  const laid = new Map<string, ShadowFields>();
  const refusals = new Map<string, ShadowFields>();
  const refuse = (kind: string, line: ShelfIndexLine, why: string, bytes: Uint8Array | null): void => {
    const pin = line.rests ? renderRests(line.rests) : "";
    for (const title of [shelfLineTitle(kind, line.name), ...claimedTitles(bytes)]) {
      if (indexTitles.has(title) || refusals.has(title)) continue;
      refusals.set(title, {
        title, type: "text/vnd.tiddlywiki", tags: ["library/refused"],
        [SHELF_REFUSED_FIELD]: why, [SHELF_RESTS_FIELD]: pin, [SHELF_ANCHOR_FIELD]: line.integrity,
        text: `''Refused.'' The shelf body \`library:${kind}/${line.name}\` renders nothing here: ${why}. Its index line names \`${pin || "no commit"}\` and \`${line.integrity}\`; \`lares library verify\` reads the shelf against them.`,
      });
    }
  };
  const claims = new Map<string, number>();
  const verified: Array<{ kind: string; line: ShelfIndexLine; records: ShadowFields[] }> = [];
  for (const { kind, lines, why } of indexes) {
    if (why !== undefined) {
      refusals.set(shelfLineTitle(kind, "catalogue"), {
        title: shelfLineTitle(kind, "catalogue"), type: "text/vnd.tiddlywiki", tags: ["library/refused"], [SHELF_REFUSED_FIELD]: why,
        text: `''Refused.'' The shelf \`library:${kind}\` lists nothing here: ${why}. \`lares library verify ${kind}\` reads the shelf.`,
      });
    }
    for (const line of lines) {
      if (!line.rests) { refuse(kind, line, "its index line names no commit, and a body reads only through a pinned line", null); continue; }
      if (line.rests.path !== shelfPath(kind, line.name)) { refuse(kind, line, `its pin names \`${line.rests.path}\`, outside the line's own shelf path \`${shelfPath(kind, line.name)}\``, null); continue; }
      const markdown = line.name.endsWith(".md");
      if (!markdown && !line.name.endsWith(CARRIER_EXT)) continue;
      const bytes = await resolveByCid(line.cid).catch(() => null);
      if (!bytes) { refuse(kind, line, "the house serves no bytes under its anchor", null); continue; }
      const digest = sha256HexBytesSync(bytes);
      if (digest !== line.cid) { refuse(kind, line, `the bytes served digest \`${digest}\`, and the anchor names \`${line.cid}\``, bytes); continue; }
      if (bytes.byteLength !== line.size) { refuse(kind, line, `the bytes served count ${bytes.byteLength}, and the line names ${line.size}`, bytes); continue; }
      if (markdown) {
        const title = shelfLineTitle(kind, line.name);
        claims.set(title, (claims.get(title) ?? 0) + 1);
        verified.push({ kind, line, records: [{
          ...line.fields, ...(line.origin ? { source: line.origin } : {}), ...(line.licence ? { licence: line.licence } : {}),
          title, type: "text/x-markdown", "code-body": "yes", text: new TextDecoder().decode(bytes),
        }] });
        continue;
      }
      const reading = deserializeCarrier(new TextDecoder().decode(bytes), {});
      const records = reading.records.filter((r) => String(r["title"] ?? "") !== "").map(plainFields);
      if (records.length === 0) continue;   // a body with no carrier frame serves by cid alone
      const stray = records.find((r) => !String(r["title"]).startsWith(LIBRARY_INDEX_PREFIX) || indexTitles.has(String(r["title"])));
      if (stray) { refuse(kind, line, `its bytes declare \`${String(stray["title"])}\`, a title outside the library's bodies`, bytes); continue; }
      for (const r of records) claims.set(String(r["title"]), (claims.get(String(r["title"])) ?? 0) + 1);
      verified.push({ kind, line, records });
    }
  }
  for (const { kind, line, records } of verified) {
    const shared = records.find((r) => (claims.get(String(r["title"])) ?? 0) > 1);
    if (shared) {
      refuse(kind, line, `another body on the shelves declares \`${String(shared["title"])}\` too`, null);
      for (const r of records) if (!refusals.has(String(r["title"]))) refusals.set(String(r["title"]), { ...refusals.get(shelfLineTitle(kind, line.name))!, title: String(r["title"]) });
      continue;
    }
    const pin = renderRests(line.rests!);
    for (const r of records) laid.set(String(r["title"]), { ...r, [SHELF_RESTS_FIELD]: pin, [SHELF_ANCHOR_FIELD]: line.integrity });
  }
  // A REFUSAL HOLDS ITS TITLE: no verified record shadows a title some failed line claims.
  for (const title of refusals.keys()) laid.delete(title);
  return [...laid.values(), ...refusals.values()];
}

/** The wiki surface the cap reads and lays through. */
interface ShelfWiki {
  filterTiddlers(filter: string): string[];
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addEventListener?(name: "change", fn: (changes: Record<string, unknown>) => void): void;
  removeEventListener?(name: "change", fn: (changes: Record<string, unknown>) => void): void;
}

/** The index records the wiki holds now, in title order; an index whose text the VM holds none of reads no lines. */
export function shelfIndexesOf(wiki: Pick<ShelfWiki, "filterTiddlers" | "getTiddler">): ShelfIndexRead[] {
  const out: ShelfIndexRead[] = [];
  for (const title of wiki.filterTiddlers(`[all[tiddlers]prefix[${LIBRARY_INDEX_PREFIX}]sort[title]]`)) {
    const kind = shelfKindOf(title);
    const text = wiki.getTiddler(title)?.fields["text"];
    if (kind !== null && typeof text === "string") out.push({ kind, text });
  }
  return out;
}

/** Lay the library wiki's shelf bodies from its index records; withdraw them at teardown. Every other wiki lays nothing. */
export function hasLibraryShelf(): IslandCap {
  return {
    name: "library-shelf",
    onEa(ctx) {
      if (ctx.recipe.wikiSlug !== ORACLE_LIBRARY_RECIPE || !ctx.resolveByCid) return;
      const engine = ctx.tw5 as unknown as { ready?: boolean; $tw?: { wiki?: ShelfWiki }; setShadowTiddlers?: (plugin: string, records: ReadonlyArray<ShadowFields>) => void };
      if (!engine?.ready || typeof engine.setShadowTiddlers !== "function" || !engine.$tw?.wiki) return;
      return layLibraryShelf(engine.$tw.wiki, (plugin, records) => engine.setShadowTiddlers!(plugin, records), ctx.resolveByCid);
    },
  };
}

/**
 * Lay the shelves' catalogues and bodies now and on each change that touches an index title; answers the teardown, which withdraws
 * every layer. A catalogue lays again only where its page's text moved, so one shelf's change leaves the others' entries alone. `settled`
 * on the answer resolves once the laying in flight (if any) lands, for a reader that waits on it.
 */
export function layLibraryShelf(
  wiki: ShelfWiki,
  lay: (plugin: string, records: ReadonlyArray<ShadowFields>) => void,
  resolveByCid: (cid: string) => Promise<Uint8Array | null>,
): (() => void) & { settled: () => Promise<void> } {
  let laid = "";
  /** Each shelf whose index read whole, beside the page text it read from. */
  let shelves = new Map<string, { readonly text: string; readonly read: ShelfRead }>();
  const catalogued = new Map<string, ShelfRead>();
  let generation = 0;
  let flight: Promise<void> = Promise.resolve();
  const run = (): void => {
    const mine = ++generation;
    const indexes = shelfIndexesOf(wiki);
    flight = (async () => {
      const now = new Map<string, { readonly text: string; readonly read: ShelfRead }>();
      for (const index of indexes) {
        const held = shelves.get(index.kind);
        now.set(index.kind, held?.text === index.text && held.read.why === undefined ? held : { text: index.text, read: (await readShelves([index], resolveByCid))[0]! });
      }
      const reads = [...now.values()].map(({ read }) => read);
      const records = await shelfShadows(reads, resolveByCid);
      if (mine !== generation) return;   // a newer laying overtook this one
      shelves = now;
      for (const read of reads) {
        if (catalogued.get(read.kind) === read || (!catalogued.has(read.kind) && read.tiddlers.length === 0)) continue;
        catalogued.set(read.kind, read);
        lay(shelfCataloguePlugin(read.kind), read.tiddlers);
      }
      for (const kind of [...catalogued.keys()].filter((k) => !now.has(k))) { catalogued.delete(kind); lay(shelfCataloguePlugin(kind), []); }
      const said = JSON.stringify(records);
      if (said === laid) return;
      laid = said;
      lay(LIBRARY_SHELF_PLUGIN, records);
    })().catch((error: unknown) => { console.error(`[library-shelf] ${error instanceof Error ? error.message : String(error)}`); });
  };
  run();
  const onChange = (changes: Record<string, unknown>): void => {
    if (Object.keys(changes).some((title) => shelfKindOf(title) !== null)) run();
  };
  const leave = hearChanges(wiki, onChange);
  const teardown = (): void => {
    generation++;
    leave();
    if (laid !== "") lay(LIBRARY_SHELF_PLUGIN, []);
    for (const kind of catalogued.keys()) lay(shelfCataloguePlugin(kind), []);
  };
  return Object.assign(teardown, { settled: async () => { let seen: Promise<void> | null = null; while (seen !== flight) { seen = flight; await seen; } } });
}
