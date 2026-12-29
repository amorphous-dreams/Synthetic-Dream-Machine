/**
 * cas-pack — many content-addressed bodies in one file: a header line naming each member's CID and length, then the bodies in
 * that order. The pack claims nothing of its own: a reader hashes each member against the CID that names it.
 *
 * ONE ASK BRINGS A PACK (`CAS_PACK_ROUTE`): the asker posts the CIDs it lacks (`casPackAsk`) and the house answers one pack of those it
 * holds. A pack that arrived whole says by its header which of them the house lacks; one cut short still hands over each member that
 * came whole, and the asker posts the rest.
 */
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
