/**
 * node-wiki-island — Node.js primary wiki island entry point.
 *
 * Sovereign wiki island. Runs the sovereign-island-model lifecycle with
 * makeWikiPrimaryBehavior: disk projection (from manifest.diskMirrors) +
 * inline wiki:place-verb dispatch (residency ACTION verbs, the shore).
 *
 * Recipe expansion (top wins; laid, seeded, booted, then mounted) — per-wiki live
 * layers above, canon + libraries + floor below:
 *   wikis/{slug}/temp     (volatile per-island)
 *   wikis/{slug}/draft    (CRDT, drafts)
 *   wikis/{slug}/personal (CRDT, cross-device view state)
 *   wikis/{slug}/working  (CRDT, operator's saved edits route here)
 *   bags/{slug}           (CRDT, the wiki's canon; read-only, promotion target)
 *   libraryBags            (CRDT, optional content libraries: the lararium and lares bags)
 *   oracle                 (CRDT, engine core + plugins — the universal floor)
 *
 * Write routing happens via the in-wiki bag-paths cascade.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/node-wiki-island
 */

import { runSovereignWorker }      from "./sovereign-island-model.js";
import { speakFacesFromShelf } from "./face-labels.js";
import { standFaceBasesReader } from "./face-bases-reader.js";
import { seatNodeCallScope } from "./node-call-scope.js";
import { createEngineMeter } from "./engine-meter.js";
// THIS THREAD'S OWN ENGINE METER, armed at load while its heap stays small: each heavy load it names carries the engine beside it.
createEngineMeter({ isolate: "wiki island", log: (line) => console.warn(`[wiki island] ${line}`) }).arm();
// A wiki verb's changes tag its call across every await (`call-touches`): its answer reports them, even none.
seatNodeCallScope();
speakFacesFromShelf();
// A HAT'S WORKING DOCUMENT RESTS IN THIS THREAD: the vessel's bases keeper asks here, so the reader stands here by name.
standFaceBasesReader();
import { makeWikiPrimaryBehavior } from "./island-behaviors.js";

runSovereignWorker((manifest) => {
  return makeWikiPrimaryBehavior(manifest);
});
