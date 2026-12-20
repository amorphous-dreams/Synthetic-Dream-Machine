/**
 * lar-uris — lar:/// URI constants and builders for the Lararium namespace.
 * Meme: lar:///ha.ka.ba/lararium/mesh/lar-uris — the law this file enacts.
 */

import { resolvedTitlePath } from "./projection-filter.js";
import type { LarDoc } from "./base-doc.js";
import { emptyLarDoc } from "./base-doc.js";

export const STABLE_L_SPACE = "ha.ka.ba";
export const LAR_PREFIX = `lar:///${STABLE_L_SPACE}/` as const;
export const TAG_PREFIX = `${LAR_PREFIX}tags/` as const;

/**
 * The tag every affordance carrier wears: the API root itself (operator, 2026-12-04, RULED). The API root gathers the law BY PATH (titles under
 * `lar:///ha.ka.ba/lares/api/…`) and the acts BY TAG (carriers titled by their bearing, `lar:///<t1.t2.t3>`); the act kind reads
 * from the bare-bearing title, so one tag serves. Fully qualified, since a bare-bearing title derives no bag scope.
 */
export const AFFORDANCE_TAG = `${LAR_PREFIX}lares/api` as const;

// ── Volatile VM l-space ───────────────────────────────────────────────────
// Ha/domain=lararium · Ka/quality=local · Ba/dynamic=vm
// Tiddlers here are scratch — never persisted through IslandAdaptor, never
// synced via Automerge. Each vessel's daemon VM owns its own volatile namespace.
export const VOLATILE_VM_L_SPACE = "lararium.local.vm";
export const VOLATILE_VM_PREFIX   = `lar:///${VOLATILE_VM_L_SPACE}/` as const;

export function volatileVmUri(path: string): string {
  return `${VOLATILE_VM_PREFIX}${path.replace(/^\/+/, "")}`;
}

export function isVolatileVmUri(uri: string): boolean {
  return uri.startsWith(VOLATILE_VM_PREFIX);
}

/**
 * True for a title no document carries by law: the volatile VM plane, and TiddlyWiki's `$:/temp/` plane,
 * which lives in a device's memory alone. A store's listing and a provider's fan-out both leave it home.
 */
export function neverSyncs(title: string): boolean {
  return isVolatileVmUri(title) || title.startsWith("$:/temp/");
}

// ── Petname l-space regions (the NAMING / addressing layer) ───────────────
// Petnames and TW5 titles ride the lar: grammar as their own abstraction layer,
// SEPARATE from both federation and persistence
// (lar:///ha.ka.ba/lares/api/pono/lararium-identity#/capability-and-petnames).
// This layer classifies an address by NAME-STABILITY only:
//   STABLE   — root ha.ka.ba — a canonical, permanent, shared address.
//   UNSTABLE — any other three-term attitude root — a session/per-relationship/
//              per-place LOCAL name a vessel grows for the peers and places it meets.
// Two axes stay ORTHOGONAL to this naming layer — neither is decided by the namespace:
//   · FEDERATION  — what crosses to peers — is controlled by the RESIDENCY BAG
//                   (which bag holds the content) + capability, never by the name.
//   · PERSISTENCE — local-store writes — covers every meme; only the reserved
//                   volatile VM root (lararium.local.vm) is pure scratch (see below).

/** The authority-less root token of a local-form `lar:///<root>/…` URI; undefined for session-form or non-lar. */
export function larRoot(uri: string): string | undefined {
  const m = /^lar:\/\/\/([^/]+)(?:\/|$)/.exec(uri);
  return m ? m[1] : undefined;
}

/** Stable l-space (ha.ka.ba) — a canonical, permanent, shared address (NAMING only; says nothing about federation or persistence). */
export function isStableLarUri(uri: string): boolean {
  return larRoot(uri) === STABLE_L_SPACE;
}

/** An unstable petname — a session/per-relationship/per-place LOCAL name (any three-term root but the reserved volatile VM). NAMING only. */
export function isUnstablePetnameUri(uri: string): boolean {
  const root = larRoot(uri);
  return root !== undefined && root !== STABLE_L_SPACE && root !== VOLATILE_VM_L_SPACE;
}

/** A lar: URI persists to the local store unless it is pure volatile-VM scratch — every meme persists, stable and unstable alike. */
export function isPersistableLarUri(uri: string): boolean {
  return uri.startsWith("lar:") && !isVolatileVmUri(uri);
}

export function stableLarUri(path: string): string {
  return `${LAR_PREFIX}${path.replace(/^\/+/, "")}`;
}

export function stableTagUri(name: string): string {
  return `${TAG_PREFIX}${name.replace(/^\/+/, "")}`;
}

// ── Lares verb-tiddler namespace (DOM summon → verse-event) ────────────────
// A TW5 <$button> summons a verb by writing a tiddler whose TITLE names the verb
// (`…/verb/<verb>` — PURE BEARING, the URI-carries-bearing law: the address names the
// verb, nothing per-invocation) and whose `verb` field re-states it. Per-invocation
// ARGS ride as sibling `arg-<name>` fields on the same tiddler, NOT smuggled into the
// URI — the reaction-router lifts them into a structured args payload the verse-event
// carries (#48). A GENUINE dispatch also sets the `lares-dispatch` marker field; the
// router fires a verb verse-event ONLY on a marked tiddler, so the verb machinery's own
// lar:-titled writes (`…/verbs/<id>` invocations, `vessel/answers/outcomes/<id>` outcomes, held in memory —
// which carry a `verb` field but never the marker) stay router-inert BY CONSTRUCTION,
// and no dispatch loop can form. The VOLATILE namespace keeps the summon tiddler
// reaction-routable (lar: prefix) yet unpersisted/unsynced (isVolatileVmUri → the
// capture path skips it).
export const LARES_VERB_URI_PREFIX = volatileVmUri("verb/");

