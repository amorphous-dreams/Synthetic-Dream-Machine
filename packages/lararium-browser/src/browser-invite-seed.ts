/**
 * browser-invite-seed — THE INVITE A PERSON CARRIES IN (pulama-browser K5 slice 3): a Nexus's floor pin and the bundle digest
 * the Nexus vouches for, admitted at the keeper by the person's own act at the glass.
 *
 * Both surfaces admit to the mesh by invite (operator ruling 2026-12-10, both-surfaces-invite): the closed beta hands its
 * invites out tightly, the open beta loosely, and neither admits without one. The anon floor stands first on every vessel: a
 * vessel stands at its floor with no invite, and the invite gates admission to the mesh, never the floor.
 *
 * ONLY THROUGH THE PAGE'S OWN DOOR (the-veil-ladder #/the-base-model, ruling 5): the person pastes the seed's text or opens its
 * file at the page's invite door, and the page hands the text to its keeper's hand door. No URL, query string or fragment
 * carries an invite: a link that admitted would admit whatever the link's author chose. So the seed reads as a JSON record
 * alone, and a text that reads as a URL refuses by name.
 *
 * THE SEED, one record:
 *   schema  "lararium-invite-seed"
 *   nexus   the Nexus AID the invite admits to (`nexus-<hex64>`, as a floor pin names it)
 *   floor   the floor manifest's CID that Nexus pins (sha256, lowercase hex)
 *   bundle  the bundle digest that Nexus vouches for (the image, sha256 of the closure record)
 *
 * OPEN EDGE, named: the seed carries no signature yet. The person's act at the glass (the place unlocked) admits it, as
 * `pulama admit` admits a named root; a seed the Nexus signs, checked against an anchor carried apart from it (as a floor card
 * reads), waits on the Nexus side minting invites.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { isFloorManifest, isFloorNexus, isImageDigest } from "./browser-keeper-admit.js";

/** The schema an invite seed names. */
export const INVITE_SEED_SCHEMA = "lararium-invite-seed";

/** One invite seed: the Nexus, its floor pin, and the bundle it vouches for. */
export interface InviteSeed { readonly nexus: string; readonly floor: string; readonly bundle: string }

/** Why a carried text names no invite. */
export type InviteSeedRefusal =
  | { readonly refusal: "invite-seed-url"; readonly why: string }
  | { readonly refusal: "invite-seed-malformed"; readonly why: string };

/** Read an invite seed off the text the person carried in, or say why it names none. */
export function readInviteSeed(text: string): InviteSeed | InviteSeedRefusal {
  const trimmed = text.trim();
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) || /^[?#]/.test(trimmed)) {
    return { refusal: "invite-seed-url", why: "an invite arrives as the seed's own text or file at the page's door, never as a link: carry in the seed itself" };
  }
  let v: unknown;
  try { v = JSON.parse(trimmed); } catch { return { refusal: "invite-seed-malformed", why: "the carried text reads as no JSON record" }; }
  const r = v as { schema?: unknown; nexus?: unknown; floor?: unknown; bundle?: unknown } | null;
  if (!r || typeof r !== "object" || r.schema !== INVITE_SEED_SCHEMA) return { refusal: "invite-seed-malformed", why: `the record names no ${INVITE_SEED_SCHEMA}` };
  if (typeof r.nexus !== "string" || !isFloorNexus(r.nexus)) return { refusal: "invite-seed-malformed", why: "the seed's nexus reads as no Nexus AID (nexus-<hex64>)" };
  if (!isFloorManifest(r.floor)) return { refusal: "invite-seed-malformed", why: "the seed's floor reads as no floor manifest CID" };
  if (!isImageDigest(r.bundle)) return { refusal: "invite-seed-malformed", why: "the seed's bundle reads as no bundle digest" };
  return { nexus: r.nexus, floor: r.floor, bundle: r.bundle };
}
