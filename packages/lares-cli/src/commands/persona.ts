/**
 * `lares persona {new <index> name=<petname> [handle=<Handle>] [seat=true [chair=<label>]] [split-root=true] | list}` — the
 * operator's door to the
 * PLURALITY-PONO identity multitude. A vessel HOLDS a set of PersonaGroup-roots — one per persona
 * the operator holds (persona-vault) — and wears none between commands: each command names the face it acts as
 * (`face=N`), or resolves the one face standing open. This command DRIVES the existing node core;
 * it never re-implements minting, the custody wall, or the pet-name store.
 *
 *   new <index> name=<petname>       mint/load the persona-root at <index> (fail-closed via
 *                                      assertHandleIndex) + set its PRIVATE pet-name
 *              [handle=<Handle>]     declare the public Handle this persona answers to (an intent, not a
 *                                      publish — only an announce binds a persona to a glamour)
 *              [seat=true [chair=<label>]] stand this persona for a Kahu chair on THIS node
 *              [split-root=true]          arm its 2-of-3 recovery split
 *   list                               the private multitude-view — held indices, labels, Handles, each open face's PersonaGroup
 *
 * The pet-name stays PRIVATE (persona-petname: rests sealed, fleet-syncs among the human's own vessels over a
 * persona plane whose rest seals, never PUBLICLY federates); minting a persona announces no public glamour, because only a publicly announced Handle binds
 * a PersonaGroup to a public glamour — a separate, deliberate publish, which `lares handle publish` performs.
 *
 * THREE NAMES, THREE JOBS (dyad, persona-declare). `name=` labels a compartment to its keeper and their own
 * fleet; `handle=` declares what that persona answers to outward; `lares handle publish` announces it. The label and
 * the Handle MAY read identical and stay two acts, so a human whose compartment reads "the-burner" can still
 * stand under any declared Handle — nothing joins them but the human's own say-so. Founder-side: `new` mints an
 * operator-root this vessel holds — a joining vessel takes its face by `lares fleet join`, never mints a root here.
 */

import { gatherWard, gatherWardRoute } from "../ward-door.js";
import { faceOption } from "../face-option.js";
import {
  faceStands, compartmentStands, armRecoveryAtFounding, recoveryContactOffer, listFaceOrdinals, CustodyLocked, pourOutcomeOf, pourOwesSeats, pourVerdict, type FoundFaceResult,
  larHouseRoot, petnameWornElsewhere, petnameCollisionWhy,
} from "@lararium/node";
import { pulamaStands } from "../house-config.js";
import { renameOwnPersona, ownPersonaPetname } from "@lararium/mesh/persona-petname";
import { HANDLE_INDEX_CEILING } from "@lararium/mesh/persona-vault";
import { RECOVERY_CONTACT_THRESHOLD } from "@lararium/mesh/persona-kel";
import { declarePersonaHandle, standForKahuSeat, defaultChairLabel } from "@lararium/mesh/persona-declare";
import { refuseSlot, personaSlotCeiling, type VesselClass } from "@lararium/mesh/vessel-standing";
import { PERSONA_SLOTS_TITLE, configNumber, type ConfigReading } from "@lararium/mesh/config-defaults";
import { readHouseConfig } from "@lararium/node";
import { faceLogViewLine, signFaceLogView } from "@lararium/mesh/face-log-view";
import { coldKeySeedFromCode } from "@lararium/mesh/cold-key-card";
import { requireTty } from "../custody-prompt.js";
import { handExistingFaceRouteToVessel, handFaceRouteToVessel, seatNewFaceRoute } from "../face-route-prompt.js";
import { promptSecret } from "../prompt-secret.js";
import { labelFaceAtNaming, faceRelationOnStage } from "../face-labels.js";
import { storeVerb, storeFailure, standingRefusal } from "../store-door.js";
import { sealedAct } from "../sealed-act-door.js";
import { houseFaces, sendCustodyFrame, vesselStanding, type VesselStanding } from "../custody-door.js";
import { LIVE_SHARE_DOORS, landShares } from "../share-doors.js";
import { larDataDir } from "../env.js";
import { readPersonaRoots, type PersonaRoots, personaRootKey, sealedPetnameStore, sealedDeclarationStore } from "../sealed-records.js";
import {
  makeFleetPetnameStore, makeFleetDeclarationStore, readFleetSelves, carryOwnName,
} from "../daemon-persona-store.js";
import { emit, exitFor, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import { cmdRaiseSign } from "./raise.js";
import { tableCovers } from "../verb-table.js";

class UsageError extends Error {}

function usage(args: ParsedArgs, typed?: string): number {
  return refuseUsage(args, "persona", helpLines("persona"), typed ? `unknown sub-verb "${typed}"` : undefined);
}

/**
 * This vessel's persona-slot ceiling. A hearth or leaf carries an operator dial; a Herm carries none — a
 * faceless vessel stands CONTRACTED and mints no root through this verb. The class reads off the same dial
 * the daemon boots by (`LAR_RECIPE`, `main.ts`): a hard-coded `"hearth"` here would let the
 * refusal `personaSlotCeiling("herm") === 0` exist in mesh and never fire at the one door that mints a root.
 * The house's `$:/config/lares/persona/slots` setting carries the dial (`config-persona-slots.tid` in the config home) — a
 * human holds a multitude, and the code decides no part of how large.
 */
export function vesselCeiling(env: NodeJS.ProcessEnv = process.env, slots: () => ConfigReading = () => readHouseConfig(PERSONA_SLOTS_TITLE)): { cls: VesselClass; declared: number | undefined } {
  const cls: VesselClass = env["LAR_RECIPE"] === "herm" ? "herm" : "hearth";
  return { cls, declared: configNumber(slots()) };
}

/**
 * Parse a positional handle-index, fail-closed to a clean usage error. TWO bounds ride here and they mean
 * different things: the derivation's own range (structural — no dial reaches past SLIP-0010's hardened
 * ceiling) and THIS VESSEL's slot ceiling (an operator turn, raisable, and the refusal says so).
 */
export function parseIndex(raw: string | undefined, env: NodeJS.ProcessEnv = process.env, slots?: () => ConfigReading): number {
  if (raw === undefined) throw new UsageError("new needs a handle-index (e.g. `lares persona new 1 name='…'`)");
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 0 || n >= HANDLE_INDEX_CEILING) {
    throw new UsageError(`handle-index out of range: "${raw}" (expected 0 ≤ n < 0x80000000)`);
  }
  const { cls, declared } = vesselCeiling(env, slots);
  const refusal = refuseSlot(cls, n, declared);
  if (refusal === "faceless-by-class") {
    throw new UsageError("this vessel holds no human face by class — a crossroads stands contracted, never self-stood.");
  }
  if (refusal === "past-ceiling") {
    throw new UsageError(
      `handle-index ${n} sits at or past this vessel's slot ceiling (${personaSlotCeiling(cls, declared)}) — ` +
      "raise it in $:/config/lares/persona/slots (config-persona-slots.tid in the config home) if this device should carry more faces.",
    );
  }
  return n;
}

