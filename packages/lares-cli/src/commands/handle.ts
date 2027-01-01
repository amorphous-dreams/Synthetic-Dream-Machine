/**
 * `lares handle {publish|take-down|put-back|rotate|burn|attest|verify-attestation}` — the Handle's verb family.
 *
 * A Handle names a persona's public "here I am" note: a self-certifying card announced onto the Nexus WHO
 * board. Its lifecycle rides the handle-KEL (a sibling grammar to the persona-KEL): publish · rotate · burn ·
 * attest, and the RECOGNISER's half, verify-attestation. `publish` · `rotate` · `burn` · `attest` ·
 * `verify-attestation` stand live. A Handle anchors to its persona (the persona-KEL prefix owns
 * it), so a lost presentation key recovers through the persona; that owner-binding authorizes rotation and is
 * why these verbs cannot fold into `persona`.
 *
 * ★ THE TWO HALVES OF AN ATTESTATION — the split this door refuses to collapse. ★ `attest` MINTS a signed
 * claim under the head Handle key; `verify-attestation` runs the CHAIN half of checking one, reader-locally:
 * does the chain the statement claims under verify, stand unburned, and seat the very head that signed it? It
 * touches no network and consults no board, and a pass says THE HANDLE SAID IT — never that the claim holds in
 * the world. The SURFACE half (asking DNS whether this Handle really controls example.net) lives nowhere in
 * this door; a recogniser who reads a chain-verdict as a surface-verdict has been told a thing nobody proved.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/handle-card
 */
