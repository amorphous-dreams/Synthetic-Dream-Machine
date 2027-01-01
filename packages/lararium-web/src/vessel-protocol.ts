/**
 * vessel-protocol — the typed messages between the page's main thread and the vessel worker's thread
 * (lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-shape).
 *
 * The vessel worker runs `openBrowserVessel` unchanged; each `BrowserVesselOptions` callback maps one to one onto a message
 * here, and each result member the page reads maps onto a request with its reply. This module imports types alone; what it
 * holds at run time: the declared message table, the protocol's content address and the skew refusal (see THE PROTOCOL NAMES
 * ITSELF below).
 *
 *   option / result member            message
 *   ───────────────────────────────── ─────────────────────────────────────────────
 *   onPhase                           vessel → page  `phase`
 *   the wait board                    vessel → page  `waits{waits}` (every wait a person may end, each time the standing moves)
 *   onHome                            vessel → page  `home`
 *   onCoherence                       vessel → page  `coherence`
 *   onPortMessage                     vessel → page  `port-msg` (a placement the vessel refused: `port:refused`)
 *   askCustody / askWardRoute         vessel → page  `ask{askId, kind, act, words}` and `ask:settled{askId}`; page → vessel
 *                                     `ceremony:port{askId, port}` (one end of the ceremony's channel, transferred, never read)
 *                                     or `ceremony:refused{askId, refusal}`
 *   pageLife                          page → vessel  `page:life`
 *   openWiki                          page → vessel  `open-wiki`, answered by `reply` (null, or why the wiki stays shut)
 *   readAddress                       page → vessel  `read:address`, answered by `reply` (the wiki and title it names, or why none answers)
 *   ports.place / ports.close         page → vessel  `port:place` / `port:close` (a page's port road)
 *   readFloor                         page → vessel  `read:floor`, answered by `reply`
 *   identity, wiki, connectionState   vessel → page  `status{vessel, connection}`
 *   the fleet-join door               page → vessel  `join:offer{text, name?}` / `join:answer{text}` / `join:abandon{face}`, answered by `reply`
 *   a boot that stops                 vessel → page  `ended{why, refusal?}` (`store-owned`: another worker owns the store)
 *   the console door                  page → vessel  `verb{argv}`, answered by `reply` (`console-lines.ts`: a held verb's exact
 *                                     path alone crosses, never a word past it, so no secret rides this message)
 *
 * THE SESSION (`@lararium/browser` vessel-sessions.ts). The port opens one session at `hello`; the vessel answers
 * `greeting{ownerEpoch, sessionId, lifetimeLock}` (an earlier greeting the hello names and this vessel did not mint reads
 * `refused` by name, and the session opens afresh). The page holds `lifetimeLock` for its life and says `session:armed`, so
 * the vessel hears a lost tab when the platform hands it that lock. The vessel sends no ping and decides no tab absent by silence; the page still answers a `ping` with `pong`. The session admits only by its own unlock; `status{floor}` names the vessel's floor state.
 * The hello names the face the tab selected (`face`, a PersonaGroup); the session wears it and admits by THAT face's own
 * unlock, and `status{face}` hands the admitted face back for the tab to keep as its selection.
 *
 * THE PROTOCOL NAMES ITSELF BY ITS CONTENT, NEVER BY A COUNT. Two tabs can run different builds after a deploy, and a
 * follower tab's port reaches the owner tab's vessel worker. So the hello carries `protocol` and the greeting
 * answers with its own: the SHA-256 of the declared message table (`VESSEL_PROTOCOL_TABLE`), every tag with every field it
 * carries. Two builds whose tables hash alike speak; two that differ refuse `protocol-skew` on whichever side reads the other's
 * name first, and the refusal names a cure a person can act on in the moment (reload or close the other tabs, so every tab
 * runs one build). Tabs that carry different lands of this table refuse each other BY DESIGN: each land that adds or removes
 * a field moves the hash. A hash orders nothing, so neither side ranks its build above the other's; no clock and no
 * counter enters. `VESSEL_PROTOCOL` pins that hash in source, so a moved table shows in the diff, and
 * `tests/vessel-protocol-version.test.ts` holds the pin to the table.
 *
 * THIS PORT CARRIES NO ANSWER BYTES. The answer to a custody or ward ask travels from the ceremony document down its own
 * brokered port (`ceremony-protocol.ts`) straight to this vessel worker; the page mints that port's channel and keeps neither end.
 */
