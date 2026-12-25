import type { UdsSessionSigner } from "../../../lararium-node/src/uds-channel/shapes.js";

/** The fixture door's signer: the seat can drop it, and it holds no key. One cast stands for the whole signing face. */
export function fixtureSigner(): UdsSessionSigner & { dropped: boolean } {
  const signer = { dropped: false, drop() { signer.dropped = true; } };
  return signer as unknown as UdsSessionSigner & { dropped: boolean };
}
