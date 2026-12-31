/**
 * vault-restore — the command's half of ONE FACE'S RESTORE: read the bundle file, open its slot tree under a route
 * a person presents, and hand the sealed body and the bundle key to the vessel's custody door.
 *
 * The route arrives as a value: `lares vault restore` reads it on a terminal (`custody-prompt`), and the test door
 * for marked scratch roots hands in the published test route. This module reads no terminal, no flag and no
 * environment variable.
 *
 * WHAT CROSSES THE DOOR. One act of the sealed-act table: `bundle.restore` (the lineage: a recovery act that takes
 * a NEW seat) beside the card's two keys for that face. The act carries the
 * body still SEALED and the bundle key; the vessel opens the body behind its own door, so the face's root reaches
 * no receipt, outcome, argument digest or log line. With no vessel standing the same act runs in this process.
 *
 * THE FACE CARD (`cards=true`). The card reader grows the named face and builds its body in this process; the body
 * crosses sealed under a fresh bundle key, through the same `bundle.restore` act, so the card's seed never rides an
 * argument in the clear and the restore runs every check a bundle's body passes.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/custody#/the-restore
 */
import { readFileSync } from "node:fs";
import { canonicalJsonBytes, hex } from "@lararium/mesh/crypto";
import { mintBundleKey, openBundleKey, openFaceBundleBody, readFaceBundle, readFaceBundleBody, sealFaceBundleBody } from "@lararium/mesh/face-bundle";
import { type Credential } from "@lararium/mesh/keyslot-door";
import { nativeKdf } from "@lararium/mesh/node";
import { CardRestoreRefused, buildCardBody, restoreCardFor, type FaceNamed, type RestoreCard } from "@lararium/node";
import { SEALED_BYTES_LINE } from "./vault-backup.js";

/** A restore that refused, under the name the command or the vessel gave it. */
export interface RestoreRefusal { readonly ok: false; readonly reason: string; readonly message: string }

/** What a restore that landed answers (the act's own answer; nothing secret). */
export interface RestoreLanded {
  readonly ok: true;
  readonly kind: "restore";
  readonly via: "vessel" | "direct";
  readonly face: { readonly handleIndex: number; readonly verifyingKey: string };
  readonly prefix: string;
  readonly resumed: boolean;
  readonly checked: { readonly seq: number; readonly from: "board" | "bundle" };
  readonly recoveryContactSet: "none" | "landed" | "held" | "absent";
  readonly provisional: { readonly couldConfirm: readonly string[] };
  readonly landed: { readonly faceProofKeys: number; readonly petname: boolean; readonly handle: boolean; readonly handleBook: { readonly landed: number; readonly kept: number } };
}
/** One act of the sealed-act table, as `sealed-act-door` runs it: the act's answer and where it ran. */
export type RunAct = (act: "bundle.restore", args: Readonly<Record<string, unknown>>) => Promise<{ readonly result: Record<string, unknown>; readonly via: "vessel" | "direct" }>;

/**
 * Open the bundle at `file` under `credentials` and run its restore beside the face's card. Refuses by name: a
 * file that reads as no bundle (`bundle-malformed`), a route that opens no slot (`no-slot-opens`), and whatever
 * the vessel's own act refuses.
 */
export async function restoreFromBundle(args: {
  readonly file:        string;
  readonly credentials: readonly Credential[];
  readonly as?:         number;
  /** Read the face's card on the person's terminal: asked once the bundle opens, so a wrong file asks for no card. */
  readonly cardCode:    () => Promise<string>;
  readonly run:         RunAct;
}): Promise<RestoreLanded | RestoreRefusal> {
  let bytes: Uint8Array;
  try { bytes = new Uint8Array(readFileSync(args.file)); }
  catch (err) { return { ok: false, reason: "bundle-unreadable", message: `no bundle reads at ${args.file} (${(err as NodeJS.ErrnoException).code ?? "unreadable"})` }; }
  const read = readFaceBundle(bytes);
  if (read.reading !== "readable") return { ok: false, reason: "bundle-malformed", message: `${args.file} reads as no backup bundle: ${read.why}. Nothing moved.` };
  const opened = await openBundleKey(read.tree, args.credentials, nativeKdf);
  if (opened.reading !== "opens") {
    return { ok: false, reason: "no-slot-opens", message: `no route of the bundle opens under what was presented${opened.notes.length ? ` (${opened.notes.join("; ")})` : ""}. Nothing moved.` };
  }
  let card: RestoreCard | null = null;
  try {
    // The card grows many faces: the backup's own key history names which one.
    const plain = openFaceBundleBody(read.sealedBody, opened.bundleKey);
    const prefix = plain ? readFaceBundleBody(plain)?.anchors.personaKelPrefix : undefined;
    plain?.fill(0);
    if (prefix === undefined) return { ok: false, reason: "bundle-refused", message: `${args.file} opened and reads as no backup of a face. Nothing moved.` };
    try { card = await restoreCardFor(await args.cardCode(), prefix); }
    catch (err) { if (err instanceof CardRestoreRefused) return { ok: false, reason: err.reason, message: err.message }; throw err; }
    const { result, via } = await args.run("bundle.restore", {
      body: Buffer.from(read.sealedBody).toString("base64"), key: hex(opened.bundleKey), ...cardArgs(card), ...(args.as !== undefined ? { as: args.as } : {}),
    });
    if (typeof result["refused"] === "string") {
      return { ok: false, reason: result["refused"], message: typeof result["message"] === "string" ? result["message"] : "the vessel refused" };
    }
    return landedOf(result, via);
  } finally { opened.bundleKey.fill(0); card?.circle.fill(0); }
}

