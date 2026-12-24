/**
 * house-floor — THE CODE A CHECKOUT HOUSE'S FLOOR CARRIES, as one seam (floor.road.reads-whole).
 *
 * A checkout house cuts its checkout canon into its floor at each boot and on each hint (`checkout-floor`). The cut carries a floor's
 * code fields (engine, plugins): the genesis floor's at the boot's cut, and the local floor its Nexus stages (the seed follow) once
 * the boot claims that floor's attempt (`VesselFloorArgs.houseCode`, floor.mounts.what-it-stages). Every re-cut, the boot's and the
 * hints', rides the code standing then, and each cut that carries a local floor's code names that floor, so the boot's par
 * settlement reads a house cut as standing on the floor whose code it carries (`floorOf`): par for a staged floor, a revert where the
 * claim fell to the prior floor.
 *
 * This state stood as closures inside the vessel's open, reached by typecheck alone; here it stands as one seam the vessel binds and
 * a witness drives boot by boot (`house-floor-carries-the-staged-pin.test.ts`). It reads no clock and writes no record: the cut it
 * is handed writes the floor, and the daemon document's pin, attempt and settlement stay with `@lararium/mesh/floor-pin`.
 */
import type { CheckoutFloorCut } from "./checkout-floor.js";

/** A floor's code fields: the engine and the plugins offering every mount loads. */
export interface FloorCode { readonly engine: string; readonly plugins: string }

export interface HouseFloor {
  /** The house floor's manifest CID standing now; null before the boot's cut, or where none stood. */
  readonly cid: () => string | null;
  /** The carrier paths the standing cut read; null where a last verified floor stands in for a refused cut. */
  readonly paths: () => readonly string[] | null;
  /** The boot's cut over the genesis floor's code. Throws where the checkout refuses; the code stands either way, so a later re-cut reads it. */
  boot(code: FloorCode): CheckoutFloorCut;
  /** A floor that stands in for a refused boot cut (the last verified one): the house reads it, with no paths. */
  standOn(cid: string): void;
  /** One re-cut over the code standing now (the hints' pass); the cut stands only once `moved` hands it back. */
  recut(known: readonly string[] | null): CheckoutFloorCut;
  /** Whether the checkout still reads as the standing cut read it; false where a stand-in floor or none stands. */
  stands(): boolean;
  /** A re-cut that published: it stands. */
  moved(cut: CheckoutFloorCut): void;
  /** THE HOUSE FLOOR CARRIES WHAT ITS NEXUS STAGES: the standing cut takes `manifest`'s code where it moved, its canon unread again (a
   *  stand-in floor re-cuts whole); the same code only names the floor. */
  carry(manifest: string): Promise<void>;
  /** The floor a house cut stands on: the local floor whose code it carries, else the cut itself. */
  floorOf(cid: string): string;
  /** The local floor whose code the house floor carries now; null while it carries the genesis code. */
  readonly carrying: () => string | null;
}

export function houseFloor(o: {
  /** The checkout cut over one code (`cutCheckoutFloor` with its staging bound). */
  readonly cut: (code: FloorCode, known: readonly string[] | null) => CheckoutFloorCut;
  /** Whether the checkout still stands as a cut read it (`checkoutFloorStands`). */
  readonly stands: (cut: CheckoutFloorCut) => boolean;
  /** A standing cut's canon under other code (`restampCheckoutFloor` with its staging bound). */
  readonly restamp: (cut: CheckoutFloorCut, code: FloorCode) => CheckoutFloorCut;
  /** A floor manifest's code fields off the runtime CAS; null where it reads no manifest. */
  readonly codeOf: (manifest: string) => FloorCode | null;
  readonly log?: { readonly info: (line: string) => void; readonly warn: (line: string) => void };
}): HouseFloor {
  const log = o.log ?? { info: (line: string) => console.info(line), warn: (line: string) => console.warn(line) };
  let code: FloorCode | null = null;
  let codeFloor: string | null = null;
  let standing: { readonly cid: string; readonly paths: readonly string[] | null; readonly cut?: CheckoutFloorCut } | null = null;
  const carries = new Map<string, string>();
  const named = (cut: CheckoutFloorCut): CheckoutFloorCut => { if (codeFloor !== null) carries.set(cut.manifestCid, codeFloor); return cut; };
  const recut = (known: readonly string[] | null): CheckoutFloorCut => {
    if (code === null) throw new Error("[floor] the house floor stood no code: no boot cut ran");
    return named(o.cut(code, known));
  };
  const stand = (cut: CheckoutFloorCut): void => { standing = { cid: cut.manifestCid, paths: cut.paths, cut }; };
  return {
    cid: () => standing?.cid ?? null,
    paths: () => standing?.paths ?? null,
    carrying: () => codeFloor,
    boot(genesis) { code = genesis; const cut = recut(null); stand(cut); return cut; },
    standOn(cid) { standing = { cid, paths: null }; },
    recut,
    stands: () => standing?.cut !== undefined && o.stands(standing.cut),
    moved: stand,
    async carry(manifest) {
      if (code === null || standing === null || codeFloor === manifest) return;
      const fields = o.codeOf(manifest);
      if (!fields) { log.warn(`[floor] the house floor keeps its code: the local floor ${manifest.slice(0, 12)}… reads no manifest in the runtime CAS`); return; }
      const was = { code, floor: codeFloor };
      codeFloor = manifest;
      // The same code: the standing cut already carries it, so it names that floor and moves nothing.
      if (code.engine === fields.engine && code.plugins === fields.plugins) { carries.set(standing.cid, manifest); return; }
      code = fields;
      try {
        const cut = standing.cut ? named(o.restamp(standing.cut, code)) : recut(standing.paths);
        stand(cut);
        log.info(`[floor] the house floor carries the local floor ${manifest.slice(0, 12)}…'s code: checkout floor ${cut.manifestCid.slice(0, 12)}… over plugins ${fields.plugins.slice(0, 12)}…`);
      } catch (e) {
        code = was.code; codeFloor = was.floor;
        throw e;
      }
    },
    floorOf: (cid) => carries.get(cid) ?? cid,
  };
}
