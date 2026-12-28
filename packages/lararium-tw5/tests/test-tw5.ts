/**
 * test-tw5 — the one engine a test file's action reactors stand beside.
 *
 * A reactor parses every carrier inside the VM (`parseCarrier`), so it takes an engine as its deserializer registry, as every
 * production wiring hands it one. This boots the house wiki once per file at import (vitest gives each file its own module
 * graph) and exposes it as the `Tw5Deserializer` a reactor's options carry, so a sync rig reaches it without an await.
 *
 * The core blob is a build artifact: where it stands absent, the bridge answers every call by naming the cure, never a
 * silent host parse in its place.
 */

import { makeTw5Deserializer, type Tw5Deserializer } from "../src/action-handler.js";
import { bootTestWiki, wikiSkip } from "./test-wiki.js";

function absent(reason: string): Tw5Deserializer {
  const refuse = (): never => { throw new Error(`test-tw5: no engine — ${reason}`); };
  return { deserialize: refuse, configText: refuse, parseFields: refuse, renderCarrier: refuse, serializeBundle: refuse, contentTypeFromExt: refuse, memeticOps: refuse, relinks: refuse, enters: refuse, lands: refuse };
}

/** The file's booted house wiki as a deserializer registry. */
export const tw5: Tw5Deserializer = wikiSkip ? absent(wikiSkip) : makeTw5Deserializer(await bootTestWiki());
