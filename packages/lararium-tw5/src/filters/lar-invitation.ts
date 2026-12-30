/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-invitation
type: application/javascript
module-type: filteroperator
\*/
/**
 * [<text>lar-invitation[nexus]] · [<text>lar-invitation[fingerprint]] · [<text>lar-invitation[bundle]] — what a pasted paper says
 * before any press sends it. An invitation reads through the house's one charter parser and roster law, so it answers only where a
 * lineage signs it: `nexus` the Nexus it founds, `fingerprint` one short digest for each seated key. `bundle` lifts the admit bundle
 * out of a whole `json=true` answer and passes any other text as it stands, for the vessel to judge. No suffix names a sender: the
 * papers carry none that a page can check.
 */
import { parseNexusDoc } from "@lararium/mesh/nexus-doc-text";
import { canonicalJson, sha256HexSync } from "@lararium/mesh/crypto";
import { SEAT_FINGERPRINT_DOMAIN } from "@lararium/mesh/domains";
import { NEXUS_AID_PATTERN, sealKeySetHash, verifySealLineage, weakSeatOf } from "@lararium/mesh/wax-stamp";

type Source = (callback: (tiddler: unknown, title: string) => void) => void;

/**
 * The Nexus and seated keys a signed charter holds, or null: the mesh's `foundingRoster` and `nexusAidOf` law over the mesh's own
 * lineage judge. It stands spelled here because their module carries the replicated store's engine, which no wiki module can hold;
 * the pane's test pins the two readings together, and the vessel judges the charter once more at the accept.
 */
function signed(text: string): { readonly nexus: string; readonly keys: readonly string[] } | null {
  const doc = parseNexusDoc(text), chain = doc?.sealLineage;
  if (!doc || !chain?.length) return null;
  const keys = [...new Set(doc.kahu.map((seat) => seat.verifyingKey?.toLowerCase() ?? "").filter((key) => /^[0-9a-f]{64}$/.test(key)))].sort();
  const nexus = chain[0]!.epochCid;
  if (!NEXUS_AID_PATTERN.test(nexus) || weakSeatOf(keys) !== null || !verifySealLineage([...chain])) return null;
  return chain[chain.length - 1]!.keySetHash === sealKeySetHash(keys, doc.threshold) ? { nexus, keys } : null;
}

/** A seat's fingerprint, as the mesh's `seatFingerprint` spells it. */
const fingerprint = (key: string): string => sha256HexSync(canonicalJson({ kind: SEAT_FINGERPRINT_DOMAIN, key })).slice(0, 20).match(/.{4}/g)!.join("-");

function read(part: string, text: string): string[] {
  if (part === "bundle") {
    try {
      const said = JSON.parse(text) as { data?: { bundle?: unknown }; bundle?: unknown } | null;
      const inner = said?.data?.bundle ?? said?.bundle;
      return [inner === undefined ? text : JSON.stringify(inner)];
    } catch { return [text]; }
  }
  const held = signed(text);
  if (!held) return [];
  return part === "nexus" ? [held.nexus] : part === "fingerprint" ? held.keys.map(fingerprint) : [];
}

export function larInvitation(source: Source, operator: { operand: string }): string[] {
  const out: string[] = [];
  source((_tiddler, title) => { out.push(...read(operator.operand, title)); });
  return out;
}
export { larInvitation as "lar-invitation" };