import type { FaceDevice } from "@lararium/keyhive/lost-device";
import type {
  BootCustodyVerdict, BrowserConnectionSnapshot, CoherenceFrameWithRev, PageLife, WaitingFleetJoin,
} from "@lararium/browser/page";
import type { CeremonyAskKind } from "./ceremony-protocol.js";
import type { StandingWait } from "@lararium/mesh/nalu";
import type { FloorAnchor } from "@lararium/mesh/hearth-floor-pins";
import type { GenesisSeed } from "@lararium/mesh/genesis-doc";

/** What the page hands the vessel worker to boot on: public inputs alone (URLs, the served seed, the arrival's carriage). */
export interface VesselBoot {
  readonly idbName: string;
  readonly hostId: string;
  readonly wikiId: string;
  /** The seed the seeding peer served this load, and where its CAS files answer. Both stay absent where the peer served none and this
   *  browser stood a vessel before: the vessel then opens on the founding record and the files it holds (`page/seeding-peer.ts`). */
  readonly genesisSeed?: GenesisSeed;
  readonly genesisCasBaseUrl?: string;
  readonly workerScriptUrl: string;
  readonly relayUrl?: string;
  readonly floorCard?: string;
  readonly floorAnchor?: FloorAnchor;
  /** THE FOUNDING ACT (the page's founding door, an act on its own surface, never a URL): this person asks the vessel to found a face of its own over its veil floor. Absent, the
   *  vessel stays at its floor until a fleet join overlays a face. `beside` names the faces that stood when the person asked, and founds one more. */
  readonly foundFace?: true | { readonly beside: readonly string[] };
  /** THE PET NAME THE FOUNDED FACE WEARS, as the person typed it at the page's founding door: every face wears one, so a founding
   *  ask that carries none refuses `face-needs-a-pet-name` before any vessel lights. */
  readonly faceName?: string;
}

/** The vessel's floor state, a public enum: `floor` (locked: public readings alone, `signer-unavailable` on asks), `lighting`, `lit`. */
export type VesselFloor = "floor" | "lighting" | "lit";

/** The seed's resting state, named and never its bytes. */
/** `open-veil`: an unbound veil floor: no face worn and no slot bound, so the vessel's key rests open
 *  (the-veil-ladder#/the-base-model, the throwaway rung). */
export type SeedRest = "absent" | "wrapped-prf" | "wrapped-passphrase" | "open" | "open-veil";

/** Public readings alone. */
export interface VesselStatus {
  readonly custody?: BootCustodyVerdict["reading"];
  /** The face (PersonaGroup) the session wears once admitted, public: the tab keeps it as its own selection. */
  readonly face?: string;
  /** The face the person pressed "wear" for in this tab's Personas pane: the page keeps it as its selection and loads again under it. */
  readonly wearNext?: string;
  /** True while this session's face stands lit and the vessel wears another; false once the vessel wears this session's face. */
  readonly unworn?: boolean;
  readonly floor?: VesselFloor;
  /** Another tab's act stood the vessel again and this session's face lights in it: the page joins its own wiki there once more. */
  readonly stoodAgain?: true;
  /** Every fleet join that waits in this browser, whole each time: read before any unlock, and again as one moves. */
  readonly joins?: readonly WaitingFleetJoin[];
  readonly seedRest?: SeedRest;
  /** The key class of a passkey wrap, where `seedRest` reads `wrapped-prf`. */
  readonly seedWrapClass?: string;
  readonly connection?: BrowserConnectionSnapshot;
  /** The canon this vessel stands on (browser `canonStandingOf`), whole CIDs: the floor it mounts, the engine it serves, and the
   *  floor its seeding peer offers where that differs and rests whole in this store (null where none waits); `peer` names the
   *  floor the peer's seed named once its files rested whole (equal to `floor` where the peer stands on this vessel's canon). */
  readonly canon?: { readonly floor: string | null; readonly engine: string | null; readonly waiting: string | null; readonly peer: string | null;
    /** The floor a go-back returns this vessel to at its next boot (null: no take of this vessel's rests), and the floor its take names for the next boot where that differs from `floor`. */
    readonly left: string | null; readonly taken: string | null };
  readonly vessel?: {
    readonly verifyingKey: string;
    readonly did: string;
    readonly activeWikiId: string;
    /** The wiki the vessel stands in for on its floor wiki, waiting on a face: its own line (`wiki-awaits-face`), or absent. */
    readonly wikiAwaits?: string;
    readonly wikiDocUrl: string | null;
    readonly floorDocUrl: string | null;
  };
}

