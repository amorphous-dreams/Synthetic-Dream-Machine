/** The one working layer port a rig hands the resolver: a face's own layer, at the address its private name computes. */
import { layerDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import type { HeldLayer } from "../src/layer-standing.js";

export const ownLayerUrl = (slug: string, fill = 7): string => layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(fill), slug), "working");
export const ownLayer = (fill = 7) => async (slug: string): Promise<HeldLayer> => ({ url: ownLayerUrl(slug, fill), owner: null, writes: true });
/** A face's own draft or personal layer of a wiki, at the address the same private name computes. */
export const ownFaceLayerUrl = (slug: string, kind: "draft" | "personal", fill = 7): string => layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(fill), slug), kind);
export const ownFaceLayer = (fill = 7) => async (slug: string, kind: "draft" | "personal"): Promise<string> => ownFaceLayerUrl(slug, kind, fill);
