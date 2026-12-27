/**
 * Capability protocol — provider-neutral authority shore.
 *
 * Mesh owns the shape. Adapters prove it.
 * Keyhive, local-dev stubs, future UCAN/CAIP/EIP-712 bridges, and job
 * handlers can all satisfy this small interface without depending on a concrete
 * provider package.
 */

/** What an act asks of a bag: to read it, or to write, move or remove its records. Giving a seat asks the owner (`layer-seats`), never this gate. */
export type CapabilityAccess = "read" | "edit";

/** Opaque principal identifier: DID, account id, verifying key, or provider handle. */
export type CapabilityPresenter = string;

export interface CapabilityVerifyArgs {
  readonly presenter: CapabilityPresenter;
  readonly bagUrl:    string;
  readonly access:    CapabilityAccess;
  /**
   * HOW THE ASK ARRIVED. `local` reads only when the dispatcher took the verb over the vessel's own presence channel;
   * it never rides in from a claim, so a verifier that grants more to a local session reads this and nothing a peer wrote.
   */
  readonly channel?:  "local";
}

export interface CapabilityVerifyResult {
  readonly ok:      boolean;
  readonly reason?: string;
  /**
   * A refusal's TYPE, for a reader that acts on the kind of denial and never on its words. `layers-unlaid` names a wiki
   * layer the answering island never laid in this life, carrying its uri in `bagUrl`: mount the wiki, then ask again.
   */
  readonly kind?:   "layers-unlaid";
  readonly bagUrl?: string;
}

export interface CapabilityVerifier {
  verify(args: CapabilityVerifyArgs): Promise<CapabilityVerifyResult>;
  /**
   * A verifier that carries the Kahu predicate also answers it for a bag a routed verb names INSIDE its args (the
   * `wiki-act` envelope carries the real destination and source in `args.args`, where `verify`'s bag derivation
   * never looks). Throws a `kahu-reach` refusal for a house canon bag the hand's cabal does not reach.
   */
  kahuReach?(bagUrl: string, act: string, presenter?: string): Promise<void>;
}