/** A refusal as it crosses: its name, its words and, for a fleet join, its named refusal. */
export interface VesselError { readonly name: string; readonly message: string; readonly refusal?: string }

export type JoinOfferReply = { readonly kind: "request"; readonly text: string };
/** `face` names the PersonaGroup the landed join joins: the tab selects it, so its next hello wears it. */
/** leaf-fleet (Leaf-Wright): the root holder's replies. `faces` lists the faces this browser holds a root for; a file reply carries one file's text. */
export type FleetRootFacesReply = { readonly kind: "faces"; readonly faces: readonly { readonly personaGroup: string; readonly label: string }[] };
/** The devices of one face as this browser reads them, and what an act over one of them did. `went` counts the guests the ended device alone had let in. */
export type FaceDevicesReply = { readonly kind: "devices"; readonly devices: readonly FaceDevice[]; readonly ended?: { readonly did: "ended" | "already-ended"; readonly went: number } };
/** One face's backup file, sealed, and how many people its names book carries: null where that book stands on another device. */
export type FaceBackupReply = { readonly kind: "backup"; readonly file: Uint8Array; readonly people: number | null };
export type FleetRootFileReply = { readonly kind: "offer" | "answer" | "seat-request" | "seat-grant"; readonly text: string };
export type FleetSeatLandReply = { readonly kind: "seat-kept"; readonly face: string };
/** The active wiki's working layer as this vessel mounted it: the slug, and the document the vessel's composite reads it from. */
export type WorkingLayerReadingReply = { readonly kind: "working-layer"; readonly slug: string; readonly bagId: string; readonly documentUrl: string | null };
export type JoinAnswerReply = { readonly kind: "landed"; readonly signerDid: string; readonly face: string };
export type JoinAbandonReply = { readonly kind: "abandoned"; readonly face: string };

