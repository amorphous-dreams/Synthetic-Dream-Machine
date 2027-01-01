/**
 * page-wiki-join — the join pane (`page-join.mem`, `join-panel.ts`) in a real TiddlyWiki, over a stand-in for the vessel's port.
 *
 *   JP1 RED two people walk the pane: an invitation, a reply, a welcome; each text the pane shows matches the one the port gave, and the
 *       page that loads again says "You are in, as <pet name>". CONTROL: the pet name rides no text that crosses.
 *   JP2 RED a refusal says why, and nothing crosses: a blank name, an empty paste, a port that refuses. A refused welcome leaves no word of
 *       a joined face for the next load.
 *   JP4 RED a guest with no face hands in a house's card and its key, together or apart, and the page loads again once both rest here.
 *       CONTROL: a card alone loads nothing and says what it lacks; a torn card or a stray line keeps nothing at all.
 *   JP3 RED a join that waits stands named after a load, finishes by one press where the welcome already landed, and leaves by another.
 */
import { createRequire } from "node:module";
import { expect, test } from "vitest";
import { houseTiddlers } from "./house-pack.js";
import { floorCardCarriageText, hearthFloorCardText } from "@lararium/mesh/hearth-floor-pins";
import { claimAt, floorPinFor, foundPlace } from "../../lararium-mesh/tests/place-claim-fixture.js";
import { keepFloorCarriage, keptFloorCarriage } from "../src/page/floor-carriage.js";
import { JOIN_PREFIX, joinRoad, seatJoin, type JoinEngine } from "../src/page/join-panel.js";

const PANE = "lar:///ha.ka.ba/lararium/tw5/ui/page-join";

function page(o: { face?: string; joins?: Array<{ face: string; waitsOn: "answer" | "boot" }>; kept?: Map<string, string>; names?: Record<string, string>; refuses?: string; people?: number | null; file?: string | null } = {}) {
  const $tw = createRequire(import.meta.url)("tiddlywiki").TiddlyWiki();
  $tw.boot.argv = ["--version"]; $tw.boot.boot();
  const body = houseTiddlers[PANE]!.text;
  $tw.wiki.addTiddler(new $tw.Tiddler({ title: PANE, type: "text/vnd.tiddlywiki", text: body }));
  const listeners = new Map<string, (event: { param?: string }) => boolean>(), crossed: string[] = [], worn: string[] = [], saved: string[] = [], kept = o.kept ?? new Map<string, string>();
  const shelf = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
  const refuse = (): void => { if (o.refuses) throw new Error(o.refuses); };
  const send = joinRoad(() => ({
      joinOffer: async (text, name) => { refuse(); crossed.push(`offer ${text} as ${name}`); return { text: `reply to ${text}` }; },
      joinAnswer: async (text) => { refuse(); crossed.push(`answer ${text}`); },
      joinAbandon: async (face) => { crossed.push(`abandon ${face}`); },
      returnFace: async (file, name) => { refuse(); crossed.push(`return ${new TextDecoder().decode(file)} as ${name ?? "its own name"}`); },
      backUpFace: async (group) => { refuse(); return { file: new TextEncoder().encode(`sealed ${group}`), people: o.people ?? null }; },
      fleetRoot: { offer: async (group) => `invitation of ${group}`, answer: async (group, text) => JSON.stringify({ personaGroup: group, to: text }) },
      verb: async () => ({ faces: [{ mine: false, name: "newt" }, { mine: true, name: o.names?.[o.face ?? ""] }] }),
      session: () => ({ face: o.face ?? null, joins: o.joins ?? [] }),
    }), {
    open: async () => o.file == null ? null : new TextEncoder().encode(o.file),
    save: (name, bytes) => { saved.push(`${name}: ${new TextDecoder().decode(bytes)}`); },
    wear: (face) => { worn.push(face); }, readFace: () => "",
    keepHouse: (text) => keepFloorCarriage(() => shelf, "https://hearth.example", text), again: () => { worn.push("again"); },
    storage: () => ({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, v); }, removeItem: (k) => { kept.delete(k); } }),
  });
  const seat = seatJoin({ wiki: $tw.wiki, Tiddler: $tw.Tiddler, rootWidget: { addEventListener: (type, hear) => { listeners.set(type, hear); } } } as JoinEngine, send);
  const type = (name: string, text: string): void => $tw.wiki.addTiddler(new $tw.Tiddler({ title: `${JOIN_PREFIX}${name}`, text }));
  const at = (name: string): Record<string, unknown> | undefined => $tw.wiki.getTiddler(`${JOIN_PREFIX}${name}`)?.fields;
  const reads = (): string => $tw.wiki.renderTiddler("text/plain", PANE).replace(/\s+/g, " ");
  const html = (): string => $tw.wiki.renderTiddler("text/html", PANE);
  return { $tw, seat, type, at, reads, html, crossed, worn, saved, kept, listeners };
}

