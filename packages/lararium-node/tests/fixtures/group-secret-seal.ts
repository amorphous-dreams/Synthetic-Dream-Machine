/** The founding ceremony answers the sealed group secret; `FoundingCeremonyResult` leaves the field unnamed. */
import type { FoundingCeremonyResult } from "@lararium/keyhive";
import type { GroupSecretSeal } from "@lararium/mesh/persona-group-secret";

export const groupSecretSealOf = (f: FoundingCeremonyResult): GroupSecretSeal =>
  (f as FoundingCeremonyResult & { readonly groupSecretSeal: GroupSecretSeal }).groupSecretSeal;
