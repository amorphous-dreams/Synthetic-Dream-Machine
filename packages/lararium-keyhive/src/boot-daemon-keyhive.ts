/**
 * boot-daemon-keyhive — what stays of the old daemon boot: the refusal the founding ceremony throws when no face stands.
 *
 * The daemon island starts no provider any more (`face-identity-gate` clears a face against its own hive). This file
 * waits on one import line in `ceremony-core.ts`; once that line names another home, the file leaves.
 */
export class FacelessKeyhiveRefused extends Error {
  constructor() {
    super("[daemon-keyhive] waking-floor: lightAFace before asking for a Keyhive identity");
    this.name = "FacelessKeyhiveRefused";
  }
}