test("JP1 RED two people walk an invitation, a reply and a welcome, and the one who joins reads the pet name they chose — CONTROL: that name crosses to nobody", async () => {
  const kept = new Map<string, string>(), inviter = page({ face: "g-gecko" }), joiner = page({ kept });
  await Promise.all([inviter.seat.standing, joiner.seat.standing]);
  expect(joiner.html()).toContain("Take this invitation");
  expect([...joiner.listeners.keys()], "one message").toEqual(["tm-lares-join"]);

  await inviter.seat.press("invite");
  const invitation = String(inviter.at("invitation")!["text"]);
  expect(inviter.reads()).toContain(invitation);
  joiner.type("offer", invitation); joiner.type("name", " kiwi ");
  await joiner.seat.press("offer");
  const reply = String(joiner.at("request")!["text"]);
  expect(joiner.reads()).toContain(reply);
  expect(joiner.at("state")).toMatchObject({ step: "answer" });
  inviter.type("their-reply", reply);
  await inviter.seat.press("reply");
  const welcome = String(inviter.at("welcome")!["text"]);
  joiner.type("answer", welcome);
  await joiner.seat.press("answer");
  expect(joiner.crossed).toEqual([`offer ${invitation} as kiwi`, `answer ${welcome}`]);
  expect([invitation, reply, welcome].filter((text) => text.includes("kiwi")), "CONTROL: no text that crosses carries the pet name").toEqual([]);

  const again = page({ face: "g-gecko", kept, names: { "g-gecko": "kiwi" } });
  await again.seat.standing;
  expect(again.reads()).toContain("You are in, as kiwi@daemon");
  expect(again.reads()).toContain("arrives later");
  expect(again.$tw.wiki.filterTiddlers("[tag[$:/tags/Alert]]")).toEqual(["$:/temp/lares/alert/joined"]);
  const later = page({ face: "g-gecko", kept, names: { "g-gecko": "kiwi" } });
  await later.seat.standing;
  expect(later.at("state"), "one load says it").toMatchObject({ step: "start" });
});

test("JP2 RED a press that cannot land says why and sends nothing — CONTROL: the same press lands once the pane holds what it needs", async () => {
  const p = page();
  await p.seat.press("offer"); expect(p.at("said")).toMatchObject({ outcome: "refused", text: expect.stringMatching(/pet name/) });
  p.type("name", "kiwi");
  await p.seat.press("offer"); expect(p.at("said")).toMatchObject({ outcome: "refused", text: expect.stringMatching(/invitation/) });
  await p.seat.press("invite"); expect(p.at("said")).toMatchObject({ outcome: "refused", text: expect.stringMatching(/wears no face/) });
  await p.seat.press("no-such-press");
  expect(p.crossed).toEqual([]);
  p.type("offer", "an invitation"); await p.seat.press("offer");
  expect(p.crossed, "CONTROL").toEqual(["offer an invitation as kiwi"]);

  const shut = page({ refuses: "join-absent: no fleet join waits here" });
  shut.type("answer", JSON.stringify({ personaGroup: "g-gecko" }));
  await shut.seat.press("answer");
  expect(shut.reads()).toContain("join-absent: no fleet join waits here");
  expect([...shut.kept], "a refused welcome names no joined face for the next load").toEqual([]);
});

test("JP3 RED a join that waits stands named after a load, and one press finishes or leaves it", async () => {
  const waits = page({ joins: [{ face: "g-moth", waitsOn: "answer" }] });
  await waits.seat.standing;
  expect(waits.reads()).toContain("A join waits here for their welcome");
  expect(waits.html()).not.toContain("Finish joining");
  await waits.seat.press("leave");
  expect(waits.crossed).toEqual(["abandon g-moth"]);
  expect(waits.at("state")).toMatchObject({ step: "start" });

  const landed = page({ joins: [{ face: "g-moth", waitsOn: "boot" }] });
  await landed.seat.standing;
  expect(landed.html()).toContain("Finish joining");
  await landed.seat.press("finish");
  expect(landed.worn).toEqual(["g-moth"]);
});

