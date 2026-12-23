/**
 * cas-pack — many content-addressed bodies in one file: a header line naming each member's CID and length, then the bodies in
 * that order. The pack claims nothing of its own: a reader hashes each member against the CID that names it.
 */
export const CAS_PACK_FORMAT = "lararium-cas-pack" as const;

/** The header line for these members, newline and all; the bodies follow it in the same order. */
export function casPackHeader(members: Iterable<readonly [cid: string, bytes: Uint8Array]>): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify({ format: CAS_PACK_FORMAT, members: [...members].map(([cid, bytes]) => [cid, bytes.byteLength]) })}\n`);
}

/** Where each member rests in a pack, or null where the bytes read as no whole pack. */
export function casPackIndex(pack: Uint8Array): ReadonlyMap<string, readonly [start: number, end: number]> | null {
  try {
    let at = pack.indexOf(10) + 1;
    const { format, members } = JSON.parse(new TextDecoder().decode(pack.subarray(0, at))) as { format: unknown; members: [string, number][] };
    if (format !== CAS_PACK_FORMAT) return null;
    const index = new Map(members.map(([cid, length]) => [cid, [at, at += length] as const]));
    return at === pack.byteLength ? index : null;
  } catch { return null; }
}
