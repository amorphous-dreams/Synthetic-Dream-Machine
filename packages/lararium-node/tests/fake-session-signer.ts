/** A session signer that certifies nothing and signs nothing; a drop marks it. */
import type { UdsSessionSigner } from "../src/uds-channel/shapes.js";

export function fakeSigner(): UdsSessionSigner {
  const signer = {
    dropped: false, certificate: null,
    drop() { signer.dropped = true; },
    sign: async () => ({ refusal: "test-signs-nothing" }),
  };
  return signer;
}
