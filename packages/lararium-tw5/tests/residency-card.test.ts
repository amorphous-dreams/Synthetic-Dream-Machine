/** lar:///engine.residency.resolves lets each reader inspect the wiki's ordered layers. */
import { describe, expect, test } from "vitest";
import { CANON, DAEMON, callRig, only, reader, restCarrier, rig } from "./door-rig.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { houseCarrier, skipNote, wikiSkip } from "./test-wiki.js";

describe.skipIf(wikiSkip)(`residency layers${skipNote}`, () => {
  test("the reader sees priority and kāpae, and cannot see a layer outside its grant", async () => {
    const r = await rig({ shore: true });
    await r.seat(CANON, { title: "A", text: "lower" });
    await r.seat(DAEMON, { title: "A", text: "upper" });
    const read = async (by?: typeof only) => (await r.filter({ filter: "[[A]lar.residency[]]" }, by)).titles.map((s: string) => JSON.parse(s))[0];
    expect(await read()).toEqual([{ bag: DAEMON, state: "live", answers: true }, { bag: CANON, state: "live", answers: false }]);
    expect(await read(only)).toEqual([{ bag: DAEMON, state: "live", answers: true }]);
    await r.composite.storeForBag(DAEMON)!.tombstone("A", r.ORIGIN);
    await r.landed();
    expect(await read()).toEqual([{ bag: DAEMON, state: "kapae", answers: true }, { bag: CANON, state: "live", answers: false }]);
    expect(await read(only)).toEqual([{ bag: DAEMON, state: "kapae", answers: true }]);
    const secret = "lar:///ha.ka.ba/bags/secret";
    const hidden = new MemoryTiddlerStore(secret);
    r.composite.addLayer({ bagId: secret, store: hidden, writable: false });
    await hidden.put({ tiddler: { title: "A", text: "private winner" } }, r.ORIGIN);
    await r.landed();
    expect(await read(only)).toEqual([{ bag: DAEMON, state: "kapae", answers: false }]);
  });
  test("the card answers by its own page, with a title and no host handler", async () => {
    const r = await callRig({ cards: ["lar:///engine.residency.resolves"] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    await r.seat(CANON, { title: "Room", text: "lower" });
    await r.seat(DAEMON, { title: "Room", text: "upper" });
    const answer = await r.call("lar:///engine.residency.resolves", { title: "Room" });
    expect(answer.human).toContain("Residency for Room");
    const readOnly = await r.call("lar:///engine.residency.resolves", { title: "Room" }, reader);
    expect(readOnly.human).toContain(DAEMON);
    expect(answer.human).toContain(DAEMON);
    expect(answer.human).toContain(CANON);
    expect(answer.human.indexOf(DAEMON)).toBeLessThan(answer.human.indexOf(CANON));
    expect(answer.human).toContain(`→ ${DAEMON}`);
    await r.composite.storeForBag(DAEMON)!.tombstone("Room", r.ORIGIN);
    await r.landed();
    const hidden = await r.call("lar:///engine.residency.resolves", { title: "Room" });
    expect(hidden.human).toContain(`→ ${DAEMON}  (kāpae)`);
    expect(hidden.human).not.toContain(`→ ${CANON}`);
    expect(hidden.human).toContain("A kāpae answers");
    const absent = await r.call("lar:///engine.residency.resolves", { title: "Nobody holds this" });
    expect(absent.human).toContain("No visible layer holds this title");
  });
  test("the card reads the wiki named by the title address", async () => {
    const shelf = await rig({ as: "residency shelf" });
    const r = await callRig({ cards: ["lar:///engine.residency.resolves"], wikis: { shelf } });
    await r.seatCanon(shelf, "lar:///engine.residency.resolves");
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    await shelf.seat(DAEMON, { title: "Shelf Room", text: "shelf" });
    const answer = await r.call("lar:///engine.residency.resolves", { title: "lar://shelf/#Shelf%20Room" });
    expect(answer.human).toContain("Residency for Shelf Room");
    expect(answer.human).toContain(DAEMON);
    const addressed = await r.call("lar://shelf/engine.residency.resolves", { title: "Shelf Room" });
    expect(addressed.human).toContain(DAEMON);
  });

  test("a silent upper layer names itself and leaves the lower winner uncertain", async () => {
    const r = await callRig({ cards: ["lar:///engine.residency.resolves"] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    await r.seat(DAEMON, { title: "Room", text: "lower" });
    const silent = "lar:///ha.ka.ba/bags/silent";
    const store = new MemoryTiddlerStore(silent);
    Object.defineProperty(store, "readNow", { value: undefined });
    r.composite.addLayer({ bagId: silent, store, writable: false });
    const upper = "lar:///ha.ka.ba/bags/upper";
    r.composite.addLayer({ bagId: upper, store: new MemoryTiddlerStore(upper), writable: false });
    const card = "lar:///engine.residency.resolves";
    await restCarrier(r, upper, card, houseCarrier(card));
    const answer = await r.call("lar:///engine.residency.resolves", { title: "Room" });
    expect(answer.human).toContain(`${silent}  (unknown: layer gave no answer)`);
    expect(answer.human).toContain(DAEMON);
    expect(answer.human).not.toContain(`→ ${DAEMON}`);
  });

});