export type PageToVessel =
  /** `protocol` names the build's message table by its hash (`VESSEL_PROTOCOL`); a vessel that holds another refuses `protocol-skew`.
   *  `face` names the PersonaGroup the tab selected for this session (absent: the one face the store names, or none). A hint
   *  grants nothing: that face's own unlock admits the session. */
  | { readonly t: "hello"; readonly protocol: string; readonly tabSession: string; readonly boot: VesselBoot; readonly face?: string | null; readonly resume?: { readonly ownerEpoch: string; readonly sessionId: string } }
  | { readonly t: "session:armed"; readonly sessionId: string }
  | { readonly t: "pong"; readonly n: number }
  | { readonly t: "ceremony:port"; readonly askId: string; readonly port: MessagePort }
  | { readonly t: "ceremony:refused"; readonly askId: string; readonly refusal: string }
  | { readonly t: "relay-connect" }
  | { readonly t: "port:want"; readonly wantId: string; readonly tabSession: string }
  | { readonly t: "port:place"; readonly surface: string; readonly binding: string; readonly msg: unknown }
  | { readonly t: "port:close"; readonly binding: string }
  | { readonly t: "page:life"; readonly life: PageLife }
  /** THE PAGE STANDS ITS OWN WIKI (`page-island`): `port` carries its island's words. Answered once its engine stands, else refused by name. */
  | { readonly t: "wiki:stand"; readonly callId: string; readonly surface: string; readonly port: MessagePort }
  | { readonly t: "wiki:call"; readonly callId: string; readonly surface: string; readonly subject: string; readonly args: Readonly<Record<string, unknown>> }
  | { readonly t: "open-wiki"; readonly callId: string; readonly surface: string }
  | { readonly t: "read:address"; readonly callId: string; readonly address: string }
  | { readonly t: "read:floor"; readonly callId: string; readonly baseUrl: string }
  | { readonly t: "join:offer"; readonly callId: string; readonly text: string; readonly name?: string }
  | { readonly t: "join:answer"; readonly callId: string; readonly text: string }
  /** The person abandons the join that waits for `face`: no unlock stands before it, and what the join minted goes. */
  | { readonly t: "join:abandon"; readonly callId: string; readonly face: string }
  // ── leaf-fleet (Leaf-Wright): the fleet-join door's ROOT-HOLDER half. Files in, files out; the vessel asks the face's ward by the ceremony door. ──
  | { readonly t: "fleet-root:faces"; readonly callId: string }
  | { readonly t: "fleet-root:offer"; readonly callId: string; readonly personaGroup: string }
  | { readonly t: "fleet-root:answer"; readonly callId: string; readonly personaGroup: string; readonly text: string }
  /** Bring a face back from its backup file: the person types the file's passphrase and the face's card at the ceremony door. */
  | { readonly t: "face:return"; readonly callId: string; readonly file: Uint8Array; readonly name?: string }
  /** Back up the face: the person proves it by its passphrase at the ceremony door, and the sealed file comes back. */
  | { readonly t: "face:backup"; readonly callId: string; readonly personaGroup: string }
  | { readonly t: "face:devices"; readonly callId: string; readonly personaGroup: string }
  | { readonly t: "face:name-device"; readonly callId: string; readonly personaGroup: string; readonly device: string; readonly name: string }
  | { readonly t: "face:end-device"; readonly callId: string; readonly personaGroup: string; readonly device: string }
  // THE CARRIED SEAT (a second round of two files): the root holder grants a carried seat request; the joined leaf asks and lands.
  | { readonly t: "fleet-root:seat"; readonly callId: string; readonly text: string }
  /** THE PERSON ENDS A SEAT WAIT: the seat call `callId` names stops waiting on the intent door, and answers `seat-grant-abandoned`. */
  | { readonly t: "fleet-root:seat-end"; readonly callId: string }
  | { readonly t: "fleet-seat:faces"; readonly callId: string }
  | { readonly t: "fleet-seat:request"; readonly callId: string; readonly personaGroup: string }
  | { readonly t: "fleet-seat:land"; readonly callId: string; readonly text: string }
  // A read-only instrument: the active wiki's working layer, so two leaves of one face read one working layer address.
  | { readonly t: "fleet-seat:working-layer"; readonly callId: string }
  // ── /leaf-fleet ──
  /** THE CONSOLE DOOR: one verb by the CLI's own argv path (`["vessel", "read"]`, `["help"]`). The vessel answers it from its own
   *  table before any unlock; `readFace` names the origin the page reads its hearth's porch at, for a record that reads the floor. */
  | { readonly t: "verb"; readonly callId: string; readonly argv: readonly string[]; readonly readFace: string }
  | { readonly t: "walk:ward"; readonly callId: string; readonly bytes: Uint8Array }
  /** A harness-only door (the walk build): the vessel says `ended` to this page, as it does when it truly ends. */
  | { readonly t: "walk:end"; readonly why: string };

export type VesselToPage =
  | { readonly t: "greeting"; readonly protocol: string; readonly ownerEpoch: string; readonly sessionId: string; readonly lifetimeLock: string; readonly refused?: string }
  | { readonly t: "ping"; readonly n: number }
  | { readonly t: "phase"; readonly phase: string }
  /** THE WAIT BOARD AS IT STANDS: each wait a person may end, as public words (never its end); empty once every wait settled. */
  | { readonly t: "waits"; readonly waits: readonly StandingWait[] }
  | { readonly t: "home" }
  | { readonly t: "coherence"; readonly frame: CoherenceFrameWithRev }
  | { readonly t: "port-msg"; readonly binding: string; readonly islandKey: string; readonly msg: unknown }
  | { readonly t: "port:minted"; readonly wantId: string; readonly port?: MessagePort; readonly refused?: string }
  | { readonly t: "port:refused"; readonly binding: string; readonly reason: string; readonly opening: boolean; readonly portId?: string }
  /** `face` names the PersonaGroup the ask speaks for (null: this browser itself); a public name, never a key. */
  | { readonly t: "ask"; readonly askId: string; readonly kind: CeremonyAskKind; readonly act: string; readonly words: string; readonly face: string | null }
  | { readonly t: "ask:settled"; readonly askId: string }
  | { readonly t: "status"; readonly status: VesselStatus }
  | { readonly t: "reply"; readonly callId: string; readonly ok: true; readonly value: unknown }
  | { readonly t: "reply"; readonly callId: string; readonly ok: false; readonly error: VesselError }
  | { readonly t: "ended"; readonly why: string; readonly stage: "custody" | "open"; readonly refusal?: string };

