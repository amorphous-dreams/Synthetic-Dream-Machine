/**
 * view-projector — a projector over a wiki no store stands behind. The product asks its stores whose a carrier is; a suite that
 * plants tiddlers straight into a wiki names each one's bag in the field `rig-bag`, and this stand-in answers for the stores off
 * that field. A suite with real stores hands them in as `stores`, topmost first, and they answer. A composition the suite hands in speaks first, method by method.
 */
import { LarDiskProjector as Projector, type LarDiskProjectorOptions } from "../src/disk-projector.js";

type Composition = LarDiskProjectorOptions["composition"];
type Store = { get(title: string): Promise<{ readonly meta?: { readonly deleted?: boolean } } | null>; listVisible(): Promise<readonly string[]> };
type Wiki = { allTitles?: () => string[]; getTiddler?: (title: string) => { fields: Record<string, unknown> } | null | undefined };

export class LarDiskProjector extends Projector {
  constructor(opts: Omit<LarDiskProjectorOptions, "composition"> & { readonly composition?: Partial<Composition>; readonly stores?: ReadonlyMap<string, Store> }) {
    const seat: { wiki: () => Wiki | undefined } = { wiki: () => undefined };
    const bagOf = async (title: string): Promise<string | null> => {
      for (const [bag, store] of opts.stores ?? []) { const record = await store.get(title); if (record) return record.meta?.deleted === true ? null : bag; }
      if (opts.stores) return null;
      const bag = seat.wiki()?.getTiddler?.(title)?.fields["rig-bag"]; return typeof bag === "string" ? bag : null;
    };
    super({ ...opts, composition: {
      resolve: async (title) => { const bagId = await bagOf(title); return bagId === null ? null : { bagId }; },
      titles: async (bagId) => {
        if (opts.stores) return await opts.stores.get(bagId)?.listVisible() ?? [];
        const held: string[] = [];
        for (const title of seat.wiki()?.allTitles?.() ?? []) if (await bagOf(title) === bagId) held.push(title);
        return held;
      },
      draw: async (uri) => {
        const bag = await bagOf(uri);
        if (bag === null) return null;
        return { file: opts.mirrors.some((m) => m.bagId === bag) ? await opts.carrierFileFn(uri) : null, bags: new Map([[uri, bag]]) };
      },
      ...opts.composition,
    } });
    seat.wiki = () => (this as unknown as { _tw5?: { $tw: { wiki: Wiki } } | null })._tw5?.$tw.wiki;
  }
}
