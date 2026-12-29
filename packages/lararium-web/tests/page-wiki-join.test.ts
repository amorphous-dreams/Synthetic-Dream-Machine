/**
 * page-wiki-join — the join pane (`page-join.mem`, `join-panel.ts`) in a real TiddlyWiki, over a stand-in for the vessel's port.
 *
 *   JP1 RED two people walk the pane: an invitation, a reply, a welcome; each text the pane shows matches the one the port gave, and the
 *       page that loads again says "You are in, as <pet name>". CONTROL: the pet name rides no text that crosses.
 *   JP2 RED a refusal says why, and nothing crosses: a blank name, an empty paste, a port that refuses. A refused welcome leaves no word of
 *       a joined face for the next load.
 *   JP3 RED a join that waits stands named after a load, finishes by one press where the welcome already landed, and leaves by another.
 */
import { createRequire } from "node:module";
import { expect, test } from "vitest";
import { packPageWiki } from "../scripts/pack-page-wiki.mjs";
import { JOIN_PREFIX, joinRoad, seatJoin, type JoinEngine } from "../src/page/join-panel.js";

const PANE = "lar:///ha.ka.ba/lararium/tw5/ui/page-join";
const packed = JSON.parse(packPageWiki().plugin.text) as { tiddlers: Record<string, { title?: string; text: string }> };

function page(o: { face?: string; joins?: Array<{ face: string; waitsOn: "answer" | "boot" }>; kept?: Map<string, string>; names?: Record<string, string>; refuses?: string } = {}) {
  const $tw = createRequire(import.meta.url)("tiddlywiki").TiddlyWiki();
  $tw.boot.argv = ["--version"]; $tw.boot.boot();
  const body = packed.tiddlers[PANE]!.text;
  $tw.wiki.addTiddler(new $tw.Tiddler({ title: PANE, type: "text/vnd.tiddlywiki", text: body.slice(body.indexOf("\\procedure"), body.lastIndexOf("<<^ code=`&#x0003;")) }));
  const listeners = new Map<string, (event: { param?: string }) => boolean>(), crossed: string[] = [], worn: string[] = [], kept = o.kept ?? new Map<string, string>();
  const refuse = (): void => { if (o.refuses) throw new Error(o.refuses); };
  const send = joinRoad(() => ({
      joinOffer: async (text, name) => { refuse(); crossed.push(`offer ${text} as ${name}`); return { text: `reply to ${text}` }; },
      joinAnswer: async (text) => { refuse(); crossed.push(`answer ${text}`); },
      joinAbandon: async (face) => { crossed.push(`abandon ${face}`); },
      fleetRoot: { offer: async (group) => `invitation of ${group}`, answer: async (group, text) => JSON.stringify({ personaGroup: group, to: text }) },
      verb: async () => ({ faces: [{ mine: false, name: "newt" }, { mine: true, name: o.names?.[o.face ?? ""] }] }),
      session: () => ({ face: o.face ?? null, joins: o.joins ?? [] }),
    }), {
    wear: (face) => { worn.push(face); }, readFace: () => "",
    storage: () => ({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, v); }, removeItem: (k) => { kept.delete(k); } }),
  });
  const seat = seatJoin({ wiki: $tw.wiki, Tiddler: $tw.Tiddler, rootWidget: { addEventListener: (type, hear) => { listeners.set(type, hear); } } } as JoinEngine, send);
  const type = (name: string, text: string): void => $tw.wiki.addTiddler(new $tw.Tiddler({ title: `${JOIN_PREFIX}${name}`, text }));
  const at = (name: string): Record<string, unknown> | undefined => $tw.wiki.getTiddler(`${JOIN_PREFIX}${name}`)?.fields;
  const reads = (): string => $tw.wiki.renderTiddler("text/plain", PANE).replace(/\s+/g, " ");
  const html = (): string => $tw.wiki.renderTiddler("text/html", PANE);
  return { $tw, seat, type, at, reads, html, crossed, worn, kept, listeners };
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
