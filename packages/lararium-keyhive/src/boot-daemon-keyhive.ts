/**
 * boot-daemon-keyhive — the refusal the founding ceremony throws when no face stands.
 *
 * A daemon island starts no provider: `face-identity-gate` clears a face against its own hive. `ceremony-core.ts` imports
 * this one class.
 */
export class FacelessKeyhiveRefused extends Error {
  constructor() {
    super("[daemon-keyhive] waking-floor: lightAFace before asking for a Keyhive identity");
    this.name = "FacelessKeyhiveRefused";
  }
}