/** Every verb the persona door answers; `recovery-contact` names its own. */
export const PERSONA_VERBS = {
  new: null, list: null, sync: null, reissue: null, lease: null,
  "recovery-contact": ["offer", "show", "enrol", "view"], provisional: null, confirm: null, view: null, "raise-sign": null,
} as const;
type PersonaVerb = keyof typeof PERSONA_VERBS;

export async function cmdPersona(args: ParsedArgs): Promise<number> {
  const sub = args.positional[0];
  if (!sub) { usage(args); return 2; }
  try {
    const v = sub as PersonaVerb;
    switch (v) {
      case "new":   return await personaNew(args);
      case "list":  return await personaList(args);
      case "sync":  return await personaSync(args);
      case "reissue": return await personaReissue(args);
      case "lease": return await personaLease(args);
      case "recovery-contact": return await personaRecoveryContact(args);
      case "provisional": return await personaProvisional(args);
      case "confirm": return await personaConfirm(args);
      case "view": return await personaView(args);
      case "raise-sign": return await cmdRaiseSign({ ...args, positional: args.positional.slice(1) });
      default:
        console.error(`lares persona: unknown sub-verb "${tableCovers(v)}"`);
        return usage(args, sub);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const failure = err instanceof UsageError ? { code: "usage", message: msg } : storeFailure(err);
    emit(args, { ok: false, error: failure, human: () => console.error(`lares persona ${sub}: ${msg}`) });
    return exitFor(failure.code);
  }
}

/**
 * The two own-persona name stores, FLEET-MIRRORED. Each write lands on the sealed record first (a founding runs
 * before any vessel breathes) and gets carried up to the persona plane when a vessel with a lit face answers the
 * custody door; each read prefers the fleet. The `seat` claim stays local by construction: the declaration
 * store splits it out.
 */
function fleetStores(): {
  petnames: ReturnType<typeof sealedPetnameStore>;
  declarations: ReturnType<typeof sealedDeclarationStore>;
} {
  return {
    petnames:     makeFleetPetnameStore(sealedPetnameStore()),
    declarations: makeFleetDeclarationStore(sealedDeclarationStore()),
  };
}

/**
 * `lares persona reissue [nexus=<aid>] [face=N]` — the face named (else the one face standing open) hands its key at one Nexus on to a fresh key
 * minted at random. Both keys sign one hand-over; it lands on that Nexus's carriage board, where every gate reads
 * it beside the face's admit, and the outgoing key leaves this vessel. The admit keeps naming the key the Nexus admitted.
 * A compromised key takes the face-key roll instead (a revoke and a fresh admit), never a re-issue.
 */
async function personaReissue(args: ParsedArgs): Promise<number> {
  const raw = args.options["nexus"];
  const nexusAid = typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : undefined;
  const r = await sealedAct("persona.reissue", { ...(nexusAid ? { nexusAid } : {}), ...faceOption(args) });
  emit(args, {
    ok: true,
    data: r,
    human: () => {
      console.log(`the face at h${String(r["handleIndex"])} handed its key in ${String(r["nexusAid"])} on to a fresh key`);
      console.log(`  from:      ${String(r["from"])}`);
      console.log(`  to:        ${String(r["to"])}`);
      console.log(`  admitted:  ${String(r["admitted"])}  (the admit keeps naming this key; gates read the line to the new one)`);
      console.log(`  hand-over: ${String(r["handOver"])}  (on the Nexus's carriage board)`);
    },
  });
  return 0;
}

/**
 * `lares persona lease [index]` — roll the face's lease epoch forward with a signed advance. The persona root signs
 * effective + 1 into its own slot; stale grants go cold, and the sealed anchor's frontier rises to the epoch that verified.
 */
async function personaLease(args: ParsedArgs): Promise<number> {
  const index = args.positional[1] === undefined ? 0 : parseIndex(args.positional[1]);
  const r = (await storeVerb("persona-lease", { handleIndex: index })).output as Record<string, unknown>;
  emit(args, {
    ok: true, data: r,
    human: () => console.log(`the face at h${index} advanced its lease from ${String(r["effective"])} to ${String(r["rolled"])} (signed); the sealed frontier reads ${String(r["frontier"])}`),
  });
  return 0;
}

/**
 * `lares persona provisional <index>` — whether a restored face still stands provisional, the head its restore read,
 * and who could confirm it (custody#/the-restore).
 */
async function personaProvisional(args: ParsedArgs): Promise<number> {
  const index = parseIndex(args.positional[1]);
  const r = await sealedAct("persona.provisional", { handleIndex: index });
  emit(args, {
    ok: true, data: r,
    human: () => {
      if (r["provisional"] !== true) { console.log(`the face at h${index} stands confirmed: no provisional mark rests on it`); return; }
      const head = r["head"] as { seq: number; eventCid: string };
      console.log(`the face at h${index} stands PROVISIONAL: its restore read head ${head.seq} (${head.eventCid.slice(0, 24)}…) off ${r["from"] === "board" ? "this vessel's board" : "its bundle's log"}.`);
      console.log("  it reads, recovers and serves its own content, and signs no act that changes who holds authority.");
      console.log("  who could confirm, each with its own view (`lares persona confirm <index> <lar-log-view:…>`):");
      for (const line of (r["couldConfirm"] ?? []) as string[]) console.log(`    ${line}`);
    },
  });
  return 0;
}

/**
 * `lares persona confirm <index> <lar-log-view:…>` — one party's own view of the face's head confirms a provisional
 * face where the party stands as itself on this vessel's entries and its head agrees with the one the restore read.
 */
async function personaConfirm(args: ParsedArgs): Promise<number> {
  const index = parseIndex(args.positional[1]);
  const view = args.positional[2];
  if (typeof view !== "string" || !view.startsWith("lar-log-view:")) throw new UsageError("`persona confirm` takes the face's index and one party's view line (lar-log-view:…)");
  const r = await sealedAct("persona.confirm", { handleIndex: index, view });
  emit(args, {
    ok: true, data: r,
    human: () => {
      const head = r["head"] as { seq: number };
      console.log(`the face at h${index} stands CONFIRMED: a ${String(r["party"])} (${String(r["key"]).slice(0, 16)}…) holds the same head (${head.seq}).`);
      console.log("  one agreeing party may itself sit stale: its view counts as evidence that no fork shows to it.");
    },
  });
  return 0;
}

/**
 * `lares persona view <persona-…> seat-key=<key>` — a CHAIR this vessel holds signs its own view of a face's head, read
 * off this vessel's board, for the restored face's vessel to confirm with.
 */
async function personaView(args: ParsedArgs): Promise<number> {
  const prefix = (args.positional[1] ?? "").trim();
  const seat = typeof args.options["seat-key"] === "string" ? args.options["seat-key"].trim().toLowerCase() : "";
  if (!/^persona-[0-9a-f]{64}$/.test(prefix) || !/^[0-9a-f]{64}$/.test(seat)) throw new UsageError("`persona view` names the face (persona-<64 hex>) and the chair it speaks as (seat-key=<64 hex>)");
  const r = await sealedAct("persona.view", { prefix, seat });
  const view = r["view"] as Parameters<typeof faceLogViewLine>[0];
  const line = faceLogViewLine(view);
  emit(args, {
    ok: true, data: { view, line },
    human: () => {
      console.log(`[lares persona view] this chair holds head ${view.seq} for ${prefix.slice(0, 24)}…; hand the face's holder this line:`);
      console.log(`  ${line}`);
    },
  });
  return 0;
}

/**
 * What enrolment says aloud, which the word "recovery contact" does not: what two of the three can do. Your Handle is
 * the public card your face publishes, recognised by its own key; a recovery contact restores it, never your memory.
 */
export function recoveryContactEnrolmentSpeech(): readonly string[] {
  return [
    "two of these three, together, can restore your Handle.",
    "(your Handle: the public card your face publishes, recognised by its own key. No one of the three can do it alone, and none of them opens your memory.)",
    "every later change to this set takes the recovery contacts' quorum.",
  ];
}

/**
 * `lares persona recovery-contact show <index>` — the face's prefix (what a recovery contact's offer names) and the set it holds.
 *
 * `lares persona recovery-contact offer prefix=<persona-…>` — the RECOVERY CONTACT's half: mint a fresh recovery key for ONE face,
 * print the card the recovery contact keeps and the offer line the face's holder enrols. The key never rests on a vessel.
 *
 * `lares persona recovery-contact enrol <index> threshold=<k> <offer>…` — the face at `<index>` enrols its FIRST recovery contact
 * set: its own key signs one typed event on its key history, and the set's record rests sealed here. A key another
 * face of this vessel already holds refuses (`recovery-contact-key-serves-another-face`); every later change to the set
 * takes the recovery contacts' quorum. Three recovery contacts, a threshold of two: two of the three, together, restore your Handle.
 */
async function personaRecoveryContact(args: ParsedArgs): Promise<number> {
  const verb = args.positional[1] as (typeof PERSONA_VERBS)["recovery-contact"][number] | undefined;
  if (verb === "offer") {
    const prefix = typeof args.options["prefix"] === "string" ? args.options["prefix"].trim() : "";
    if (!/^persona-[0-9a-f]{64}$/.test(prefix)) throw new UsageError("`persona recovery-contact offer` names the face it guards: prefix=persona-<64 hex>");
    const o = await recoveryContactOffer(prefix);
    emit(args, {
      ok: true,
      // The card rides to this process's own output alone: the key rests nowhere else, so a reading without it
      // would leave an offer for a key nobody holds.
      data: { prefix, recoveryPubKey: o.recoveryPubKey, offer: o.offer, card: o.code },
      human: () => {
        console.log(`[lares persona recovery-contact offer] a fresh recovery key for the face ${prefix.slice(0, 24)}…`);
        console.log("  KEEP THIS CARD: it signs this face's recovery. Write it down now; it rests nowhere else.");
        console.log(`  card   ${o.code}`);
        console.log("  hand the face's holder this offer line:");
        console.log(`  ${o.offer}`);
      },
    });
    return 0;
  }
  if (verb === "show") {
    const index = parseIndex(args.positional[2]);
    const r = await sealedAct("persona.recovery-contact.show", { handleIndex: index });
    emit(args, {
      ok: true,
      data: r,
      human: () => {
        console.log(`the face at h${index}: ${String(r["prefix"])}`);
        if (r["recoveryContactSetHash"] === null && r["headSet"] === null) {
          console.log("  one-of-one: no recovery contacts enrolled; a recovery contact cuts its offer with `lares persona recovery-contact offer prefix=<the prefix above>`");
        } else if (r["committed"] === true) {
          console.log(`  recovery contacts: ${String(r["recoveryContacts"])} at threshold ${String(r["threshold"])} (set ${String(r["recoveryContactSetHash"])})`);
        } else {
          console.log(`  PENDING: this vessel's record names the set ${String(r["recoveryContactSetHash"])}, and the key history it reads commits ${String(r["headSet"] ?? "none yet")}`);
          console.log("  the same offers complete a stopped enrolment; a set another vessel of this face enrolled first stands as the face's");
        }
      },
    });
    return 0;
  }
  if (verb === "enrol") {
    const index = parseIndex(args.positional[2]);
    // The threshold is the law's two: absent, it reads two; named, the vessel's refusal answers any other (`threshold-not-two`).
    const raw = args.options["threshold"];
    const threshold = typeof raw === "string" ? Number(raw) : RECOVERY_CONTACT_THRESHOLD;
    if (!Number.isFinite(threshold)) throw new UsageError("`persona recovery-contact enrol` reads threshold= as a number; the rule asks for two");
    const offers = args.positional.slice(3);
    if (offers.length === 0) throw new UsageError("`persona recovery-contact enrol` takes the three recovery contacts' offer lines");
    const r = await sealedAct("persona.recovery-contact.enrol", { handleIndex: index, offers: offers.join(" "), threshold, ward: await gatherWardRoute(`lares persona recovery-contact enrol ${index}`, index) });
    emit(args, {
      ok: true,
      data: r,
      human: () => {
        console.log(`the face at h${String(r["handleIndex"])} enrolled ${String(r["recoveryContacts"])} recovery contacts at threshold ${String(r["threshold"])}`);
        console.log(`  set:   ${String(r["recoveryContactSetHash"])}  (on its key history, sequence ${String(r["seq"])})`);
        for (const line of recoveryContactEnrolmentSpeech()) console.log(`  ${line}`);
      },
    });
    return 0;
  }
  if (verb === "view") {
    // THE RECOVERY CONTACT'S OWN VIEW of a face's head: this vessel's board supplies the head, and the recovery contact's card signs
    // it in this process alone; the card's seed crosses no socket and zero-fills before the line prints.
    const prefix = typeof args.options["prefix"] === "string" ? args.options["prefix"].trim() : "";
    if (!/^persona-[0-9a-f]{64}$/.test(prefix)) throw new UsageError("`persona recovery-contact view` names the face it speaks for: prefix=persona-<64 hex>");
    const head = await sealedAct("persona.head", { prefix });
    const code = await readRecoveryContactCard();
    const seed = coldKeySeedFromCode(code);
    let line: string;
    try {
      line = faceLogViewLine(await signFaceLogView({ prefix, seq: Number(head["seq"]), eventCid: String(head["eventCid"]), party: "recovery-contact", seed }));
    } finally { seed.fill(0); }
    emit(args, {
      ok: true, data: { prefix, seq: head["seq"], eventCid: head["eventCid"], view: line },
      human: () => {
        console.log(`[lares persona recovery-contact view] your view of ${prefix.slice(0, 24)}…: head ${String(head["seq"])}, off this vessel's own board`);
        console.log("  hand the restored face's holder this line (`lares persona confirm <index> <line>`):");
        console.log(`  ${line}`);
      },
    });
    return 0;
  }
  return refuseUsage(args, "persona recovery-contact", helpLines("persona recovery-contact"), verb ? `unknown sub-verb "${verb}"` : undefined);
}

/** The recovery contact's card, read hidden on a terminal; a test installs its own. */
let readRecoveryContactCard: () => Promise<string> = async () => {
  requireTty("lares persona recovery-contact view");
  return (await promptSecret("your recovery contact card (hidden): ")).trim();
};
export function setRecoveryContactCardPrompt(read: () => Promise<string>): void { readRecoveryContactCard = read; }

/**
 * THE ROUTE A `persona new N` HANDS THE STANDING VESSEL, read before any prompt (`persona-route-rebind`). A face that already
 * stands takes NO route: its founding answers `alreadyStood` before any route is read, so a route asked there gets parked and
 * thrown away (a Handle re-declare or a rename touches no route; `vault bind` and `vault unbind rotate=true` rebind on purpose). A
 * face shut under its own route refuses, naming the unlock. A founding that stopped midway (custody and anchors stand, no plane
 * entry) completes under the route the face ALREADY binds, asked once through the ward door. Only a face not yet founded binds a
 * new route. Undefined where no vessel stands (the founding asks in this process) or no route rides.
 */
export async function routeForPersonaNew(index: number, standing: VesselStanding): Promise<string | undefined> {
  if (standing.reading !== "vessel") return undefined;
  if (index === 0 && faceStands()) return undefined;
  // UNDER A PŪLAMA THE VESSEL NEVER SEES A ROUTE: a face that stands no custody yet founds at the keeper, from the person's route
  // on their own terminal (`found face=N`, which the shim's `persona new N` walks first), and this verb then names and pours it.
  if (pulamaStands() && !listFaceOrdinals().includes(index)) {
    throw new UsageError(`face h${index} founds at the pūlama, never through the vessel: \`tools/lares-container.sh persona new ${index} name=<pet>\` founds it there on your terminal (your route once), lights and admits it, then names and pours it here; nothing was founded`);
  }
  if (index !== 0 && listFaceOrdinals().includes(index)) {
    const faces = await houseFaces();
    if (faces.shut.includes(index)) {
      throw new UsageError(`face h${index} stands here and rests shut: open it (\`lares pulama light ${index}\`), then run this again — this verb asked for no route`);
    }
    // A ROSTER THAT CANNOT BE READ SETTLES NOTHING: the face's group reads unknown, so the existing route gets asked once (a ward
    // act under the route the face already binds), never a new one bound on an uncertain read.
    let group: string | null = null;
    try { group = (await readPersonaRoots()).roots.find((r) => r.handleIndex === index)?.group ?? null; } catch { group = null; }
    if (group !== null && compartmentStands(group)) return undefined;
    return await handExistingFaceRouteToVessel(index, "persona-new", { handleIndex: index });
  }
  return await handFaceRouteToVessel(`h${index}`, "persona-new", { handleIndex: index });
}

async function personaNew(args: ParsedArgs): Promise<number> {
  seatNewFaceRoute();
  const index = parseIndex(args.positional[1]);
  const name = typeof args.options["name"] === "string" ? args.options["name"].trim() : "";
  if (name.length === 0) throw new UsageError("`persona new` needs a private label: name='<petname>'");
  // A PET NAME ANOTHER FACE OF THIS HEARTH WEARS refuses here, before any probe, prompt or mint: two faces never share one disk root.
  const projections = (() => { try { return larHouseRoot(); } catch { return null; } })();
  const worn = projections === null ? [] : petnameWornElsewhere(name, index, new Set(listFaceOrdinals()), projections);
  if (worn.length > 0) throw new UsageError(petnameCollisionWhy(name, index, worn, projections!));
  const handle = typeof args.options["handle"] === "string" ? args.options["handle"].trim() : "";
  const stands = args.flags["seat"] === true;
  const chair = typeof args.options["chair"] === "string" ? args.options["chair"].trim() : "";
  const splitRoot = args.flags["split-root"] === true;
  // ONE CUSTODY PROBE PER COMMAND, taken before anything is asked or written. A vessel that stands locked, recomposes
  // after an unlock, or answers nothing refuses here by name: no passphrase gets prompted, and no parked pin rests in
  // the vessel's memory for a founding that was never going to run.
  const standing = await vesselStanding();
  // A ROOT SPLIT NEVER RIDES A STANDING VESSEL. Its two off-device shares rebuild the root, so no door hands them
  // to a caller: the split runs in a person's own process, under a key session that person opens. Beside a
  // standing vessel the command refuses here, before anything founds.
  if (splitRoot && standing.reading !== "none") {
    throw new UsageError(
      "split-root=true hands out shares that rebuild this persona's root, so it never rides a standing vessel. " +
      "Stop the vessel (`lares vessel stop`), run this command again, then stand the vessel.",
    );
  }
  // The same reading refuses a vessel that cannot found: locked, recomposing or silent, by name, before anything is asked.
  const refusal = standingRefusal(standing);
  if (refusal !== null) throw refusal;
  const { petnames, declarations } = fleetStores();
  if (!stands && chair.length > 0 && (await declarations.get(index))?.seat !== true) {
    throw new UsageError("chair= labels a seat claim: pass it with seat=true");
  }
  if (!stands && chair.length > 0) await standForKahuSeat(declarations, index, true, chair);

  // ── EACH FACE FOUNDS ITS OWN CRYPTOGRAPHIC INDIVIDUAL ────────────────────────────────────────
  // `lares found` stands a PLACE — carrying, serving, faceless. A face lands here: h0 founds the
  // PersonaGroup, its private plane, the social planes, the device-binding edge and the persona-KEL
  // inception, joins that group to the cabal the place already carries, and MOUNTS. Canon rules each
  // PersonaGroup its OWN individual (persona-policy Ruling 2/2b), so `persona new N` (N>0) founds a full
  // SECOND face — its own group, cabal, planes, persona-KEL and veil — as a register-many compartment
  // beside the mounted one; it does not mount (a command acts as it by `face=N`; the composition mounts it at
  // `lares pulama light N`).
  //
  // Every added compartment rides beside the founding face, so a vessel with no group refuses them:
  // persona h1 inside no PersonaGroup would mint a root the Binding Gate could never walk to.
  //
  // ONE STORE DOOR: the face founds on the store's one holder — inside the standing vessel when one stands (the
  // floor lifts on its next stand), here otherwise.
  if (index !== 0 && !faceStands()) {
    throw new UsageError("no face stands on this place yet — found the hearth and its first face with `lares found hearth=true name='<label>'` first.");
  }
  // A face that founds INSIDE a standing vessel takes its route over the custody door first (the route rides that frame alone).
  const faceRouteRef = await routeForPersonaNew(index, standing);
  // THE EARLY READING GOES STALE ACROSS THE PROMPT above: the door probes AGAIN, so an unlock or lock started in another
  // shell meanwhile refuses by name instead of parking.
  const founded = (await storeVerb("persona-new", { handleIndex: index, ...(faceRouteRef ? { faceRouteRef } : {}) })).output as unknown as FoundFaceResult & { readonly lit?: boolean; readonly lightRefused?: string };

  // THE SPLIT RUNS IN THIS PROCESS ALONE (the guard above refused it beside a standing vessel): its shares
  // print to the person at this terminal and ride no door. THE PERSON HOLDS BOTH OFF-DEVICE SHARES BEFORE THE
  // DEVICE SHARE RESTS: a run that stops between the two leaves no device share, and this command splits afresh.
  const recovery = splitRoot ? await armRecoveryAtFounding(larDataDir(), index, ({ recordedCode, escrowCarrier }) => {
    console.log(`[lares persona new] 2-of-3 memory split for h${index} — write both carriers down NOW; the device share seals next.`);
    console.log("  SHARES ARE KEYS: any two of the three rebuild this persona's root.");
    console.log("  Keep both carriers yourself, apart from this device and apart from each other. Handing one to another person makes that person plus this device able to rebuild the root.");
    console.log(`  recorded-code   ${recordedCode}`);
    console.log(`  escrow-carrier  ${escrowCarrier}`);
  }, await gatherWard(`lares persona new ${index} (the recovery split reads the face root)`, index)) : null;

  // The founding act above is the ONE door that mints a persona root; this reads the root it stood (or the one
  // already standing), never mints one. Then set the PRIVATE pet-name; renameOwnPersona keeps its own guard.
  const verifyingKey = await personaRootKey(index);
  if (!verifyingKey) throw new UsageError(`the face h${index} stands here with no persona root held — re-found it`);
  const root = { verifyingKey, created: !founded.alreadyStood };
  // The pet-name the face wore before this naming finds the label it wrote at its creation, where its stage answers no relation.
  const formerPetname = founded.alreadyStood ? await ownPersonaPetname(petnames, index).catch(() => undefined) ?? null : null;
  await renameOwnPersona(petnames, index, name);
  // THE FACE NAMES ITSELF AT ITS CREATION: its label (relation -> pet-name) lands now, beside the sealed pet-name, though no
  // face read ran first. A face that already stood answers its relation off its own stage, else off the one label naming it
  // under its former pet-name; a new pet-name moves its root (`faces/<pet name>/`) along with it.
  await labelFaceAtNaming({ handleIndex: index, petname: name, relation: founded.faceRelation ?? null, formerPetname }, faceRelationOnStage);

  // THE FOUNDING POURS (reorg, the founding law): a face born on a standing vessel that holds its key wears once for its pool's
  // catch-up, so every wiki leaf under `faces/<pet name>/` (and each realm wiki its workspaces name) lands through INGEST before
  // this answers; then the face worn before wears again. The pour runs idempotently: a second one over the same tree lands nothing.
  const poured = standing.reading === "vessel" && standing.unlocked && founded.lit !== false ? await pourFoundedFace(index) : null;

  // The DECLARATION rides its own store, so the private label never becomes a public commitment by matching
  // a string. Each flag lands its own field; neither implies the other.
  if (handle.length > 0) await declarePersonaHandle(declarations, index, handle);
  if (stands) await standForKahuSeat(declarations, index, true, chair);
  const declaration = await declarations.get(index);
  if (splitRoot && recovery?.minted) {
    console.log(`[lares persona new] 2-of-3 memory split armed for h${index} — the device share sealed into the identity home.`);
  } else if (splitRoot) {
    console.log(`  root split already stands for h${index}: its device share rests here, and no second split runs over it.`);
  }
  const fleetRead = await readFleetSelves();

  // A POUR THAT DID NOT STAND WHOLE ANSWERS NON-ZERO, by its reasons: the face stands founded either way, and its records wait.
  const torn = poured !== null && !poured.poured ? poured : null;
  emit(args, {
    ...(torn !== null ? { ok: false as const, error: { code: "pour-torn", message: `the face h${index} stands founded, and its pour did not land whole: ${torn.why}` } } : { ok: true as const }),
    data: {
      handleIndex: index, petname: name, verifyingKey: root.verifyingKey, created: root.created,
      handle: declaration?.handle ?? null, seat: declaration?.seat === true,
      chair: declaration?.seat === true ? declaration.chair?.trim() || defaultChairLabel(index) : null,
      rootSplit: !splitRoot ? "none" : recovery?.minted ? "armed" : "standing", fleet: fleetRead.reached && fleetRead.rest === "sealed",
      ...(founded.lit !== undefined ? { lit: founded.lit } : {}), ...(founded.lightRefused !== undefined ? { lightRefused: founded.lightRefused } : {}),
      ...(poured !== null ? { poured } : {}),
    },
    human: () => {
      console.log(`persona h${index} ${root.created ? "minted" : "loaded"} — "${name}"`);
      // A face born on a standing vessel lights at its birth; one that would not stays dark in this composition until it composes again.
      if (founded.lightRefused !== undefined) console.log(`  stands founded and stays dark in the standing composition (${founded.lightRefused}): its stage reads once the vessel composes again (\`lares vault lock\`, then \`lares wear\`)`);
      console.log(`  verifying key: ${root.verifyingKey}`);
      if (poured !== null && poured.poured) console.log(`  its records stand: ${poured.leaves} leaf(s) under faces/${name}/ and its realms poured through INGEST, ${poured.landed} carrier(s) landed${poured.outside > 0 ? `, ${poured.outside} realm leaf(s) belong to other faces` : ""}${poured.wornAgain !== undefined ? `; h${poured.wornAgain} wears again` : ""}`);
      if (poured !== null && !poured.poured) {
        console.error(`  its pour did not land whole (\`lares wear ${index} pour=true\` pours again and reads it):`);
        for (const why of poured.reasons ?? [poured.why]) console.error(`    ${why}`);
      }
      if (!splitRoot) {
        console.log("  root split: none (opt in with split-root=true)");
      }
      console.log(`  the pet-name stays PRIVATE: it rests sealed here, rides to your own vessels only over a persona plane whose rest seals, and never PUBLICLY federates.`);
      if (declaration?.handle) {
        console.log(`  declares the Handle "${declaration.handle}" — a local intent until you announce it;`);
        console.log(`  only a publicly announced Handle binds this persona to a public glamour — announce it with \`lares handle publish\`.`);
      } else {
        console.log(`  declares no Handle — name one with handle='<Handle>' when it should answer outward.`);
      }
      if (declaration?.seat === true) {
        console.log(`  stands for a Kahu seat as "${declaration.chair?.trim() || defaultChairLabel(index)}"; that chair label stays private to this node.`);
      }
      if (!fleetRead.reached) {
        console.log(`  NODE-LOCAL — no hearth answered (${fleetRead.why})`);
        console.log(`  the name stands here regardless; carry it to your other vessels with: lares persona sync`);
      } else if (fleetRead.rest !== "sealed") {
        console.log("  NODE-LOCAL — this face's persona plane rests in the clear on disk, so the name rides to no other vessel until that rest seals");
      }
    },
  });
  return torn !== null ? 1 : 0;
}

async function personaList(args: ParsedArgs): Promise<number> {
  // A LOCKED LIST PRINTS PUBLIC INDICES ONLY: the floor index names the faces that stand here; names and declarations appear once
  // that face unlocks. A vessel with no face standing has nothing to show and refuses naming the unlock.
  let roster: PersonaRoots;
  try { roster = await readPersonaRoots(); }
  catch (err) {
    if (!(err instanceof CustodyLocked) || listFaceOrdinals().length === 0) throw err;
    roster = { roots: [], orphans: [] };
  }
  const held = roster.roots.map(({ handleIndex }) => handleIndex);
  const groupOf = new Map(roster.roots.map((r) => [r.handleIndex, r.group ?? null]));
  const lockedFaces = listFaceOrdinals().filter((i) => !held.includes(i));
  const orphans = roster.orphans;
  const { petnames, declarations } = fleetStores();

  const entries = await Promise.all(
    held.map(async (handleIndex) => ({
      handleIndex,
      group: groupOf.get(handleIndex) ?? null,
      petname: (await ownPersonaPetname(petnames, handleIndex)) ?? null,
      handle: (await declarations.get(handleIndex))?.handle ?? null,
      seat: (await declarations.get(handleIndex))?.seat === true,
      chair: (await declarations.get(handleIndex))?.seat === true
        ? (await declarations.get(handleIndex))?.chair?.trim() || defaultChairLabel(handleIndex) : null,
    })),
  );

  emit(args, {
    ok: true,
    data: { personas: entries, orphans, locked: lockedFaces },
    human: () => {
      for (const index of orphans) {
        console.log(`persona root h${index} stands with no roster line (a founding stopped between its two writes) — nothing reads it as held.`);
        console.log(`  adopt it:  lares persona new ${index} name='<label>'   (the root loads; nothing mints over it)`);
      }
      for (const index of lockedFaces) console.log(`  h${index}  (locked — open it with \`lares pulama light ${index}\`)`);
      if (entries.length === 0 && lockedFaces.length > 0) return;
      if (entries.length === 0) {
        console.log("no personas held — stand the founder with `lares vessel stand init=true`, then name each persona and add a seat claim with `seat=true` (no handle= needed).");
        return;
      }
      console.log("personas (the private multitude — private label -> declared Handle):");
      for (const r of entries) {
        const declares = `${r.handle ? `  ->  "${r.handle}"` : ""}${r.seat ? ` [stands for a Kahu seat as "${r.chair}"]` : ""}`;
        console.log(`  h${r.handleIndex}  ${r.petname ?? "(unnamed)"}${declares}${r.group ? `  group ${r.group}` : ""}`);
      }
    },
  });
  return 0;
}

/**
 * personaSync — carry this node's own-persona names UP to the persona plane, so the fleet reads what this device knows.
 *
 * A vessel founds before it breathes, so names set pre-boot rest on the sealed records alone. This walks those
 * entries and carries each held name through the custody door, onto that face's own plane, WHERE THE PLANE NEVER
 * HELD THAT NAME. A name some vessel of the face already wrote there stands, and so does a clear: this device
 * cannot tell an old name of its own from a newer one a fleet-mate set, so a sync never replaces either. A
 * rename on this device replaces it. The `seat` claim never rides — a Kahu chair belongs to the node that holds it.
 *
 * Idempotent, and safe to run from every device: a second run lands nothing the first one landed.
 */
async function personaSync(args: ParsedArgs): Promise<number> {
  const read = await readFleetSelves();
  if (!read.reached) {
    throw new UsageError(`the fleet did not answer (${read.why}) — stand the vessel (\`lares vessel stand foreground=true\`) and open it (\`lares wear\`) so the persona plane can carry these names`);
  }
  const localPetnames     = sealedPetnameStore();
  const localDeclarations = sealedDeclarationStore();

  const carried: Array<{ handleIndex: number; petname: string | null; handle: string | null; petnameLanded: boolean; handleLanded: boolean }> = [];
  const indices = new Set<number>([
    ...(await localPetnames.entries()).map(([i]) => i),
    ...(await localDeclarations.entries()).map(([i]) => i),
  ]);
  for (const handleIndex of [...indices].sort((a, b) => a - b)) {
    const petname = await localPetnames.get(handleIndex);
    const handle  = (await localDeclarations.get(handleIndex))?.handle;
    // A carry names the face and which name; the vessel reads the name off its own sealed record. It FILLS: a name
    // the face's plane already holds (or cleared) stands, since this device cannot tell its own older name from a
    // newer one a fleet-mate set.
    const moves = { petname: petname ? await carryOwnName(handleIndex, "petname", { fill: true }) : null, handle: handle ? await carryOwnName(handleIndex, "handle", { fill: true }) : null };
    for (const move of Object.values(moves)) {
      if (move && !move.landed && !move.kept) throw new Error(`the persona plane refused the names of h${handleIndex}: ${move.why}`);
    }
    carried.push({
      handleIndex, petname: petname ?? null, handle: handle ?? null,
      petnameLanded: moves.petname?.landed === true, handleLanded: moves.handle?.landed === true,
    });
  }

  emit(args, {
    ok: true,
    data: { carried },
    human: () => {
      if (carried.length === 0) { console.log("no own-persona names held — nothing to carry."); return; }
      console.log(`read ${carried.length} persona${carried.length === 1 ? "" : "s"} against the fleet (each face's own persona plane):`);
      const said = (held: string | null, landed: boolean): string => (held === null ? "" : landed ? " (carried up)" : " (the fleet already holds a name here; it stands)");
      for (const c of carried) {
        console.log(`  h${c.handleIndex}  ${c.petname ?? "(unnamed)"}${said(c.petname, c.petnameLanded)}${c.handle ? `  ->  "${c.handle}"${said(c.handle, c.handleLanded)}` : ""}`);
      }
      console.log("  to replace a name the fleet holds, rename the persona on this device.");
      console.log("  the seat claim stays on this node — a Kahu chair belongs to the node that holds it.");
    },
  });
  return 0;
}

/** The household landing a founding's pour replays: every face, every realm wiki no share entry narrows. */
async function landHouseholdShares(): Promise<unknown> {
  return landShares(LIVE_SHARE_DOORS, await LIVE_SHARE_DOORS.faces());
}

/** What the founding's pour did, read off the pour's own outcome: poured whole (its counts, and the face worn again), or why
 *  it did not (each leaf that failed, stood unheld or refused, by name). */
export type FoundingPour =
  | { readonly poured: true; readonly landed: number; readonly leaves: number; readonly outside: number; readonly wornAgain?: number }
  | { readonly poured: false; readonly why: string; readonly reasons?: readonly string[]; readonly landed?: number; readonly leaves?: number; readonly wornAgain?: number };

/**
 * Wear face `index` once with `settle: true` (the vessel answers after every leaf's catch-up ran, with what each poured), then
 * wear again the face the census named worn before. The pour reads WHOLE only where its own outcome says so (`pourVerdict`):
 * a wear that refuses, a vessel that names no outcome, and a leaf that failed, stood unheld or refused each read as no pour,
 * by name, never as success off a watch that armed.
 */
export async function pourFoundedFace(index: number, send: typeof sendCustodyFrame = sendCustodyFrame, land: () => Promise<unknown> = landHouseholdShares): Promise<FoundingPour> {
  const census = await send({ op: "census" });
  const worn = typeof census?.["worn"] === "number" ? census["worn"] as number : null;
  const first = await send({ op: "wear", face: index, yes: true, settle: true });
  if (first === null) return { poured: false, why: "the vessel stopped answering" };
  if (first["status"] === "error") return { poured: false, why: typeof first["errorMessage"] === "string" ? first["errorMessage"] : "the wear refused" };
  if (typeof first["switchRefused"] === "string") return { poured: false, why: first["switchRefused"] };
  // HOUSEHOLD SCOPE BY DEFAULT (operator ruling 2026-12-09): a realm leaf a sibling minted reads unheld or outside in the new
  // face's first pour. The household seats land under the face worn before, which owns the realm and stands lit beside the
  // new face's grant (a sibling's own realm never lights under the new face's wear), then the new face settles again: its
  // stand lifts the carried entries and its pour pours each such leaf as it stands now.
  const firstOutcome = pourOutcomeOf(first["pour"]);
  let there = first;
  const failures: string[] = [];
  const wearBack = async (): Promise<boolean> => {
    const back = await send({ op: "wear", face: worn!, yes: true });
    const why = back === null ? "the vessel stopped answering"
      : back["status"] === "error" ? String(back["errorMessage"] ?? "the wear refused")
      : typeof back["switchRefused"] === "string" ? back["switchRefused"] : null;
    if (why !== null) { failures.push(`restore face ${worn}: ${why}`); return false; }
    return true;
  };
  try {
    if (firstOutcome !== null && pourOwesSeats(firstOutcome)) {
      if (worn !== null && worn !== index && !await wearBack()) return { poured: false, why: failures.join("; ") };
      try {
        if (await land() === null) failures.push("household share landing: share-apply received no vessel answer");
      }
      catch (error) { failures.push(`household share landing: ${error instanceof Error ? error.message : String(error)}`); }
      if (failures.length === 0) {
        const again = await send({ op: "wear", face: index, yes: true, settle: true });
        if (again === null) failures.push("settled wear after household share landing: the vessel stopped answering");
        else if (again["status"] === "error" || typeof again["switchRefused"] === "string") failures.push(`settled wear after household share landing: ${again["switchRefused"] ?? again["errorMessage"] ?? "the wear refused"}`);
        else there = again;
      }
    }
  } catch (error) {
    failures.push(`founding pour: ${error instanceof Error ? error.message : String(error)}`);
  }
  let wornAgain: number | undefined;
  if (worn !== null && worn !== index) {
    try { if (await wearBack()) wornAgain = worn; }
    catch (error) { failures.push(`restore face ${worn}: ${error instanceof Error ? error.message : String(error)}`); }
  }
  if (failures.length > 0) return { poured: false, why: failures.join("; "), reasons: failures, ...(wornAgain !== undefined ? { wornAgain } : {}) };
  const again = wornAgain !== undefined ? { wornAgain } : {};
  const outcome = pourOutcomeOf(there["pour"]);
  if (outcome === null) return { poured: false, why: "the vessel answered the settled wear with no pour outcome, so nothing vouches that the pool poured", ...again };
  const verdict = pourVerdict(outcome);
  return verdict.whole
    ? { poured: true, landed: verdict.landed, leaves: verdict.leaves, outside: verdict.outside, ...again }
    : { poured: false, why: verdict.why.join("; "), reasons: verdict.why, landed: verdict.landed, leaves: verdict.leaves, ...again };
}
