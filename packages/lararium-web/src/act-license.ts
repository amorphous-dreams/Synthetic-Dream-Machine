/**
 * act-license — what lets one `lar:service` ask open one host door on the page (dreamdom#/host-services). The projection
 * sink holds one; the module stands apart from the sink's DOM so its law reads and tests without a document.
 */

/** One relayed act: the surface and mount epoch the person acted under, and the control they acted on. */
export interface LarAct { readonly surface: string; readonly epoch: number | null; readonly target: string }

/** The browser's own word on the person's activation, read at the ask. A browser that publishes none answers false. */
export const browserActivation = (): boolean =>
  (globalThis.navigator as (Navigator & { userActivation?: { readonly isActive: boolean } }) | undefined)?.userActivation?.isActive === true;

/**
 * THE ACT LICENSE: what lets one `lar:service` ask open one host door. Two readings must both hold at the ask, and
 * neither stands in for the other: the BROWSER reads the person's activation live (`navigator.userActivation.isActive`),
 * and the page holds the person's UNSPENT act for the asking surface under the mount epoch that surface shows now. An
 * act ends by an event alone: a door spends it, a later act replaces it, or its surface leaves. The page keeps no age
 * for an act and reads no clock: elapsed time neither grants a door nor withholds one.
 */
export function createActLicense(browserActive: () => boolean = browserActivation): {
  note(act: LarAct): void;
  held(): LarAct | null;
  clear(): void;
  spend(surface: string, epoch: number | null): boolean;
} {
  let act: LarAct | null = null;
  return {
    note: (next) => { act = next; },
    held: () => act,
    clear: () => { act = null; },
    spend: (surface, epoch) => {
      if (act === null || act.surface !== surface || act.epoch === null || act.epoch !== epoch || !browserActive()) return false;
      act = null;
      return true;
    },
  };
}