test("JP4 RED a guest hands in a house's card and its key, and the page loads again once both rest here — CONTROL: a card alone, a torn card and a stray line load nothing", async () => {
  const place = foundPlace(1), card = floorCardCarriageText(hearthFloorCardText({ claim: await claimAt(place, floorPinFor("a-friends-nexus", "/flow", 5)), kel: place.chain }));
  const HOUSE = "https://hearth.example", kept = new Map<string, string>(), guest = page({ kept });
  await guest.seat.standing;
  expect(guest.html()).toContain("Keep these");
  const hands = async (text: string): Promise<Record<string, unknown> | undefined> => { guest.type("house", text); await guest.seat.press("house"); return guest.at("said"); };

  expect(await hands(`${card}\nhello`)).toMatchObject({ outcome: "refused", text: expect.stringContaining("neither") });
  expect(await hands(floorCardCarriageText(hearthFloorCardText({ claim: await claimAt(place, floorPinFor("a-friends-nexus", "/flow", 5)), kel: place.chain }).slice(0, 40)))).toMatchObject({ outcome: "refused", text: expect.stringContaining("torn") });
  expect(kept.size, "a refused paste keeps nothing, its good line included").toBe(0);

  expect(await hands(`[lararium]   ${card}`)).toMatchObject({ outcome: "done", text: expect.stringContaining("by another road") });
  expect(keptFloorCarriage(() => ({ getItem: (k) => kept.get(k) ?? null, setItem: () => {} }), HOUSE).anchor, "the card brings no key of its own").toBeNull();
  expect(guest.worn, "nothing loads on a card alone").toEqual([]);

  expect(await hands(`[lararium] floor anchor: ${place.aid} (carry it apart from the card)`)).toMatchObject({ outcome: "done", text: expect.stringContaining("loads again") });
  expect(guest.worn).toEqual(["again"]);
  expect(keptFloorCarriage(() => ({ getItem: (k) => kept.get(k) ?? null, setItem: () => {} }), HOUSE)).toMatchObject({ anchor: { aid: place.aid, via: "transfer" } });
  expect(guest.crossed, "nothing went to the house").toEqual([]);
});

test("JP5 RED one press saves a face's backup under its pet name and says who comes back — CONTROL: a declined passphrase and a tab with no face save nothing", async () => {
  const names = { "g-gecko": "kiwi" }, keeps = page({ face: "g-gecko", names, people: 2 });
  await keeps.seat.standing;
  expect(keeps.html()).toContain("Save a backup");
  await keeps.seat.press("backup");
  expect(keeps.saved).toEqual(["kiwi.bundle: sealed g-gecko"]);
  expect(keeps.reads()).toContain("It brings back 2 people");

  const early = page({ face: "g-gecko", names, people: null });
  await early.seat.press("backup");
  expect(early.reads(), "a book still on its way gets said, never counted as nobody").toContain("has not reached this browser");

  const declined = page({ face: "g-gecko", names, refuses: "ward-needs-fresh-unlock: an empty route" }), bare = page();
  await declined.seat.press("backup"); await bare.seat.press("backup");
  expect([...declined.saved, ...bare.saved], "CONTROL").toEqual([]);
  expect(declined.at("said")).toMatchObject({ outcome: "refused" });
  expect(bare.at("said")).toMatchObject({ outcome: "refused", text: expect.stringMatching(/wears no face/) });
});

test("JP6 RED one press brings a face back from its file, and the page says who came once it loads again — CONTROL: no file, a refused file and a bad name send or note nothing", async () => {
  const kept = new Map<string, string>(), back = page({ kept, file: "sealed kiwi" });
  await back.seat.standing;
  expect(back.html()).toContain("Bring it back");
  await back.seat.press("return");
  expect(back.crossed).toEqual(["return sealed kiwi as its own name"]);
  const loaded = page({ kept, face: "g-gecko", names: { "g-gecko": "kiwi" } });
  await loaded.seat.standing;
  expect(loaded.at("state")).toMatchObject({ step: "in" });
  expect(loaded.reads()).toContain("kiwi");
  expect(loaded.reads()).toContain("came back with the file");
  expect(loaded.reads(), "no lost device gets promised to send words later").not.toContain("arrives later");

  const turned = page({ file: null }), refused = page({ file: "sealed kiwi", refuses: "card-declined" });
  await turned.seat.press("return"); await refused.seat.press("return");
  expect(turned.at("said")).toMatchObject({ outcome: "refused", text: expect.stringMatching(/chose no file/) });
  expect(refused.at("said")).toMatchObject({ outcome: "refused", text: "card-declined" });
  expect([...turned.crossed, ...turned.kept.keys(), ...refused.kept.keys()], "CONTROL").toEqual([]);
});