import { readFileSync } from "node:fs";
import type { ParsedArgs } from "../parse-args.js";
import {
  verifyAttestation,
  normalizeHandleClaim,
  handleClaimFrom,
  handleClaimSubject,
  HANDLE_CLAIM_SURFACES,
  type HandleAttestation,
  type HandleKelEvent,
} from "@lararium/mesh/handle-kel";
import { type HandleCard } from "@lararium/mesh/handle-card";
import { handRefusalOf, readOwnHand } from "@lararium/node";
import { hex } from "@lararium/mesh/crypto";
import { storeVerb } from "../store-door.js";
import { FaceCardUnread, withFaceOnCard } from "../face-card-prompt.js";
import { runVerb } from "../verb-call.js";
import { summaryOutput } from "../verb-result.js";
import { vesselDid } from "../env.js";
import { emit, exitFor, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import { tableCovers } from "../verb-table.js";
import { HANDLE_VERBS } from "../door-verbs.js";

/**
 * The persona a handle act names, as a door argument. ONE STORE DOOR: every handle act reads and writes the
 * WHO board on the store's one holder — inside the standing vessel when one stands, here otherwise.
 */
function personaOf(args: ParsedArgs): { handleIndex?: number } {
  return args.options["persona"] === undefined ? {} : { handleIndex: Number(args.options["persona"]) };
}

/** Whose hand types the card, read before the prompt, so no card word lands on a terminal an AI drives. A test installs its own reading. */
let readHandOfName: () => ReturnType<typeof readOwnHand> = () => readOwnHand({ proveRoute: false });
export function setNameHand(read: typeof readHandOfName): void { readHandOfName = read; }

/**
 * ONE SIGNED ACT ON A NAME. Where this house holds the face's root, the door asks the passphrase that opens it. A house that joined the
 * face holds none, so the person types the face's card here: its words stay in this process, and the keys it grows cross for this act alone.
 */
async function signedAct(args: ParsedArgs, act: "publish" | "take-down" | "put-back" | "rotate" | "burn" | "attest", said: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const at = personaOf(args), line = `lares handle ${act}`, run = (keys?: { rootSeed: string; circleSeed: string }) => storeVerb(`handle-${act}`, { ...said, ...at }, undefined, undefined, keys);
  const signer = (await storeVerb("handle-signer", { ...at })).output as unknown as { held: boolean; prefix: string | null };
  if (signer.held || signer.prefix === null) return (await run()).output;
  const hand = readHandOfName();
  if ("refusal" in hand) throw new FaceCardUnread(handRefusalOf(hand.refusal, { act: "signing for a public name", reads: "branch", line }).message);
  // On stderr: an attestation prints itself alone on stdout.
  console.error("This house joined your face, so it keeps no key that signs for your public name. Your recovery card signs this once: type the whole card, or two of its three sheets.");
  return (await withFaceOnCard(line, signer.prefix, (face) => run({ rootSeed: hex(face.root.seed), circleSeed: hex(face.circle.seed) }))).output;
}

/** Refuse through the ONE choke point, so an agent under `json=true` reads a verdict and never bare prose. */
function refuse(args: ParsedArgs, detail: string): number {
  return refuseUsage(args, "handle", helpLines("handle"), detail);
}

async function handlePublish(args: ParsedArgs): Promise<number> {
  const glamour = args.positional[1] ?? args.options["glamour"];
  if (!glamour) {
    return refuse(args, 'publish wants a glamour (display name): lares handle publish "Guru-Josh"');
  }
  const card = (await signedAct(args, "publish", { glamour }))["card"] as HandleCard;
  console.log(`[lares handle] published "${card.glamour}" — nym ${card.nym.slice(0, 24)}… (act ${card.actCid.slice(0, 16)}…, ${card.parents.length} parent(s))`);
  return 0;
}

/** Read a statement argument: bare JSON, `@<path>`, or `-` (stdin) — the carriage grammar `circle add card=` keeps.
 *  A read fault reads as a refusal, never a crash: WITHHOLD, never forge. */
function readStatementArg(args: ParsedArgs, raw: string): string | number {
  if (raw === "-") {
    try { return readFileSync(0, "utf8"); }
    catch (err) { return refuse(args, `cannot read the statement from stdin: ${err instanceof Error ? err.message : String(err)}`); }
  }
  if (raw.startsWith("@")) {
    const path = raw.slice(1);
    try { return readFileSync(path, "utf8"); }
    catch (err) { return refuse(args, `cannot read the statement file "${path}": ${err instanceof Error ? err.message : String(err)}`); }
  }
  return raw;
}

/**
 * Does this object carry the four fields an attestation is made of, with the claim reading as a STRUCTURED
 * EDGE? A statement missing one verifies nothing, and a PROSE claim verifies nothing either — it names no
 * surface for the other half to reach, so no signature over it could mean anything.
 */
function asAttestation(value: unknown): HandleAttestation | null {
  if (typeof value !== "object" || value === null) return null;
  const o = value as Record<string, unknown>;
  const shaped = ["prefix", "headEventCid", "sig"].every((k) => typeof o[k] === "string" && (o[k] as string).length > 0);
  if (!shaped) return null;
  if (!normalizeHandleClaim(o["claim"])) return null;
  return o as unknown as HandleAttestation;
}

/**
 * `lares handle verify-attestation <statement | @file | -> [card=<file>]` — the RECOGNISER's door.
 *
 * THE CHAIN-VERIFY HALF, AND ONLY THAT HALF. The chain the statement claims under comes from the reader's own
 * side: a carried card (`card=`), else the longest history that proves itself over the
 * worn face's names book and the boards this house holds. Nothing dials out. `verifyAttestation` then answers whether the chain verifies, stands
 * unburned, matches the statement's prefix, seats the head the statement bound, and carries that head key's
 * signature over this exact claim.
 *
 * A HOLDING VERDICT PROVES THE HANDLE SAID IT, NEVER THAT THE CLAIM IS TRUE. Asking the world whether the claim
 * holds — DNS for "controls example.net", the named service for a profile — is the SURFACE half, a separate act
 * this door does not perform and does not imply. The rendering says so on both channels, because a recogniser
 * who reads one for the other holds a guarantee nobody made.
 *
 * FAIL-CLOSED: an unmet Handle with no `card=` refuses NOT-FOUND rather than guessing a chain; a malformed
 * statement refuses as usage; a refused verdict exits non-zero so a script branches on it.
 */
async function handleVerifyAttestation(args: ParsedArgs): Promise<number> {
  const rawArg = args.positional[1];
  if (!rawArg) {
    return refuse(args, "verify-attestation wants a statement (the JSON `lares handle attest` printed), `@file`, or `-` for stdin");
  }
  const text = readStatementArg(args, rawArg);
  if (typeof text === "number") return text;

  let parsed: unknown;
  try { parsed = JSON.parse(text); }
  catch { return refuse(args, "the statement holds no JSON that parses — carry the object `lares handle attest` printed"); }
  const statement = asAttestation(parsed);
  if (!statement) {
    return refuse(args, "the statement lacks prefix · headEventCid · sig, or its claim does not read as a structured edge (a known surface + its subject) — such a statement verifies nothing");
  }

  // THE CHAIN COMES FROM THE READER'S OWN SIDE — a carried card, else this vessel's recognition memory.
  let chain: readonly HandleKelEvent[] | null = null;
  let chainSource = "";
  const cardPath = typeof args.options["card"] === "string" ? args.options["card"] : undefined;
  if (cardPath) {
    let card: { nym?: unknown; chain?: unknown };
    try { card = JSON.parse(readFileSync(cardPath, "utf8")) as { nym?: unknown; chain?: unknown }; }
    catch (err) { return refuse(args, `cannot read the card= file "${cardPath}": ${err instanceof Error ? err.message : String(err)}`); }
    if (!Array.isArray(card.chain) || card.chain.length === 0) {
      return refuse(args, `the card= file "${cardPath}" carries no handle-KEL chain — a card without its chain proves nothing`);
    }
    if (typeof card.nym === "string" && card.nym !== statement.prefix) {
      return refuse(args, "the carried card names a DIFFERENT Handle than the statement — carry the card of the Handle that signed it");
    }
    chain = card.chain as HandleKelEvent[];
    chainSource = "card";
  } else {
    const r = await runVerb("circle-list", { nym: statement.prefix }, await vesselDid());
    if (r.status === "error") throw new Error(r.errorMessage ?? "the names book did not answer");
    const held = summaryOutput(r)?.["chain"];
    if (!Array.isArray(held) || held.length === 0) {
      emit(args, {
        ok: false,
        error: {
          code: "not-found",
          message: `nobody here has met ${statement.prefix.slice(0, 24)}…, so no key history of theirs stands to check the statement against`,
          hint: "carry the Handle's card: `lares handle verify-attestation <statement> card=<card.json>`",
        },
        data: { verdict: "unknown", prefix: statement.prefix, chainSource: "none" },
        human: () => {
          console.error(`lares handle verify-attestation: nobody here has met ${statement.prefix.slice(0, 24)}….`);
          console.error("  carry its card: card=<card.json>");
        },
      });
      return exitFor("not-found");
    }
    chain = held as HandleKelEvent[];
    chainSource = "names-book";
  }

  const verdict = await verifyAttestation(chain, statement);
  if (!verdict.ok) {
    const reason = verdict.reason ?? "the attestation does not verify against this chain";
    emit(args, {
      ok: false,
      error: { code: "verb-error", message: reason },
      data: {
        verdict: "refused", reason, prefix: statement.prefix, claim: statement.claim,
        claimSurface: statement.claim.surface, claimSubject: handleClaimSubject(statement.claim),
        headEventCid: statement.headEventCid, chainSource,
        chainVerify: "refused", surfaceVerify: "out-of-scope",
      },
      human: () => {
        console.error(`lares handle verify-attestation: REFUSED — ${reason}`);
        console.error(`  claim: ${statement.claim.surface} → ${handleClaimSubject(statement.claim)}   handle: ${statement.prefix.slice(0, 24)}…`);
      },
    });
    return exitFor("verb-error");
  }

  emit(args, {
    ok: true,
    data: {
      verdict: "holds", prefix: statement.prefix, claim: statement.claim,
      // The STRUCTURED EDGE, flattened for a peer that greps: WHICH adapter answers, and WHICH foreign name.
      claimSurface: statement.claim.surface, claimSubject: handleClaimSubject(statement.claim),
      ...(statement.claim.returnLocator === undefined ? {} : { claimReturnLocator: statement.claim.returnLocator }),
      headEventCid: statement.headEventCid, chainSource,
      // ★ THE SPLIT, ON THE MACHINE CHANNEL — an agent must never read a chain-verify as a surface-verify.
      chainVerify: "verified", surfaceVerify: "out-of-scope",
    },
    human: () => {
      console.log(`the Handle SAID IT: ${statement.prefix.slice(0, 24)}… signed [${statement.claim.surface} → ${handleClaimSubject(statement.claim)}] under its current head.`);
      console.log(`  chain-verify: PASSED reader-locally (chain from the ${chainSource}; no board, no network consulted).`);
      console.log(`  surface-verify: NOT RUN — this says nothing about whether the claim holds in the world.`);
      console.log(`  a face may honestly sign a dns-control edge and hold no such zone; reaching the ${statement.claim.surface} surface is a separate act.`);
    },
  });
  return 0;
}

/**
 * `lares handle attest surface=<kind> subject=<name> [return-locator=<where>]` — mint a STRUCTURED edge.
 *
 * ★ TWO FLAGS, NOT A SENTENCE AND NOT A JSON BLOB. ★ A claim asserts that this Handle stands in a NAMED
 * relation to a NAMED foreign subject, readable by a peer sharing none of our context (the operator's
 * ruling). `surface=` names the adapter family's entry and therefore WHOSE authority answers the check;
 * `subject=` names the foreign name in that surface's own grammar. The subject rides ONE flag across every
 * surface, so a NEW adapter opens this door by naming a new `surface=` value and adds no flag — the union's
 * "a new adapter is a new MEMBER" law, spoken at the door. `return-locator=` carries where the surface half
 * looks for the leg coming back; absent, the adapter reads its own conventional location.
 *
 * A CLOSED VOCABULARY REFUSES A TYPO LOUDLY. A free-text claim minted an edge no adapter answers and nothing
 * surfaced until a reader tried to check it; here an unknown surface refuses at the door and names the entries.
 */
async function handleAttest(args: ParsedArgs): Promise<number> {
  const surface = args.options["surface"];
  const subject = args.options["subject"];
  const spelling = `lares handle attest surface=<${HANDLE_CLAIM_SURFACES.join("|")}> subject=<name> [return-locator=<where>] [persona=<index>]`;
  if (!surface || !subject) {
    return refuse(args, `attest wants a STRUCTURED claim, never prose: ${spelling}`);
  }
  const claim = handleClaimFrom(surface, subject, typeof args.options["return-locator"] === "string" ? args.options["return-locator"] : undefined);
  if (!claim) {
    return refuse(args, `no adapter answers surface "${surface}" with subject "${subject}" — the surfaces it answers: ${HANDLE_CLAIM_SURFACES.join(" · ")}`);
  }
  const statement = (await signedAct(args, "attest", { claim }))["statement"] as HandleAttestation;
  // A standalone signed statement the operator carries out-of-band; a reader verifies it against the surface.
  console.log(JSON.stringify(statement));
  return 0;
}


export async function cmdHandle(args: ParsedArgs): Promise<number> {
  try { return await runHandle(args); }
  catch (err) {
    if (!(err instanceof FaceCardUnread)) throw err;
    console.error(`refused: ${err.message}`);
    return 1;
  }
}

async function runHandle(args: ParsedArgs): Promise<number> {
  const sub = args.positional[0] as (typeof HANDLE_VERBS)[number] | undefined;
  switch (sub) {
    case "publish": return await handlePublish(args);
    case "rotate": {
      const card = (await signedAct(args, "rotate"))["card"] as HandleCard;
      console.log(`[lares handle] rotated "${card.glamour}" — nym ${card.nym.slice(0, 24)}… seats a fresh key (act ${card.actCid.slice(0, 16)}…, ${card.parents.length} parent(s))`);
      return 0;
    }
    case "take-down":
    case "put-back": {
      const down = sub === "take-down", moved = (await signedAct(args, sub))["moved"] === true;
      console.log(`[lares handle] ${down
        ? moved ? "your claim came down on this Nexus's board. The name lives on, here and everywhere else; `lares handle put-back` shows it again" : "your claim stood taken down already; nothing moved"
        : moved ? "your claim shows again on this Nexus's board" : "your claim showed already; nothing moved"}`);
      return 0;
    }
    case "burn": {
      const card = (await signedAct(args, "burn", args.flags["from-persona"] === true ? { fromPersona: true } : {}))["card"] as HandleCard;
      const hand = args.flags["from-persona"] === true ? "the persona buried it from above" : "the seated key buried it";
      console.log(`[lares handle] burned "${card.glamour}" — nym ${card.nym.slice(0, 24)}… ends here, and readers refuse it (${hand})`);
      return 0;
    }
    case "verify-attestation": return await handleVerifyAttestation(args);
    case "attest": return await handleAttest(args);
    default:
      return refuse(args, sub ? `unknown sub-verb "${tableCovers(sub)}"` : "name a sub-verb");
  }
}
