/**
 * `lares fleet join` — one face's fleet takes a new vessel of the same human (`@lararium/node` `commands/fleet-join`).
 *
 *   lares fleet join offer   [face=N] [out=FILE]         on the root holder: the face, its root key, a nonce,
 *                                                            and the scopes the face stands at
 *   lares fleet join request <offer-file> [out=FILE]       on the joining PLACE: its face-scoped keys mint here,
 *                                                            and the join stays pending until its answer lands
 *   lares fleet join answer  <request-file> [face=N] [out=FILE] [sync-url=URL] [doc-url=URL]
 *                                                            on the root holder: the signed answer, with the gate
 *                                                            pin, the canon list and the face's sealed address secret
 *   lares fleet join land    <answer-file>                   on the joining place: the face lands
 *   lares fleet join abandon                                 on the joining place: the pending join leaves
 *
 * THREE FILES BY COURIER, and the order carries the property: the joining vessel mints first, so its private keys
 * mint on it and stay there, and the one secret that crosses (the address secret) crosses sealed to a key its
 * request named. The joinee reads the answer under the root key its kept offer named, so the courier carries that
 * key before the answer exists.
 *
 * `face=N` names which of the root holder's faces the join serves (unnamed: the one face standing open, else a refusal that lists them); the answer
 * names the same face its offer named. The index stays local to the root holder: the offer and the answer name the
 * face by its PersonaGroup and root key, so the joining vessel takes no `face=`.
 *
 * Every act rides the store door. The joining vessel's three acts run INSIDE that vessel, standing and unlocked: its
 * keys mint where its key session lives, and no command opens the vessel key. The request's new face custody binds a
 * route the person types here, parked over the custody door only when the vessel names the want (`face-route-absent`).
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { FleetJoinRefused } from "@lararium/node";
import type { ParsedArgs } from "../parse-args.js";
import { refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import { storeFailure, storeVerb, standingRefusal, StoreDoorRefusal } from "../store-door.js";
import { vesselStanding } from "../custody-door.js";
import { handFaceRouteToVessel, seatNewFaceRoute } from "../face-route-prompt.js";
import { tableCovers } from "../verb-table.js";

function usage(args: ParsedArgs, group: string | undefined): number {
  return refuseUsage(args, "fleet", helpLines("fleet"), group === undefined ? "name a group: join" : `unknown group "${group}"`);
}

function readJson(path: string | undefined, what: string): unknown {
  if (!path) throw new FleetJoinRefused(`${what}-absent`, `name the ${what} file.`);
  try { return JSON.parse(readFileSync(resolve(path), "utf8")) as unknown; }
  catch { throw new FleetJoinRefused(`${what}-unread`, `${path} does not read as JSON.`); }
}

/** Write the file the next vessel reads, or print it. */
function emitFile(args: ParsedArgs, value: unknown, what: string): void {
  const json = JSON.stringify(value, null, 2);
  const out = args.options["out"];
  if (!out) { process.stdout.write(json + "\n"); return; }
  const at = resolve(out);
  writeFileSync(at, json, "utf8");
  console.log(`[lares fleet join] ${what} written to ${at}`);
}

/** The face a root holder's act names: `face=N`, a whole number from 0, or nothing (the one face standing open resolves in the node). */
function faceOf(args: ParsedArgs): { face?: number } {
  const raw = args.options["face"];
  // A bare `face=` (or `--no-face`) names no index: it refuses rather than fall back to the founding face.
  if (args.flags["face"] !== undefined) throw new FleetJoinRefused("face-malformed", "face= names a persona index: give it one, as `face=1`.");
  if (raw === undefined) return {};
  const face = typeof raw === "string" && /^(?:0|[1-9][0-9]{0,5})$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isSafeInteger(face)) throw new FleetJoinRefused("face-malformed", `face= names a persona index: a whole number from 0, never ${JSON.stringify(raw)}.`);
  return { face };
}

/** The joinee's acts (request, land, abandon) name no face: the face rides the offer, so a `face=` here would pass silently and mean nothing. */
function refuseFaceOnJoinee(args: ParsedArgs, act: string): void {
  if (args.options["face"] === undefined && args.flags["face"] === undefined) return;
  throw new FleetJoinRefused("face-joinee", `\`lares fleet join ${act}\` takes no face=: the joinee never names a face — the face rides the offer, and \`face=N\` belongs to \`offer\` and \`answer\` on the root holder.`);
}

