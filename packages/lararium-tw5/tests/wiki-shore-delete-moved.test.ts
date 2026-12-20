/**
 * A hand's delete at heads the meme/tiddler has moved past raises the kāpae over the newer edit, never the plain retract that takes its words
 * with the key (lar:///ha.ka.ba/memory/rulings/a-write-never-refuses-a-moved-page). Real TiddlyWiki, real Automerge layers.
 */
import { describe, expect, test } from "vitest";
import { shoreRig, workingBag, remote, turns, storeText, storeDeleted, storeAbsent } from "./wiki-shore-rig.js";
import { wikiSkip, skipNote } from "./test-wiki.js";

describe.skipIf(wikiSkip)(`wiki shore delete at moved heads${skipNote}`, () => {
  test("a delete naming older heads sets the meme/tiddler aside and its newer words rest beneath; one at the heads it stands retracts plainly", async () => {
    const r = await shoreRig();
    await r.adaptor.armSeedCheckpoint();
    const moved = "lar:///t/shore-del/moved";
    const still = "lar:///t/shore-del/still";
    await r.working.writeFamily([{ tiddler: { title: moved, text: "read" } }, { tiddler: { title: still, text: "read" } }], [], remote, { bag: workingBag });
    await r.adaptor.landingIdle();
    const read = r.working.headsNow()!;
    await r.working.writeFamily([{ tiddler: { title: moved, text: "newer words" } }], [], remote, { bag: workingBag });
    await r.adaptor.landingIdle();
    expect(storeText(r, workingBag, moved), "the newer edit stands before the delete").toBe("newer words");
    r.adaptor.landAt(moved, workingBag, read);
    r.wiki.deleteTiddler(moved);
    r.wiki.deleteTiddler(still);
    await r.adaptor.landingIdle();
    await turns(2);
    expect(storeDeleted(r, workingBag, moved), "the mark rises over the newer edit").toBe(true);
    expect(String(r.doc(workingBag).tiddlers[moved]?.tiddler.text), "its words rest beneath the mark").toBe("newer words");
    expect(storeAbsent(r, workingBag, still), "a meme/tiddler nothing moved leaves plainly").toBe(true);
    await r.stop();
  }, 60_000);
});
