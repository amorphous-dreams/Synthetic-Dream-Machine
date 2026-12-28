/**
 * door-verbs — EVERY DOOR'S SUB-VERBS, as plain words (`verb-table.ts` names their shape). Each command's own dispatcher reads its table from
 * here, and the command registry (`bin/lares.ts`) reads the same tables without loading one command: a line loads the command it names alone.
 */
/** The verbs the floor door answers: the ledger it reads, a run it admits and meters, a stop of a held run. */
export const FLOOR_VERBS = ["ledger", "run", "stop"] as const;
/** The verbs this door wraps itself; every other verb passes through to the vendored CLI and its own parser. */
export const MEMPALACE_OWN_VERBS = ["install", "status", "quiesce", "resume", "help"] as const;
/** Every verb the spirit door answers. */
export const SPIRIT_VERBS = ["help", "om", "ah", "hum", "otakiage"] as const;
export const BAG_VERBS = ["help", "compact", "census", "cas", "show", "declare", "home", "repo", "share"] as const;
/** Every verb the cabal door answers. */
export const CABAL_VERBS = ["face", "vouch", "join", "feed", "clock"] as const;
/** Every verb the circle door answers. */
export const CIRCLE_VERBS = ["add", "card", "remove", "list"] as const;
/** Every verb the edge door answers. */
export const EDGE_VERBS = ["settle", "cosign", "kapae", "un-kapae"] as const;
/** The fleet door answers one group, `join`, and the group its acts. */
export const FLEET_VERBS = { join: ["offer", "request", "answer", "land", "abandon"] } as const;
/** Every verb the handle door answers. */
export const HANDLE_VERBS = ["publish", "rotate", "burn", "verify-attestation", "attest"] as const;
/** The one verb the herm door answers (bare, it stands the herm). */
export const HERM_VERBS = ["relay-rotate"] as const;
/** Every verb the hooks door answers. */
export const HOOKS_VERBS = ["help", "pause", "resume", "status"] as const;
/** Every verb the host door answers (bare, it reads the host's state). */
export const HOST_VERBS = ["roll", "invite"] as const;
/** Every verb the intent door answers. */
export const INTENT_VERBS = ["issue", "show", "ask", "answer", "claim", "takeover", "release", "cancel", "supersede", "release-root", "delegate", "delegate-revoke", "delegations", "keeper-cosign"] as const;
/** Every verb the intent-relay door answers. */
export const INTENT_RELAY_VERBS = ["enable", "disable", "status", "rotate"] as const;
/** Every verb the kahua door answers (`list` answers only to name its move to `get`). */
export const KAHUA_VERBS = ["propose", "lift", "withdraw", "carry", "get"] as const;
/** Every verb the law door answers. */
export const LEI_VERBS = ["show", "kui", "unstring", "restring", "land", "terms"] as const;
/** Every verb the library door answers. */
export const LIBRARY_VERBS = ["list", "show", "acquire", "move", "verify", "index", "path"] as const;
/** The one verb the mcp door answers. */
export const MCP_VERBS = ["aho"] as const;
/** Every verb the meme door answers; `offer` names its own (bare `offer <uri…>` makes one). */
export const MEME_VERBS = { normalize: null, check: null, sitting: null, project: null, promote: null, offer: ["show"] } as const;
/** The one verb the oracle door answers. */
export const CAST_DOOR_VERBS = ["cast"] as const;
/** Every verb the persona door answers; `recovery-contact` names its own. */
export const PERSONA_VERBS = {
  new: null, list: null, sync: null, reissue: null, lease: null,
  "recovery-contact": ["offer", "show", "enrol", "view"], provisional: null, confirm: null, view: null, "raise-sign": null,
} as const;
export const KAPAE_VERBS = ["raise", "lower", "flag"] as const;
/** Every verb the trust door answers, and every verb its brake (`kapae`) answers. */
export const TRUST_VERBS = ["list", "prepare", "commit", "drop", "orphan"] as const;
/** Every verb the realm door answers. */
export const REALM_VERBS = ["rename", "move", "list"] as const;
/** Every verb the rite door answers (`kūkulu` reads as `kukulu`; `hoala`, hoʻāla, and `down`, the host shim walks itself). */
export const RITE_VERBS = ["hoala", "down", "kukulu", "keep", "keep-cut", "tend", "mempalace", "begin", "offer", "land", "receipts"] as const;
export const SENSE_VERBS = ["search", "relate", "structure", "status", "trial-run", "setup", "recall", "refresh", "capture", "pour", "teardown", "worldline", "telemetry", "meta", "analyze", "plane-record", "quiesce", "resume", "holders", "roster", "reconcile", "build", "harden", "retire", "un-retire", "purge"] as const;
/** Every verb the sensorium door answers. */
export const SENSORIUM_VERBS = ["help", "run", "open", "query", "ls", "keep", "dissolve", "name", "propose-name", "names", "accept-name"] as const;
/** The acts this door carries. */
export const SHORE_ACTS = ["list", "restore", "remove", "settle", "flush", "log"] as const;
/** Every verb the surface door answers. */
export const SURFACE_VERBS = ["init", "check", "open", "commit", "face"] as const;
export const TUNNEL_VERBS = ["read", "tend", "verify", "undo"] as const;
/** Every verb the vault door answers. */
export const VAULT_VERBS = ["status", "lock", "bind", "unbind", "backup", "restore", "recard"] as const;
export const VESSEL_SUBS = ["unbound", "rotate", "stand", "stop", "breath", "read", "release", "floor", "roster", "census", "fresher", "request", "rite", "end"] as const;
/** Every verb the walk door answers (bare, it reads the walk's state). */
export const WALK_VERBS = ["take", "invite"] as const;
/** lar:///engine.residency.resolves draws layer readings outside this whole-wiki verb table. */
export const WIKI_VERBS = ["help", "init", "retire", "share", "switch", "hold", "release", "add-bag", "remove-bag", "rotate-recipe", "prune-stale", "render", "parse", "status"] as const;
/** Every verb `lares nexus approve` answers. */
export const NEXUS_APPROVE_VERBS = ["open", "sign", "check"] as const;
/** Every verb the nexus door answers; `approve` names its own. */
export const NEXUS_VERBS = {
  seal: null, kapae: null, un_kapae: null, contract: null, revoke: null, carry: null, uncarry: null, members: null,
  "accept-carriage": null, "admit-take": null, "carry-for": null, "carry-take": null, posture: null, rite: null, kahuli: null,
  publish: null, offering: null, approve: NEXUS_APPROVE_VERBS, cabal: null, release: null, "realm-bag": null, "realm-bags": null,
} as const;

/** Promotion doors the bare CLI call routes through the same host act seam as residency acts. */
export const PROMOTION_HOST_ACTS: Readonly<Record<string, { readonly command: "trust" | "kapae"; readonly action: string }>> = Object.freeze({
  "lar:///realm.kapae.flags": { command: "kapae", action: "flag" },
  "lar:///realm.kapae.lowers": { command: "kapae", action: "lower" },
  "lar:///realm.kapae.raises": { command: "kapae", action: "raise" },
  "lar:///realm.offer.commits": { command: "trust", action: "commit" },
  "lar:///realm.offer.drops": { command: "trust", action: "drop" },
  "lar:///realm.offer.orphans": { command: "trust", action: "orphan" },
  "lar:///realm.offer.prepares": { command: "trust", action: "prepare" },
  "lar:///realm.offer.reads": { command: "trust", action: "list" },
});