/** The joinee's acts run inside its own vessel: one that stands, unlocked, or a refusal by name before anything is asked. */
async function requireJoineeVessel(act: string): Promise<void> {
  const standing = await vesselStanding();
  if (standing.reading === "none") {
    throw new FleetJoinRefused("vessel-absent", `\`lares fleet join ${act}\` runs inside the joining vessel, and none stands here: stand it and unlock it (\`lares vessel stand\`, then \`lares wear\`), then run again.`);
  }
  const refusal = standingRefusal(standing);
  if (refusal !== null) throw refusal;
}

/**
 * The joinee's request: run once with no route (a face custody that already stands, or a request already kept, asks none); where
 * the vessel names `face-route-absent`, the person types the new face's route here, it parks over the custody door, and the
 * request runs once more under it. The first run refused before its first write.
 */
async function joinRequest(offer: unknown): Promise<unknown> {
  try { return (await storeVerb("fleet-join-request", { offer })).output["request"]; }
  catch (e) {
    // The vessel names the want after its door (`[lares fleet join] face-route-absent: …`), so the word reads anywhere in the head.
    if (!(e instanceof StoreDoorRefusal) || !/(?:^|\] )face-route-absent:/.test(e.message)) throw e;
  }
  const faceRouteRef = await handFaceRouteToVessel("of the joining face", "fleet-join-request", { offer });
  return (await storeVerb("fleet-join-request", { offer, faceRouteRef })).output["request"];
}

/** The fleet door answers one group, `join`, and the group its acts. */
export const FLEET_VERBS = { join: ["offer", "request", "answer", "land", "abandon"] } as const;

export async function cmdFleet(args: ParsedArgs): Promise<number> {
  seatNewFaceRoute();
  const [group, act, file] = args.positional;
  if (group !== "join") return usage(args, group);
  if (act === undefined) return refuseUsage(args, "fleet join", helpLines("fleet join"), "name an act");
  try {
    const v = act as (typeof FLEET_VERBS.join)[number];
    switch (v) {
      case "offer": {
        const { offer } = (await storeVerb("fleet-join-offer", { ...faceOf(args) })).output as { offer: unknown };
        emitFile(args, offer, "offer");
        console.log("[lares fleet join] carry the offer to the joining vessel: `lares fleet join request <offer-file>`.");
        return 0;
      }
      case "request": {
        refuseFaceOnJoinee(args, act);
        const offer = readJson(file, "offer");
        await requireJoineeVessel(act);
        const request = await joinRequest(offer);
        emitFile(args, request, "request");
        console.log("[lares fleet join] carry the request back to the root holder: `lares fleet join answer <request-file>`.");
        return 0;
      }
      case "answer": {
        const syncUrl = args.options["sync-url"];
        const docUrl = args.options["doc-url"];
        const { answer } = (await storeVerb("fleet-join-answer", { request: readJson(file, "request"), ...faceOf(args), ...(syncUrl ? { syncUrl } : {}), ...(docUrl ? { docUrl } : {}) })).output as { answer: unknown };
        emitFile(args, answer, "answer");
        console.log("[lares fleet join] carry the answer to the joining vessel: `lares fleet join land <answer-file>`.");
        return 0;
      }
      case "land": {
        refuseFaceOnJoinee(args, act);
        const answer = readJson(file, "answer");
        await requireJoineeVessel(act);
        await storeVerb("fleet-join-land", { answer });
        console.log("[lares fleet join] landed — the face stands on this vessel. Re-stand it to wear the face: lares vessel stand with-web=true");
        return 0;
      }
      case "abandon": {
        refuseFaceOnJoinee(args, act);
        await requireJoineeVessel(act);
        const stood = (await storeVerb("fleet-join-abandon", {})).output["stood"] === true;
        console.log(stood ? "[lares fleet join] the pending join left this vessel." : "[lares fleet join] no join stood pending here.");
        return 0;
      }
      default:
        return refuseUsage(args, "fleet join", helpLines("fleet join"), `unknown act "${tableCovers(v)}"`);
    }
  } catch (err) {
    if (err instanceof FleetJoinRefused || err instanceof StoreDoorRefusal) { console.error(`[lares fleet join] refused: ${err.message}`); return 1; }
    // The door's own names (a locked, composing or silent vessel; a lost answer): the code, its words and its cure.
    const failure = storeFailure(err);
    if (failure.code !== "error") { console.error(`[lares fleet join] refused: ${failure.code}: ${failure.message}${failure.hint ? `\n  ${failure.hint}` : ""}`); return 1; }
    throw err;
  }
}
