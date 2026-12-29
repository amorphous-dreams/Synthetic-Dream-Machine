/**
 * dyad-reader — the reader of one device's standing in one fleet, and the refusal where none stands.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/dyad-reader
 */
/** The island's ask for one device's standing in one fleet, answered by the vessel's own fold of that fleet's board. */
export type DyadReader = (fleetRootDid: string, deviceVerifyingKey: string) => import("@lararium/mesh/edge-kapae").EdgeStanding | Promise<import("@lararium/mesh/edge-kapae").EdgeStanding>;

/**
 * The dyad's reader a gate asks through, or a refusal by name. A gate that binds or seats a device reads that
 * device's standing first; with no reader composed it cannot read one, and it never reads the absence as `clear`.
 */
export function requireDyadReader(reader: DyadReader | undefined, gate: "the Binding Gate" | "the join gate" | "the grant founder" | "the content-key seat" | "the seat summons"): DyadReader {
  if (!reader) {
    throw new Error(
      `[daemon] DyadReaderAbsent: ${gate} reads a device's standing off the vessel's own fold of its fleet board, and this island ` +
      "holds no door to ask through — it binds and seats nobody.",
    );
  }
  return reader;
}