/** The card's two keys and its mark, as the act takes them. */
const cardArgs = (card: RestoreCard): { readonly circleKey: string; readonly recovery: string; readonly mark?: string } =>
  ({ circleKey: hex(card.circle), recovery: card.recovery.replace(/^0x/, ""), ...(card.mark === undefined ? {} : { mark: card.mark }) });

/** A restore's answer, as the act gave it. */
function landedOf(result: Record<string, unknown>, via: "vessel" | "direct"): RestoreLanded {
  return {
    ok: true, kind: "restore", via, face: result["face"] as RestoreLanded["face"], prefix: String(result["prefix"]), resumed: result["resumed"] === true,
    checked: result["checked"] as RestoreLanded["checked"], recoveryContactSet: (result["recoveryContactSet"] ?? "none") as RestoreLanded["recoveryContactSet"],
    provisional: (result["provisional"] ?? { couldConfirm: [] }) as RestoreLanded["provisional"], landed: result["landed"] as RestoreLanded["landed"]
  };
}

/**
 * Grow the named face from its card and run its restore at `as`. Refuses by name: the card reader's own refusals (a
 * malformed card, no face named, a card that grows no such face), then
 * whatever the vessel's own act refuses. The face lands with no names, proof keys or handle-book,
 * and founds a fresh circle: the card alone opens nothing sealed before.
 */
export async function restoreFromCard(args: {
  readonly code:  string;
  readonly face:  FaceNamed;
  readonly as:    number;
  readonly run:   RunAct;
}): Promise<RestoreLanded | RestoreRefusal> {
  let plain: Uint8Array, card: RestoreCard;
  try {
    const built = await buildCardBody({ code: args.code, face: args.face, as: args.as });
    plain = canonicalJsonBytes(built); card = await restoreCardFor(args.code, built.anchors.personaKelPrefix);
  }
  catch (err) { if (err instanceof CardRestoreRefused) return { ok: false, reason: err.reason, message: err.message }; throw err; }
  const bundleKey = mintBundleKey();
  try {
    const body = Buffer.from(sealFaceBundleBody(plain, bundleKey)).toString("base64");
    const { result, via } = await args.run("bundle.restore", { body, key: hex(bundleKey), ...cardArgs(card), as: args.as });
    if (typeof result["refused"] === "string") {
      return { ok: false, reason: result["refused"], message: typeof result["message"] === "string" ? result["message"] : "the vessel refused" };
    }
    return landedOf(result, via);
  } finally { plain.fill(0); bundleKey.fill(0); card.circle.fill(0); }
}

/** The lines a landed restore prints: the face, its NEW seat, the head the check read. */
export function restoreLines(landed: RestoreLanded): string[] {
  const lines = [
    `${landed.resumed ? "restored (a restore that stood pending completed)" : "restored"}: the face ${landed.face.verifyingKey.slice(0, 16)}… stands at face=${landed.face.handleIndex} under its own fixed prefix ${landed.prefix.slice(0, 16)}….`,
    "  a recovery act, never a record copy: this vessel derived its OWN veil and took a NEW seat. No seat of the lost vessel stands again.",
    `  landed: the root and its roster line, ${landed.landed.faceProofKeys} face proof key(s), ${landed.landed.handleBook.landed} handle-book record(s) (${landed.landed.handleBook.kept} already held)` +
      `${landed.landed.petname ? ", its pet-name" : ""}${landed.landed.handle ? ", its declared Handle" : ""}. A name this vessel already held stays.`,
    landed.checked.from === "board"
      ? `  key history: this vessel's own board held the face's history, and its newest head (sequence ${landed.checked.seq}) still accepts this root.`
      : `  key history: this vessel's board held no history for the face, so the check read the bundle's own log, as far as its cut (sequence ${landed.checked.seq}). A rotation that landed after the cut shows only on a board: every reader that holds the newer head refuses this seat at its own gate.`,
    ...recoveryContactLines(landed.recoveryContactSet),
    "  PROVISIONAL: the face reads, recovers and serves its own content, and signs no act that changes who holds authority until a party to its relation shows its own view of the head above and that view agrees (`lares persona confirm`). Who could confirm:",
    ...landed.provisional.couldConfirm.map((line) => `    ${line}`),
    landed.via === "vessel"
      ? "  the face mounts when the vessel stands again: `lares vessel stand restart=true`, then `lares wear`."
      : "  the face mounts when the vessel stands: `lares vessel stand`, then `lares wear`.",
  ];
  lines.push(`  ${SEALED_BYTES_LINE}`);
  return lines;
}

/** What a restore says of the face's recovery contact set, where its key history commits one. */
function recoveryContactLines(set: RestoreLanded["recoveryContactSet"]): string[] {
  if (set === "landed") return ["  recovery contacts: the bundle carried the set the face's key history commits, and this vessel holds its sealed record."];
  if (set === "held") return ["  recovery contacts: this vessel already held the set the face's key history commits; it stays as it stood."];
  if (set === "absent") {
    return ["  recovery contacts: the face's key history commits a recovery contact set this bundle did not carry (it was cut before the enrolment). The recovery contacts still hold their own keys; cut a fresh bundle from a vessel that holds the set to carry it."];
  }
  return [];
}
