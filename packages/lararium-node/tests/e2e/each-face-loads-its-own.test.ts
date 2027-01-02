/** Each carrier load belongs to the face that asked, independently of the worn face. */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => {
  two = await standTwoFaces();
  await vi.waitFor(() => expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]), { timeout: 60_000 });
});
afterAll(async () => { await two?.close(); });

test.each([0, 1])("LOAD from h%i writes only that face's working layer", async (face) => {
  const other = 1 - face;
  await two.wear(other);
  const title = `lar:///ha.ka.ba/memory/load-for-face-${face}`;
  const body = `carrier for h${face}`;
  const answer = await two.place("LOAD", {
    face, "source-uri": `face-${face}.txt`, "to-bag": wikiSlotUri("daemon", "working"), "change-id": `load-h${face}`,
    carriers: [{ title, text: body }],
  });
  expect(answer, `LOAD h${face}: ${answer.slice(0, 900)}`).toContain('"status":"done"');
  expect(await two.call({ title }, "get", face)).toContain(body);
  expect(await two.call({ title }, "get", other)).not.toContain(body);
});

test.each([0, 1])("h%i finds and drafts its own page, and the other face finds none", async (face) => {
  const other = 1 - face, title = `lar:///ha.ka.ba/memory/load-for-face-${face}`;
  const bag = wikiSlotUri("daemon", "working");
  expect(await two.place("where", { face, tiddler: title }), `where h${face}`).toContain(bag);
  expect(await two.place("where", { face: other, tiddler: title }), `where h${other}`).not.toContain(bag);
// A page lifts out of the personal layer into the working one, where edits show.
  const resting = `lar:///ha.ka.ba/memory/rests-for-face-${face}`;
  expect(await two.place("LOAD", { face, "source-uri": "rests.txt", "to-bag": wikiSlotUri("daemon", "personal"), "change-id": `rests-h${face}`, carriers: [{ title: resting, text: "lifted" }] }), `LOAD personal h${face}`).toContain('"status":"done"');
  expect(await two.place("draft", { face, tiddler: resting }), `draft h${face}`).toContain('"status":"drafted"');
  // The wiki writes in an island of its own, so the house reads the lifted page as it arrives.
  await vi.waitFor(async () => expect(await two.place("where", { face, tiddler: resting }), `where after h${face}`).toContain(bag), { timeout: 60_000 });
  expect(await two.place("where", { face: other, tiddler: resting }), `where after h${other}`).not.toContain(bag);
});

test.each([0, 1])("h%i loads, copies and moves inside a wiki of its own, whoever stands worn", async (face) => {
  const other = 1 - face;
  await two.wear(other);
  const made = await two.place("init-wiki", { face, slug: `kitchen-${face}` });
  expect(made).toContain('"status":"minted"');
  const id = /id-[a-z0-9]{20,}/.exec(made)![0], title = `lar:///ha.ka.ba/recipe/soup-${face}`, working = wikiSlotUri(id, "working");
  const act = (verb: string, args: Record<string, unknown>) => two.place("wiki-act", { face, wiki: id, verb, args: { "change-id": `${verb}-${face}`, ...args } });
  expect(await act("LOAD", { "source-uri": "soup.txt", "to-bag": working, carriers: [{ title, text: "leek" }] }), "LOAD").toContain('"status":"done"');
  expect(await two.call({ title: title.replace("lar:///", `lar://kitchen-${face}/`) }, "get", face), "its own face reads it").toContain("leek");
  // The wiki knows its own stack: a layer it never took refuses, read and write alike, whoever owns it.
  for (const bag of [wikiSlotUri("daemon", "personal"), wikiSlotUri("library", "working"), "lar:///ha.ka.ba/bags/a-strangers"]) for (const verb of ["get", "put"]) {
    expect(await two.call({ title: title.replace("lar:///", `lar://kitchen-${face}/`), bag, ...(verb === "put" ? { text: "x" } : {}) }, verb, face), `${verb} through ${bag}`).toMatch(/wiki-layer-unstacked|face-lane-holds-its-own/);
  }
  expect(await act("MOVE", { title, "from-bag": working, "to-bag": wikiBagUri(id) }), "MOVE").toContain('"status":"done"');
  await vi.waitFor(async () => expect(await two.place("where", { face, tiddler: title })).toContain(wikiBagUri(id)), { timeout: 60_000 });
  const daemonPage = `lar:///ha.ka.ba/memory/load-for-face-${face}`;
  const stack = await two.place("wiki-status", { face, recipe: "default" }), canon = /lar:\/\/\/ha\.ka\.ba\/bags\/daemon-[a-z0-9-]+/.exec(stack)?.[0];
  expect(canon, `the canon its daemon wiki stacks, in ${stack.slice(0, 600)}`).toBeDefined();
  expect(await two.place("MOVE", { face, title: daemonPage, "from-bag": wikiSlotUri("daemon", "working"), "to-bag": canon, "change-id": `down-${face}` }), "MOVE to daemon canon").toContain('"status":"done"');
  expect(await two.call({ title: daemonPage }, "get", face)).toContain(`carrier for h${face}`);
  // Up again, out of each bag: her daemon wiki's canon and her kitchen's.
  expect(await two.place("where", { face, tiddler: daemonPage }), "where, in her own canon").toContain(canon);
  expect(await two.place("draft", { face, tiddler: daemonPage }), "draft out of her own canon").toContain('"status":"drafted"');
  expect(await two.place("draft", { face, tiddler: title.replace("lar:///", `lar://kitchen-${face}/`) }), "draft inside her kitchen").toContain('"status":"drafted"');
  await vi.waitFor(async () => expect(await two.place("where", { face, tiddler: title })).toContain(working), { timeout: 60_000 });
});
