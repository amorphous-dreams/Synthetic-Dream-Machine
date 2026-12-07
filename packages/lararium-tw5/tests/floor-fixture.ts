/** A fixture floor: the test wiki's engine (vendored core, both skins), the texts laid through its deserializer, then derived. */
import { bootTestWiki } from "./test-wiki.js";
import { deriveAffordanceFloor, ingestTexts } from "../src/affordance-derive.js";
import type { AffordancePack } from "../src/affordance-pack.js";

export async function deriveFixtureFloor(texts: readonly string[]): Promise<AffordancePack> {
  const engine = await bootTestWiki();
  return deriveAffordanceFloor(engine, ingestTexts(engine, texts));
}