/**
 * The dispatch-intent MARKER field. A genuine DOM verb-summon carries `lares-dispatch`
 * (truthy); the reaction-router fires the verb verse-event only on a marked tiddler.
 * The verb machinery's own invocation/outcome builders NEVER set it — that positive,
 * fail-safe discriminator (absent → no fire) is what breaks the reaction loop (#48).
 */
export const LARES_DISPATCH_FIELD = "lares-dispatch";

/** Field-name prefix carrying a summon's named args (`arg-slug`, `arg-bagUrl`, …). The
 *  reaction-router lifts every `arg-<name>` field into the structured args payload. */
export const LARES_VERB_ARG_PREFIX = "arg-";

/** The clear-password act's one question, naming what the clear returns to the clear. The wiki asks it on its
 *  confirm road and the browser's confirm door answers it, so the person reads the same words, and the same
 *  scope, wherever the act asks. */
export function clearCustodyQuestion(clears: string): string {
  return `Clear the passphrase over ${clears}? Those tiddlers will rest in the clear in this browser's storage, readable by anyone who can read it.`;
}

/** The single flat-wire key the structured summon args ride as a JSON string. IslandMsg_Event
 *  payloads admit only scalars (GP-2), so the router's structured args serialize to this key
 *  crossing the worker→vessel boundary; the vessel re-parses via `verbArgsFromPayload` (#48). */
export const LARES_VERB_ARGS_WIRE_FIELD = "verb-args";

/** Re-parse the structured summon args off a flat verse-event payload (`verb-args` JSON string).
 *  Empty object when absent or malformed — a summon with no args is the common case. */