// ── the protocol names itself ────────────────────────────────────────────────────────────────────

type KeysOf<T> = T extends unknown ? keyof T : never;
/** `1` where every member carrying the field needs it, `0` where it rides optional; a field only some members of one tag carry reads either. */
type Need<T, F extends PropertyKey> = T extends unknown ? (F extends keyof T ? (Record<never, never> extends Pick<T, F> ? 0 : 1) : 0) : never;
/** Every tag of a message union, each with every field it carries beside `t`. The compiler holds the table to the union: a
 *  tag or field the union lacks refuses as an excess key, one the table lacks refuses as a missing key, and a flag that
 *  disagrees with the field's optionality refuses by type. */
type MessageTable<U extends { readonly t: string }> = {
  readonly [K in U["t"]]: { readonly [F in Exclude<KeysOf<Extract<U, { readonly t: K }>>, "t">]: Need<Extract<U, { readonly t: K }>, F> };
};
type StructTable<S> = { readonly [F in keyof S]-?: Record<never, never> extends Pick<S, F> ? 0 : 1 };

/**
 * THE DECLARED MESSAGE TABLE: what crosses the port, as data. `1` marks a needed field, `0` an optional one. The table reaches
 * one level into the three records a message carries whole (`VesselBoot`, `VesselStatus`, `VesselError`); a change deeper than
 * that, or a change of meaning under an unchanged shape, moves no key here, so its author adds a line to `laws` and the hash
 * moves with the words.
 */
