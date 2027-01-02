import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { IslandMsg_Manifest, JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import type { VerbReactor } from "@lararium/tw5";
import type { faceAsks } from "./face-ask.js";

type Face = NonNullable<IslandMsg_Manifest["daemonAuth"]> | JoinedFaceAuth;

/** Read the asking face's layer and its write slot. */
export function workingLayerSeat(asks: ReturnType<typeof faceAsks>, ports: {
  slug: (face: Face, word: string) => Promise<string>;
  layer: (face: Face, slug: string) => Promise<{ readonly owner: unknown; readonly url: string } | null>;
  rests: (face: Face, url: string) => Promise<boolean>;
  writeSlot: (face: Face, slug: string) => Promise<string | null>;
}): VerbReactor {
  return asks.forAFace("working-layer-seat", async (args, context) => {
    const face = asks.askerOf(context);
    const word = typeof args["slug"] === "string" ? args["slug"].trim() : "";
    if (!word) throw new VerbRefusal("working-layer-seat-incomplete", "working-layer-seat-incomplete: name the wiki (`slug`)");
    const slug = await ports.slug(face, word);
    const layer = await ports.layer(face, slug);
    const bound = layer !== null && (layer.owner !== null || await ports.rests(face, layer.url));
    return { ok: true, slug, writeSlot: await ports.writeSlot(face, slug), bound };
  });
}
