/**
 * cas-pack — many content-addressed bodies in one file: a header line naming each member's CID and length, then the bodies in
 * that order. The pack claims nothing of its own: a reader hashes each member against the CID that names it.
 *
 * ONE ASK BRINGS A PACK (`CAS_PACK_ROUTE`): the asker posts the CIDs it lacks (`casPackAsk`) and the house answers one pack of those it
 * holds. A pack that arrived whole says by its header which of them the house lacks; one cut short still hands over each member that
 * came whole, and the asker posts the rest.
 */
import { sha256HexBytesSync } from "./crypto.js";

/** Where a house answers a pack: a POST whose body `casPackAsk` spells. */
export const CAS_PACK_ROUTE = "/cas/pack";
/** The ask for these bodies, one CID a line. */
export const casPackAsk = (cids: Iterable<string>): string => [...cids].join("\n");
/** The CIDs an ask names, each once. */
export const readCasPackAsk = (ask: string): string[] => [...new Set(ask.split("\n").filter((cid) => /^[0-9a-f]{64}$/.test(cid)))];

const CAS_PACK_FORMAT = "lararium-cas-pack" as const;

/** The header line for these members, newline and all; the bodies follow it in the same order. */
export function casPackHeader(members: Iterable<readonly [cid: string, bytes: Uint8Array]>): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify({ format: CAS_PACK_FORMAT, members: [...members].map(([cid, bytes]) => [cid, bytes.byteLength]) })}\n`);
}

type CasPackIndex = ReadonlyMap<string, readonly [start: number, end: number]>;

/** What arrived of a pack: where each member whose last byte came rests, and whether the pack came whole; null where no header reads. */
export function casPackArrived(pack: Uint8Array): { readonly index: CasPackIndex; readonly whole: boolean } | null {
  try {
    let at = pack.indexOf(10) + 1;
    const { format, members } = JSON.parse(new TextDecoder().decode(pack.subarray(0, at))) as { format: unknown; members: [string, number][] };
    if (format !== CAS_PACK_FORMAT) return null;
    const all = members.map(([cid, length]) => [cid, [at, at += length] as const] as const);
    return { index: new Map(all.filter(([, [, end]]) => end <= pack.byteLength)), whole: at === pack.byteLength };
  } catch { return null; }
}

/** Where each member rests in a pack, or null where the bytes read as no whole pack. */
export function casPackIndex(pack: Uint8Array): CasPackIndex | null {
  const arrived = casPackArrived(pack);
  return arrived?.whole ? arrived.index : null;
}

type Members = readonly (readonly [cid: string, bytes: Uint8Array])[];

/** The members of one answer whose bytes hash to their names, and whether the answer came whole; null where the house answers no pack. */
async function askPack(cids: Iterable<string>, origin: string, doFetch: typeof fetch): Promise<{ readonly members: Members; readonly whole: boolean } | null> {
  const parts: Uint8Array[] = [];
  try {
    const res = await doFetch(`${origin}${CAS_PACK_ROUTE}`, { method: "POST", body: casPackAsk(cids) });
    if (!res.ok || !res.body) return res.status >= 400 && res.status < 500 ? null : { members: [], whole: false };
    const reader = res.body.getReader();
    for (let read = await reader.read(); !read.done; read = await reader.read()) parts.push(read.value);
  } catch { /* the connection ended early; what came before stands */ }
  const pack = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  parts.reduce((at, part) => { pack.set(part, at); return at + part.byteLength; }, 0);
  const arrived = casPackArrived(pack);
  return {
    members: [...arrived?.index ?? []].map(([cid, [start, end]]) => [cid, pack.subarray(start, end)] as const).filter(([cid, bytes]) => sha256HexBytesSync(bytes) === cid),
    whole: arrived?.whole ?? false,
  };
}

/** What one gathering left out: `whole` says the house answered to the end, so it holds none of `lacks`; otherwise they may still travel. */
export interface PackGathered { readonly lacks: ReadonlySet<string>; readonly whole: boolean }

/**
 * BRING THESE BODIES FROM ONE HOUSE: `land` rests each answer's checked members. A connection cut midway keeps what came whole and asks
 * for the rest, for as long as each answer brings something new. Answers the ones that never came and whether the house's last word came
 * whole, or null where the house answers no pack and each body waits for an ask of its own.
 */
export async function gatherCasPack(cids: Iterable<string>, origin: string, land: (members: Members) => void | Promise<void>, doFetch: typeof fetch = globalThis.fetch.bind(globalThis)): Promise<PackGathered | null> {
  const owed = new Set(cids);
  let whole = true;
  while (owed.size > 0) {
    const answer = await askPack(owed, origin, doFetch);
    if (!answer) return null;
    const fresh = answer.members.filter(([cid]) => owed.delete(cid));
    if (fresh.length > 0) await land(fresh);
    whole = answer.whole;
    if (whole || fresh.length === 0) break;
  }
  return { lacks: owed, whole };
}