export const VESSEL_PROTOCOL_TABLE = {
  pageToVessel: {
    "hello": { protocol: 1, tabSession: 1, boot: 1, face: 0, resume: 0 },
    "session:armed": { sessionId: 1 },
    "pong": { n: 1 },
    "ceremony:port": { askId: 1, port: 1 },
    "ceremony:refused": { askId: 1, refusal: 1 },
    "relay-connect": {},
    "port:want": { wantId: 1, tabSession: 1 },
    "port:place": { surface: 1, binding: 1, msg: 1 },
    "port:close": { binding: 1 },
    "page:life": { life: 1 },
    "wiki:stand": { callId: 1, surface: 1, port: 1 }, "wiki:call": { callId: 1, surface: 1, subject: 1, args: 1 },
    "open-wiki": { callId: 1, surface: 1 }, "read:address": { callId: 1, address: 1 },
    "read:floor": { callId: 1, baseUrl: 1 },
    "join:offer": { callId: 1, text: 1, name: 0 },
    "join:answer": { callId: 1, text: 1 },
    "join:abandon": { callId: 1, face: 1 },
    "fleet-root:faces": { callId: 1 },
    "fleet-root:offer": { callId: 1, personaGroup: 1 },
    "fleet-root:answer": { callId: 1, personaGroup: 1, text: 1 },
    "face:return": { callId: 1, file: 1, name: 0 },
    "face:backup": { callId: 1, personaGroup: 1 },
    "face:devices": { callId: 1, personaGroup: 1 },
    "face:name-device": { callId: 1, personaGroup: 1, device: 1, name: 1 },
    "face:end-device": { callId: 1, personaGroup: 1, device: 1 },
    "fleet-root:seat": { callId: 1, text: 1 },
    "fleet-root:seat-end": { callId: 1 },
    "fleet-seat:faces": { callId: 1 },
    "fleet-seat:request": { callId: 1, personaGroup: 1 },
    "fleet-seat:land": { callId: 1, text: 1 },
    "fleet-seat:working-layer": { callId: 1 },
    "verb": { callId: 1, argv: 1, readFace: 1 },
    "walk:ward": { callId: 1, bytes: 1 },
    "walk:end": { why: 1 },
  } satisfies MessageTable<PageToVessel>,
  vesselToPage: {
    "greeting": { protocol: 1, ownerEpoch: 1, sessionId: 1, lifetimeLock: 1, refused: 0 },
    "ping": { n: 1 },
    "phase": { phase: 1 },
    "waits": { waits: 1 },
    "home": {},
    "coherence": { frame: 1 },
    "port-msg": { binding: 1, islandKey: 1, msg: 1 },
    "port:minted": { wantId: 1, port: 0, refused: 0 },
    "port:refused": { binding: 1, reason: 1, opening: 1, portId: 0 },
    "ask": { askId: 1, kind: 1, act: 1, words: 1, face: 1 },
    "ask:settled": { askId: 1 },
    "status": { status: 1 },
    "reply": { callId: 1, ok: 1, value: 0, error: 0 },
    "ended": { why: 1, stage: 1, refusal: 0 },
  } satisfies MessageTable<VesselToPage>,
  records: {
    VesselBoot: {
      idbName: 1, hostId: 1, wikiId: 1, genesisSeed: 0, genesisCasBaseUrl: 0, workerScriptUrl: 1,
      relayUrl: 0, floorCard: 0, floorAnchor: 0, foundFace: 0, faceName: 0,
    } satisfies StructTable<VesselBoot>,
    VesselStatus: { custody: 0, face: 0, wearNext: 0, unworn: 0, floor: 0, stoodAgain: 0, joins: 0, seedRest: 0, seedWrapClass: 0, connection: 0, canon: 0, vessel: 0 } satisfies StructTable<VesselStatus>,
    VesselError: { name: 1, message: 1, refusal: 0 } satisfies StructTable<VesselError>,
  },
  laws: [
    "the hello opens one session and the greeting answers it; each names its protocol, and a differing name refuses protocol-skew",
    "an ask's kind may name hand: one hand act at the glass, whose password the keeper proves and spends on one pass for that act",
    "a boot's foundFace reads true for a first face, or names the faces standing to found one more beside them",
    "a boot that carries no genesisSeed opens on the founding record and the files this browser holds, and asks no peer for a byte",
    "a vessel's status names the worn face's trail key, or null where no face stands worn",
    "a boot's faceName carries the pet name its founded face wears; a founding ask with none refuses face-needs-a-pet-name",
  ] as readonly string[],
};

/** One byte order for any table: keys sorted at every depth, arrays in their own order. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** A table's content address: `sha256-<hex>` over its canonical bytes. */
export async function protocolAddressOf(table: unknown): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(table)));
  return `sha256-${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * THIS BUILD'S PROTOCOL: `protocolAddressOf(VESSEL_PROTOCOL_TABLE)`, pinned. A change to the table above moves the hash, the
 * witness (`tests/vessel-protocol-version.test.ts`) goes red and prints the address to pin here.
 */
export const VESSEL_PROTOCOL = "sha256-5c347c2cb9b78c3cee8538e913fe93b174417b3496d6be99ec9a8b8e50a708a4";

/** The refusal two builds with differing tables give each other. */
export const PROTOCOL_SKEW = "protocol-skew";

const short = (address: string): string => address.slice(0, 15);

/**
 * Read the other side's protocol name against this build's. Null where they agree. A differing or absent name refuses, with
 * both names and the cure in its words; `mine` stands open for the witness alone.
 */
export function protocolSkew(theirs: unknown, mine: string = VESSEL_PROTOCOL): { readonly refusal: typeof PROTOCOL_SKEW; readonly why: string } | null {
  if (theirs === mine) return null;
  const named = typeof theirs === "string" && theirs.length > 0 ? `names ${short(theirs)}` : "names no protocol";
  return {
    refusal: PROTOCOL_SKEW,
    why: `this tab and this browser's vessel come from two builds of this site: this side speaks ${short(mine)} and the other ${named}. Reload or close the other tabs of this site, then reload this one, so every tab runs one build`,
  };
}