export function verbArgsFromPayload(payload: Record<string, unknown>): Record<string, unknown> {
  const raw = payload[LARES_VERB_ARGS_WIRE_FIELD];
  if (typeof raw !== "string" || !raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Build a verb-summon tiddler title: `…/verb/<verb>` — PURE BEARING. The address names the verb and
 *  nothing per-invocation; args ride the tiddler's own `arg-<name>` fields. */
export function laresVerbUri(verb: string): string {
  return `${LARES_VERB_URI_PREFIX}${verb}`;
}

// ── Bag / Wiki / Cid identity — the three kind-planes ──────────────────────
// The KIND rides the first path segment (the heaviest-weight slot in lar: law):
// `bags/slug` names a composable recipe piece (mutable, the IPNS-shaped content
// plane); `wikis/slug` names a #has bag-stack (per-wiki layers route off it);
// `cid/<hash>` names a content-addressed artifact (immutable, the /ipfs/ plane).
// Ownership never enters the address.
//
// A meme's URI carries NO relation to a bag's URI — a meme lives in several bags at
// once, and `bagsFileToUri` derives a meme URI from its interior path alone, dropping
// the holding bag. So a kind-segment names IDENTITY alone; it never prefixes a meme
// path, and the ha.ka.ba root arity holds.
//
// These minters MUST precede the Content-plane consts below: those consts call `bagUri`
// at module-init, and a `const` in its temporal dead zone cannot be read by a hoisted
// function called before its own line.
//
// Canon: lar:///ha.ka.ba/lararium/api/bag-wiki-uri-split
export const BAGS_SEGMENT  = "bags"  as const;
export const WIKIS_SEGMENT = "wikis" as const;
export const CID_SEGMENT   = "cid"   as const;

// THE MINTERS TAKE THE NAME AS WRITTEN. A minter that quietly repairs its input hides the caller
// sending the wrong thing, so the wrong thing spreads while every address still looks right.
/** Mint the canonical URI of a BAG (a composable recipe piece; mutable, the IPNS plane). */
export function bagUri(slug: string): string {
  return stableLarUri(`${BAGS_SEGMENT}/${slug}`);
}

/**
 * Whether a string names a BAG — the `bags/slug` surface and nothing else.
 *
 * The grammar mints first segments that name no bag: `tags/`, `state/`, the plugin memes, the bare-`@`
 * sentinel documents, the `cid/` bodies, the `wikis/` identities and their slots. A reader that walks a
 * registry, or classifies an address, must be able to ask this question rather than infer the answer from
 * a list of what a bag is NOT — such a list is an enumeration, and it cannot notice what it missed.
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/one-name-one-relation
 */
export function isBagId(uri: string): boolean {
  return /^lar:\/\/\/ha\.ka\.ba\/bags\/[^/]+$/.test(uri);
}

/** Mint the canonical URI of a WIKI (a #has bag-stack; mutable). */
export function wikiUri(slug: string): string {
  return stableLarUri(`${WIKIS_SEGMENT}/${slug}`);
}

/** The tag every wiki's card carries: a stock `[tag[lar:///ha.ka.ba/wikis]]` lists them, and `[all[wikis]]` says the same thing shorter. */
export const WIKI_CARD_TAG = stableLarUri(WIKIS_SEGMENT);

const WIKI_CARD = new RegExp(`^(?:([a-z][a-z0-9-]*):)?lar:///ha\\.ka\\.ba/${WIKIS_SEGMENT}/([a-z0-9][a-z0-9-]*)$`);

/** The title a wiki's card wears: its realm in front, so two realms' `notes` stand as two cards. The card tells ABOUT the wiki. */
export function wikiCardTitle(realm: string, slug: string): string {
  return `${realm}:${wikiUri(slug)}`;
}

/** Read a wiki card's title apart, or null. A hostless one names no realm: the reader's own house decides which wiki it means. */
export function wikiCardOf(title: string): { readonly realm: string | null; readonly slug: string } | null {
  const m = WIKI_CARD.exec(title.trim());
  return m ? { realm: m[1] ?? null, slug: m[2]! } : null;
}

/** Mint the canonical URI of a content-addressed ARTIFACT — the /ipfs/ plane. The name
 *  IS the content hash, so it never changes; a frozen blob answers to it forever, and the
 *  oracle-plane `cid:` pointer (the /ipns/ plane) names which cid stands current. Per lar: law
 *  this NAMES the artifact; the CAS store resolves it to bytes. No `@` — a cid carries no
 *  petname, only its hash. */
export function cidUri(cid: string): string {
  return stableLarUri(`${CID_SEGMENT}/${cid}`);
}

/** The parse-back reciprocal of `cidUri` — read the content hash out of a `lar:///…/cid/<hash>`
 *  URI. Returns null for any URI that does NOT name a content-addressed artifact (a bag/wiki
 *  address, a web2 `http(s)://`/`data:` media src, an unstable root), so a caller can
 *  scheme-discriminate a media `_canonical_uri`: a lar cid → resolve by CID; anything else →
 *  leave to the native/DOM path. Tolerant of a trailing `#fragment`. */
export function cidFromUri(uri: string): string | null {
  if (typeof uri !== "string") return null;
  const marker = `/${CID_SEGMENT}/`;
  const at = uri.indexOf(marker);
  if (at < 0 || !uri.startsWith(LAR_PREFIX)) return null;
  const rest = uri.slice(at + marker.length);
  const hash = rest.split(/[#/?]/, 1)[0] ?? "";
  return hash.length > 0 ? hash : null;
}

/** Read the identity slug off a bag or wiki URI (`bags/x`, `wikis/x`); null when the URI names none.
 *
 *  `@` opens a bag DIRECTORY name, so a minted identity always carries a `bags/` or `wikis/` segment. The
 *  pattern reads a root-level `@x` too — a reader costs nothing by answering an address it can resolve, and
 *  no minter in this stack produces one. */
export function identitySlug(uri: string): string | null {
  const m = /^lar:\/\/\/ha\.ka\.ba\/(?:bags|wikis)\/([^/]+)$/.exec(uri);
  return m ? m[1]! : null;
}

// ── Content plane ─────────────────────────────────────────────────────────

// oracle = the runtime SYSTEM ISLAND (genesis-loaded: engine BLOBs + bag→doc
// oracle + genesis-cid); the universal floor of every wiki-recipe. Split from
// the lararium memetic corpus (disk-projection #oracle-split).
export const FLOOR_DOC_URI    = bagUri("floor");
// lararium = the engine's memetic CORPUS (authored self-doc memes; a library bag).
export const LARARIUM_DOC_URI  = bagUri("lararium");
export const CATALOG_DOC_URI   = bagUri("catalog");
export const LARES_DOC_URI     = bagUri("lares");
// crossroads = the PUBLIC oracle plane (third leg of the three-plane model,
// canon: lararium/docs/crossroads). Where the oracle plane carries system-bag pointers
// and the catalog registry carries the operator's PRIVATE bag oracles (OCAP grants),
// the crossroads plane carries oracles to PUBLIC + infrastructure bags — the layers a
// stranger may mount without standing in any operator's grant graph. "Public"
// names a generous grant to an anonymous principal, never an absence of the gate
// (pull ≠ read). The per-Nexus WHO board sits at a derived address (`whoBoardDocUrl`); its bag id = nexusHandlesUri.
export const CROSSROADS_DOC_URI = bagUri("crossroads");
// The face's kahua bag — the fleet stage a signed lift writes and no hand edits in place; a recipe library bag the
// face's own plane serves, mounted read-only (kahua-memory-stage#/the-recipe).
export const KAHUA_DOC_URI = bagUri("kahua");
// The library realm's canon bag — the acquired shelves' index carriers and the oracle readings, poured from the realm's
// `bags/library/` folder; only the library realm's own `library` wiki stacks it, as its canon (library-rests-as-a-realm).
export const LIBRARY_DOC_URI = bagUri("library");
// Every house plugin id opens on this prefix: the genesis seed tags a blob under it `plugin-descriptor`.
export const HOUSE_PLUGINS_PREFIX = stableLarUri("lararium/plugins/");
// The memetic-wikitext engine plugin — a named blob CARRIED IN the oracle island's blobs. Its
// title lives in the lararium MEME NAMESPACE (not the bag doc): a meme/module address
// the disk projector discards-from-bag, keyed on by plugin.info + the TW5 pack pipeline.
// A meme namespace carries no relation to a bag-doc identity, so it takes no `bags/`
// kind-segment.
export const LARES_MEMETIC_WIKITEXT_PLUGIN_URI = `${HOUSE_PLUGINS_PREFIX}lares/memetic-wikitext`;
// The house plugin — the second skin beside the grammar: the routes, the face, the engines, the widgets and the house
// config every face-daemon and domain wiki runs. It requires the grammar and the grammar never requires it, so a wiki
// that loads it loads the grammar first (plugin.info `dependents`), and a grammar-only wiki renders memes with no house.
export const LARES_LARARIUM_PLUGIN_URI = `${HOUSE_PLUGINS_PREFIX}lares/lararium`;

// Shared tag/state law — consumed by vessel projections, not owned by any one runtime.
export const GRAMMAR_TAG = stableTagUri("SharktoothSigil");
export const PARSE_WARNING_TAG = stableTagUri("lararium-parse-warnings");
export const LARARIUM_BAG_MIRROR_TAG = stableTagUri("lararium-bag-mirror");
export const LARES_VERB_TAG = stableTagUri("lares-verb");
export const LARES_VERB_EVENT_TAG = stableTagUri("lares-verb-event");
export const LARES_PIN_TAG = stableTagUri("lares-pin");
/** Keyhive capability events persisted in the daemon doc. Sub-tags: .../prekey, .../cgka, .../delegation, .../revocation */
export const CAP_EVENT_TAG = stableTagUri("cap-event");
export const CAP_EVENT_PREKEY_TAG     = stableTagUri("cap-event/prekey");
export const CAP_EVENT_CGKA_TAG       = stableTagUri("cap-event/cgka");
export const CAP_EVENT_DELEGATION_TAG = stableTagUri("cap-event/delegation");
export const CAP_EVENT_REVOCATION_TAG = stableTagUri("cap-event/revocation");
export const BOOT_SPLASH_ACTIVE_URI = stableLarUri("state/boot-splash/active");

// ── Social plane ──────────────────────────────────────────────────────────

/** The three social NAMESPACES a face carries, each the twin of `PERSONA_NAMESPACE` above and read the
 *  same way — a TITLE prefix inside a document, and the STEM that document's own bag id extends.
 *
 *  A FACE'S RELATIONS TRAVEL WITH THE FACE. Who a persona follows, blocks and mutes; how it recognises
 *  others; the sessions it wears — each answers WHICH FACE is worn, so a vessel holding a multitude keeps
 *  ONE SET PER FACE. `personaScopedBagIds` derives all five names off the one tag a PersonaGroup's own
 *  id yields, and `personaSiblingBagIds` reaches the other four from the persona plane: the name is the
 *  index, so nothing stores a second copy to drift from.
 *
 *  NONE OF THESE NAMES A BAG. Titles inside a plane spell `circles/following` whichever plane holds them,
 *  exactly as every persona plane's records spell `persona/...`; a title resolves verbatim within its own
 *  document, so one internal shape serves every face. The bag answering to it is `circles-<tag>`, and a
 *  vessel-wide circles plane would put one persona's blocked list in the same document as another's follows
 *  — where anything reading it correlates the faces a multitude exists to hold apart. */
export const IDENTITIES_NAMESPACE = bagUri("identities");
export const CIRCLES_NAMESPACE    = bagUri("circles");
export const SESSIONS_NAMESPACE   = bagUri("sessions");
export const INTENTS_NAMESPACE    = bagUri("intents");

// ── URI builders ──────────────────────────────────────────────────────────

/**
 * Canonical URI of a corpus bag.
 *   corpusLarUri("elyncia") → "lar:///ha.ka.ba/bags/elyncia"
 *
 * Every corpus is a first-class bag at child[1] under the bag-tag rule
 * (see lar:///ha.ka.ba/lares/api/pono/lar-uri#/bag-surface).
 */
export function corpusLarUri(slug: string): string {
  return bagUri(slug);
}

/**
 * Registry-entry URI inside the catalog plane that points at a corpus bag.
 *   catalogCorpusEntryUri("elyncia") → "lar:///ha.ka.ba/bags/catalog/corpus/elyncia"
 *
 * The tiddler at this title lives in the catalog bag and carries the
 * corpus bag's AutomergeUrl as its `text` field. Registry pattern: catalog
 * catalogs; it does not host.
 */
export function catalogCorpusEntryUri(slug: string): string {
  return `${CATALOG_DOC_URI}/corpus/${slug}`;
}

/** The prefix every catalog corpus-registry entry shares, so a scan finds them all. */
export const CATALOG_CORPUS_PREFIX = `${CATALOG_DOC_URI}/corpus/`;

// ── Federation scale (the RESIDENCY-BAG axis) ─────────────────────────────
// A catalog/residency entry MAY declare the federation scale of the bag it
// registers — what controls how far the bag federates and (at boot) how long a
// joiner waits for it. The five scales map to the five aperture bands; reach
// (so patience) grows. Federation is governed HERE, on the bag's residency
// entry — never by the lar: namespace (which is the naming layer above).
export type MeshScale = "vessel" | "persona-group" | "cabal" | "nexus" | "dreamnet";
export const MESH_SCALES: readonly MeshScale[] = ["vessel", "persona-group", "cabal", "nexus", "dreamnet"];

/**
 * Whether a scale FEDERATES beyond this vessel's own local planes — the property the
 * disclosure shore (mesh-palace's PUBLIC_SCALES) filters by, rather than re-declaring its own
 * hand-picked 3-of-5 subset of MESH_SCALES that could drift out of step with it. `vessel` and
 * `persona-group` stay local to one operator; `cabal`/`nexus`/`dreamnet` cross to peers.
 */
export const MESH_SCALE_FEDERATES: Readonly<Record<MeshScale, boolean>> = {
  vessel:          false,
  "persona-group": false,
  cabal:           true,
  nexus:           true,
  dreamnet:        true,
};

/** Read a declared scale off a catalog entry; undefined when absent or unrecognized (the caller then defaults patience). */
export function parseMeshScale(s: string | null | undefined): MeshScale | undefined {
  return typeof s === "string" && (MESH_SCALES as readonly string[]).includes(s) ? (s as MeshScale) : undefined;
}

// The wiki canon/draft URI builders live in wiki-recipe.ts (wikiBagUri /
// wikiDraftBagUri). The bag/wiki/cid minters they build on sit above the Content
// plane consts (those consts call bagUri at module-init, so the minters precede them).

// ── Daemon bag + Persona bag ─────────────────────────────────────────────────

/** The vessel's daemon document — `bags/daemon`, SOVEREIGN-per-vessel and never shared across vessels. It holds vessel
 *  state (bindings, the bag-doc ledger); it carries no canon role
 *  (the daemon wiki's canon follows the worn face, `daemonFaceCanonBag`) and no mirror. */
export const DAEMON_BAG_ID    = bagUri("daemon");
/** The vessel's private home: hosts address the secret home by bag coordinate; pages never mount it. */
export const SECRET_HOME_ID = bagUri("secret");
/** Where a verb's answers title (`answer-home`): the vessel's memory, no bag, no document, no recipe and no mirror. */
export const ANSWER_HOME_ID = "lar:///ha.ka.ba/vessel/answers";

/** The hand's store titles its lei, returns and tessera halves here, resting in sealed custody (`hand-records.json`).
 *  The volatile hand alerts title separately under `$:/temp/lares/hand/`; they carry no custody records. */
export const HAND_STORE_URI_PREFIX = "$:/lares/hand/";

/** True for a title that starts with `HAND_STORE_URI_PREFIX` as spelled, or resolves under it through a dot segment. */
export function isHandStoreUri(title: string): boolean {
  return title.startsWith(HAND_STORE_URI_PREFIX) || resolvedTitlePath(title).startsWith(HAND_STORE_URI_PREFIX);
}

export { resolvedTitlePath };

/** e.g. flowUri("crystal") → "lar:///ha.ka.ba/lararium/daemon/flows/crystal" — a Flow's
 *  pet-name IS its address: a callable, composed cap-stack tiddler in the daemon bag. */
export function flowUri(petname: string): string {
  return `${DAEMON_BAG_ID}/flows/${petname}`;
}

/** The persona NAMESPACE — two jobs, and a reader who fuses them will look for a bag that does not exist.
 *
 *  The word is deliberate. SDSI's ruling on this exact shape reads "a NAMESPACE, not a super-key" — a place
 *  local names hang from, carrying no authority of its own. Calling it a ROOT would claim the opposite and
 *  name the very thing canon forbids above a person's compartments.
 *
 *  ① The TITLE prefix every PersonaGroup plane uses INSIDE its own document: the signer pin, the KEL
 *     prefix, the selves, the binding records all spell `persona/...` whichever plane holds them. Titles
 *     resolve verbatim within a document and the composite finds one by walking layers, so every plane
 *     carries the same internal shape regardless of the bag it answers to.
 *  ② The STEM a plane's own bag id extends — `personaBagIdFor` derives `persona-<tag>` from that group's
 *     doc id, and `isPersonaBagId` matches the family by that shape rather than by any fixed id.
 *
 *  It NAMES NO BAG on its own. A vessel holds one plane per PersonaGroup it stands in, each seeded,
 *  mounted, registered and reached under its own derived name; nothing answers to the bare stem. */
export const PERSONA_NAMESPACE    = bagUri("persona");

// ── Recipe + bag descriptor URI builders ──────────────────────────────────

/** e.g. recipeUri("lararium", "default") → "lar:///ha.ka.ba/lararium/recipes/default" */
export function recipeUri(root: string, name: string): string {
  // Root-aware: a full bag URI (`bags/x`) passes through; a bare slug normalizes to the bag root.
  const base = root.startsWith("lar:") ? root : bagUri(root);
  return `${base}/recipes/${name}`;
}

/** e.g. bagDescriptorUri("lar:///ha.ka.ba/bags/lararium") → "lar:///ha.ka.ba/lararium/descriptor" */
export function bagDescriptorUri(bagId: string): string {
  return `${bagId}/descriptor`;
}

// ── Social plane URI builders ──────────────────────────────────────────────

// ── INNER PATHS — a title names its own record, never the entity holding it ──────────────────────
//
// AN ADDRESS CARRIES THREE SLOTS, EACH NAMED ONCE: the HOME (whose house), the ENTITY
// (`{bags,wikis}/@name` — the only place `@` stands), and the INNER PATH. These build the third.
//
// A title carries NO `@` and NO entity. The bag a record lands in is the face's own `@…-<tag>`, and the
// doc the caller writes already names it — so a title that repeated it would say the entity
// twice and fuse two slots into one string. Keeping the inner path free of the entity is also what lets
// one internal shape serve every face: a record written on one persona's plane reads identically on the
// next, because nothing in its title knows which plane it sits in.
// The INNER namespace each record kind gathers under — the prefix a lister folds by, and the stem every
// builder below extends. Distinct from the `*_NAMESPACE` bag addresses: those name the ENTITY a record
// lands in, these name the record's own path INSIDE it, and a lister that folds by a bag address finds
// nothing because no title carries one.
export const IDENTITIES_INNER = stableLarUri("identities");
export const CIRCLES_INNER    = stableLarUri("circles");
export const SESSIONS_INNER   = stableLarUri("sessions");
export const INTENTS_INNER    = stableLarUri("intents");

/** identityTiddlerUri("did:key:z…") → "lar:///ha.ka.ba/identities/did:key:z…" */
export function identityTiddlerUri(did: string): string {
  return `${IDENTITIES_INNER}/${did}`;
}

/** circleTiddlerUri("admins") → "lar:///ha.ka.ba/circles/admins" */
export function circleTiddlerUri(id: string): string {
  return `${CIRCLES_INNER}/${id}`;
}

/** sessionTiddlerUri("sess-abc") → "lar:///ha.ka.ba/sessions/sess-abc" */
export function sessionTiddlerUri(id: string): string {
  return `${SESSIONS_INNER}/${id}`;
}

/** sessionEventLogUri("sess-abc") → "lar:///ha.ka.ba/sessions/sess-abc/events" */
export function sessionEventLogUri(sessionId: string): string {
  return `${SESSIONS_INNER}/${sessionId}/events`;
}

/** deviceDelegationUri(opDid, devDid) → "lar:///ha.ka.ba/identities/{opDid}/devices/{devDid}" */
export function deviceDelegationUri(personaRootDid: string, deviceDid: string): string {
  return `${IDENTITIES_INNER}/${encodeURIComponent(personaRootDid)}/devices/${encodeURIComponent(deviceDid)}`;
}

/** nexusTrustUri("abcdef…") → "lar:///ha.ka.ba/identities/trust/nexus/abcdef…" */
export function nexusTrustUri(nexusPubkey: string): string {
  return `${IDENTITIES_INNER}/trust/nexus/${nexusPubkey}`;
}

// ── The nexus plane — a confederation's per-Nexus faces (causal island) ──────
// A Nexus is a confederation of lararia (PersonaGroup → MeshCabal → Nexus), a causal
// island: no global now, no global registry (canon: causal-islands, oracle-governance).
// Each face keys by the confederation's nexus-pubkey (the MeshCabal key), so it scopes
// to ONE island; crossing to another Nexus re-announces onto that island's own faces.

/** The `nexus` bag root — the confederation plane, one sub-tree per nexus-pubkey. */
export const NEXUS_DOC_URI = bagUri("nexus");

/** nexusRegistryUri("abcdef…") → "…/bags/nexus/abcdef…" — the confederation's MEMBERS roster (its lararia). */
export function nexusRegistryUri(nexusPubkey: string): string {
  return `${NEXUS_DOC_URI}/${nexusPubkey}`;
}

/**
 * nexusHandlesUri("abcdef…") → "…/bags/nexus/abcdef…/handles" — the per-Nexus WHO face: the announced
 * Handles known in this confederation. A DISTINCT doc from the members registry (WHO ⊥ the lararia roster),
 * sibling to it under the same nexus-pubkey. Handle-cards ride it as tiddlers keyed by their own nym (the
 * portable identity KIND), while this doc URI carries the island-scoped REACH — so the same card re-announces
 * onto another Nexus's handles-face under a stable key. Federates read-open within the island; never global.
 *
 * This URI doubles as the WHO face's ORACLE-KEY on the PUBLIC plane: a crossroads-plane tiddler at this key holds
 * the face doc's automerge: URL (resolveCatalogEntry), so a stranger resolves the per-Nexus WHO board through
 * the crossroads plane without standing in any operator's grant graph (canon: lararium/docs/crossroads).
 */
export function nexusHandlesUri(nexusPubkey: string): string {
  return `${NEXUS_DOC_URI}/${nexusPubkey}/handles`;
}

// ── Social plane doc-type aliases + empty constructors ────────────────────

/** IdentitiesDoc — each principal = one tiddler at identityTiddlerUri(did). */
export type IdentitiesDoc = LarDoc;
/** CirclesDoc — each group = one tiddler at circleTiddlerUri(id). */
export type CirclesDoc = LarDoc;
/** SessionsDoc — each session = one tiddler at sessionTiddlerUri(id). */
export type SessionsDoc = LarDoc;
export type IntentsDoc = LarDoc;

export function emptyIdentitiesDoc(): IdentitiesDoc { return emptyLarDoc(); }
export function emptyCirclesDoc(): CirclesDoc       { return emptyLarDoc(); }
export function emptySessionsDoc(): SessionsDoc     { return emptyLarDoc(); }
export function emptyIntentsDoc(): IntentsDoc       { return emptyLarDoc(); }

// ── DreamNet identity lattice ────────────────────────────────────────────
// Two levels:
//   PersonaGroup  — one face's devices, a Keyhive GROUP (`KeyhiveProvider.createGroup`). Its id comes from
//                   Keyhive's own CSPRNG, so no URI seeds it.
//   MeshCabal     — the faces tending one Nexus, a Keyhive DOCUMENT whose ChangeId this URI seeds
//                   (PersonaGroup → MeshCabal).

/**
 * Sentinel URI for the kahu CABAL's membership document — the kuleana-bearing tenders of one nexus-mesh,
 * each a PersonaGroup member of it.
 *
 * It names the CABAL, never the QUORUM. The document holds members and nothing else: no threshold, no AID,
 * no succession. The quorum's seats — the keys and threshold a charter epoch authorizes — ride
 * `KahuQuorumSeats` off the charter, and membership here grants none of them.
 *
 * The name says a ROLE, never a rank. Membership carries the tending a Nexus lives by; it confers no tier
 * above anyone, and its members hold no power over each other that the membership graph does not already
 * carry. Any name here that reads as an office — administrator, owner, root — would import an authority the
 * membership does not hold, so the slot names what its members DO.
 *
 * The URI's digest seeds the Keyhive document's ChangeId (`changeIdForBag`), so it rides Keyhive's own
 * signed events in every archive that holds the document. It renames only by a deliberate re-key.
 */
export const MESH_CABAL_SENTINEL_URI   = stableLarUri("sentinel/kahu-cabal");

// PersonaGroup-identity tiddlers rest in the `persona` namespace: they name the operator's veiled
// identity (the PersonaGroup), the membership-sync surface. The MeshCabal's (nexus-affiliation, never
// PersonaGroup identity) rests under the daemon bag.
/**
 * One membership entry — this vessel stands in that PersonaGroup. Keyed by the plane's derived tag, text
 * carrying the group's own id, so the family reads back without an order or an index to maintain.
 *
 * A LIST OF A PERSON'S GROUPS IS PERMITTED HERE, AND ONLY HERE. Canon's single-bit test: local-only reads
 * as COLLECT (unlinkable); published reads as MERGE (links every self). This list lives on the vessel's own
 * disk and crosses no wire — a vessel plainly must know which compartments it carries in order to carry
 * them. What stays forbidden is presenting it: the moment such an index reaches a board, a payload or a
 * probe answer, it becomes the correlation key the vault exists to withhold.
 */
export const PERSONA_MEMBERSHIP_PREFIX = `${PERSONA_NAMESPACE}/membership`;

/** The membership entry naming one PersonaGroup this vessel stands in. */
export function personaMembershipUri(planeTag: string): string {
  return `${PERSONA_MEMBERSHIP_PREFIX}/${planeTag}`;
}

/** The prefix every OWN-PERSONA self tiddler sits under — the human's labels for their own faces, one per
 *  handle-index. The persona plane rides the PRIVATE tier: the self-slot FLEET-syncs it same-operator, and the
 *  DeterministicFederationGate never volunteers it to a cross-operator, so these labels reach the human's own
 *  devices and no stranger. */
export const PERSONA_SELVES_PREFIX         = `${PERSONA_NAMESPACE}/selves`;
/** personaSelfTiddlerUri(2) → "…/bags/persona/selves/h2" — one tiddler per own persona. */
export function personaSelfTiddlerUri(handleIndex: number): string {
  return `${PERSONA_SELVES_PREFIX}/h${handleIndex}`;
}
/** Read a handle-index back off a self tiddler title, or null when the title names something else. */
export function handleIndexFromSelfTiddlerUri(title: string): number | null {
  if (!title.startsWith(`${PERSONA_SELVES_PREFIX}/h`)) return null;
  const n = Number(title.slice(`${PERSONA_SELVES_PREFIX}/h`.length));
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

// ── personal / draft binding tiddler prefixes ───────────────────────────
// The (PersonaGroup × recipe-fingerprint) → docUrl bindings live as tiddlers
// under these prefixes (now persona-namespaced — PersonaGroup-scoped, cross-device).
// One fingerprint produces a personal and a draft binding that share a lifecycle. A FACE's binding tiddler rides at
// `${PREFIX}/${group}/${fingerprintHex}` and the faceless floor's at `${PREFIX}/${fingerprintHex}` (`slotBindingKey`);
// its `text` carries the bound URL.
// Canon: lar:///ha.ka.ba/lararium/api/personal-slot#/core-claim
export const PERSONAL_BINDINGS_PREFIX = `${PERSONA_NAMESPACE}/personal-bindings`;
export const DRAFT_BINDINGS_PREFIX    = `${PERSONA_NAMESPACE}/draft-bindings`;

/**
 * The title of one (PersonaGroup × recipe-fingerprint) binding tiddler. The daemon document serves every face a vessel holds and
 * two faces can read one canon (one fingerprint), so a seated face's tiddler carries its group; a tiddler with no group names the
 * faceless floor's document, which the Lift moves under the face that seats.
 */
export function slotBindingKey(prefix: string, fingerprint: string, group?: string | null): string {
  return group ? `${prefix}/${encodeURIComponent(group)}/${fingerprint}` : `${prefix}/${fingerprint}`;
}

// ── Well-known bag slot IDs ────────────────────────────────────────────────
// Six root docs (two planes) + in-memory leaves.
// Bag ID = lar: URI of the owning Automerge doc.

/**
 * Vessel-wide system bag URIs. These exist once per vessel and serve all wikis.
 *
 * Per-wiki recipe slots (`temp`, `draft`, `@<wiki-slug>`, library bags) live
 * in `wiki-recipe.ts` — slot URIs in the same lar:///ha.ka.ba/bags/<name>
 * namespace. Structural slots arrive as typed IslandGrants on the manifest;
 * the live `lares` and `lararium` documents rest in the Kahu realm (the realm's standing registration names them, no
 * registry tiddler does); every other library bag resolves island-side from the catalog registry.
 */
export const BAG_IDS = {
  floor:      FLOOR_DOC_URI,
  lararium:   LARARIUM_DOC_URI,
  catalog:    CATALOG_DOC_URI,
  lares:      LARES_DOC_URI,
  crossroads: CROSSROADS_DOC_URI,
} as const;

// THE TITLE LAW rides this module's door: a session-form URI never stands as a storage key
// (`title-law.ts`). A pure reader (`@lararium/mesh/lar-uris`) and the barrel both reach it here.
export { SESSION_FORM_TITLE_CODE, SessionFormTitleRefusal, assertStorableTitle, larUserinfoOf, storableTitleFault } from "./title-law.js";

/** Decode the island-built event envelope; the arguments cannot claim its origin. */
export function islandEventAsk(listenable: string, payload: Record<string, unknown>) {
  if (typeof payload["verb"] !== "string") return null;
  const origin: "channel" | "surface" | "content" = payload["origin"] === "channel" || payload["origin"] === "surface" ? payload["origin"] : "content";
  return { verb: payload["verb"], args: verbArgsFromPayload(payload), requestedBy: typeof payload["requestedBy"] === "string" ? payload["requestedBy"] : listenable, listenable, ...(typeof payload["fromUri"] === "string" ? { fromUri: payload["fromUri"] } : {}), origin };
}

/** The listenables the noi crossing fires under (`@lararium/tw5` papalohe-cross.ts): the msg's crossing, and its arrival's answer home. */
export const NOI_LISTENABLES: ReadonlySet<string> = new Set(["papalohe-cross", "papalohe-arrived"]);
/** The msg fields a crossing carries by its shape (`@lararium/tw5` papalohe-cross.ts `CARRIED`, and the origin's `from-space`). */
const NOI_FIELDS: ReadonlySet<string> = new Set(["msg-from", "msg-to", "listenable", "subscribable", "caused-by", "from-space"]);
/**
 * THE CARRY CROSSES WHOLE (codex.hears.its-hum): a crossing carries its wire's `carry` beside the shape (a one-shot msg's `note` and
 * `about`, a standing wire's own fields), so the shape reads any plain field name a msg may carry. These name no carry: the fields
 * papalohe-cross.ts keeps home (the title and text, `place`, the pass's receipts, the clock stamps, `bag`), and the fields that
 * would make a msg record act in the far wiki (`tags`, `type`, `list`, a draft's). A plain name reads lowercase, hyphen-joined.
 */
const NOI_NO_CARRY: ReadonlySet<string> = new Set(["title", "text", "place", "fired", "crossed", "unreached", "answered", "unanswered", "created", "modified", "revision", "bag", "tags", "type", "list", "draft-of", "draft-title"]);
const PLAIN_FIELD = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** A crossing's field: the shape's own, or a plain carry. An answer home carries `crossed` alone (its receipt). */
const crossingField = (k: string): boolean => NOI_FIELDS.has(k) || (PLAIN_FIELD.test(k) && !NOI_NO_CARRY.has(k));

/**
 * THE CROSSING PRESENTS AS THE HOUSE THAT CARRIES IT (noi, lar:///ha.ka.ba/lares/api/pono/reaction-graph#/yin-collapse-target).
 * A pool island's kilo `wire` pass fires one `tiddler-put` per crossing, and the island event carries no presenter: read bare, its
 * listenable stood as the presenter, which no verifier answers, so the far record never landed and nothing said so. The vessel
 * that hosts the island carries the crossing under its worn face: this reads the ask as noi's ONE shape (its listenable, the
 * verb `tiddler-put`, a `recipe`, a papalohe msg title, and the msg fields alone) and answers it presented by `presenter`, ON THE
 * VESSEL'S OWN CHANNEL (`origin: "channel"`); any other ask answers null, and rides as the island named it.
 *
 * THE CHANNEL, NOT THE CONTENT. The daemon's content fence lets the mounted face wear a verb only off the vessel's own channel or
 * a person's surface act: a `content` ask naming the worn face reads as an unsigned synced claim and refuses
 * `content-mounted-only`, into the answer store alone (noi.lands.the-far-record traced it on a real vessel: `fired` stood, the
 * far record never did). The vessel reads the crossing's narrow shape here, so the place it makes is its own act; the island's
 * fire stays a content event, and no other content ask gains the channel.
 */
export function noiAsk(ask: ReturnType<typeof islandEventAsk>, presenter: string): NonNullable<ReturnType<typeof islandEventAsk>> | null {
  if (ask === null || !NOI_LISTENABLES.has(ask.listenable) || ask.verb !== "tiddler-put" || ask.origin !== "content" || presenter === "") return null;
  const args = ask.args as Record<string, unknown>;
  const { recipe, title, fields } = args;
  if (Object.keys(args).some((k) => k !== "recipe" && k !== "title" && k !== "fields")) return null;
  if (typeof recipe !== "string" || recipe === "" || typeof title !== "string" || !title.startsWith("lar:///") || !title.includes("/msg/")) return null;
  if (fields === null || typeof fields !== "object" || Array.isArray(fields)) return null;
  const named = Object.entries(fields as Record<string, unknown>);
  if (named.length === 0 || named.some(([, v]) => typeof v !== "string")) return null;
  if (ask.listenable === "papalohe-arrived" ? named.some(([k]) => k !== "crossed") : named.some(([k]) => !crossingField(k))) return null;
  return { ...ask, requestedBy: presenter, origin: "channel" };
}

/**
 * THE ONE READING EVERY VESSEL GIVES A POOL ISLAND'S EVENT: the ask `islandEventAsk` reads, with the noi crossing presented as the
 * worn face (`0x<atom key>`, `noiAsk`). The node vessel and the browser vessel both place what this answers, so a crossing a
 * browser-booted island fires lands at the far space as it does from a node, and reads `crossed` there, never `fired` alone.
 * A vessel that wears no face (`wornAtomKey` null) places the ask as the island named it.
 */
export function islandEventPlaced(listenable: string, payload: Record<string, unknown>, wornAtomKey: string | null | undefined): ReturnType<typeof islandEventAsk> {
  const read = islandEventAsk(listenable, payload as Parameters<typeof islandEventAsk>[1]);
  return noiAsk(read, wornAtomKey ? `0x${wornAtomKey.replace(/^0x/, "")}` : "") ?? read;
}

export const LARES_LARARIUM_FORGE_PLUGIN_URI = `${HOUSE_PLUGINS_PREFIX}lares/lararium-forge`;
