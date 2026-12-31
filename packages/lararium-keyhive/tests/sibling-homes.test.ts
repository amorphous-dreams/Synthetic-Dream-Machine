/** Two faces lit on one vessel hold one shared document: each home keeps every word, whichever face wrote it. */
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { afterEach, expect, test } from "vitest";
import { automergeSave } from "@lararium/mesh/automerge";
import { addressOfDocument, openRepo, parseAutomergeUrl } from "@lararium/mesh/automerge-repo";
import { layerDocUrl, privateDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import type { PieceLink } from "@lararium/mesh/piece-trade";
import { readAtRest } from "@lararium/mesh/rest-read";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { onlyWaits } from "@lararium/mesh/document-backend";
import { endHold, holdHive, holdingRests } from "../src/hive-waits.js";
import { homesBackend } from "../src/homes-backend.js";
import { faceBindings, type BindingContext, type FaceBindingPorts } from "../src/face-bindings.js";
import type { HiveDoor } from "../src/hive-port.js";
import { standVesselHives, type HiveRests, type HomeLit, type LitHome, type VesselHives } from "../src/vessel-hives.js";

type Note = Record<string, string>;
const vessels: VesselHives[] = [], faults: unknown[] = [];
afterEach(async () => { for (const vessel of vessels.splice(0)) await vessel.close(); expect(faults.splice(0)).toEqual([]); });

/** One home's rest, which outlives each opening of it. */
function resting(seed: number) {
  let archive: Uint8Array | null = null;
  const disk = { full: false }, pieces = new Map<string, Map<string, Uint8Array>>(), locks: [string, string][] = [], at = (s: string) => pieces.get(s) ?? pieces.set(s, new Map()).get(s)!;
  const rests = (): HiveRests => ({
    archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
    pieces: { names: async (s) => [...at(s).keys()], read: async (s, n) => at(s).get(n) ?? null, write: async (s, n, p) => { if (disk.full) throw new Error("ENOSPC: no space left on device"); at(s).set(n, Uint8Array.from(p)); }, drop: async (s) => { pieces.delete(s); } },
    folds: { read: async () => [], write: async () => {}, drop: async () => {} }, locks: { all: async () => [...locks], add: async (s, l) => { locks.push([s, l]); } }, close: () => {},
  });
  return { disk, rests, lit: (circle?: string): HomeLit => ({ seed: async () => new Uint8Array(32).fill(seed), rests: rests(), ...(circle === undefined ? {} : { circle }) }) };
}
const stand = async (place: HomeLit): Promise<VesselHives> => { const vessel = await standVesselHives(place, (_where, error) => { faults.push(error); }); vessels.push(vessel); return vessel; };
const rest = async (vessel: VesselHives): Promise<void> => { vessels.splice(vessels.indexOf(vessel), 1); await vessel.close(); };

test("RED: a word one lit face writes into a shared document reads back at the other, live and after the vessel stands again", async () => {
  const place = resting(0x61), steward = resting(0x62), engineer = resting(0x63), url = privateDocUrl("a shared layer"), docId = parseAutomergeUrl(url).documentId;
  const first = await stand(place.lit()), own = await first.light("steward", steward.lit()), guest = await first.light("engineer", engineer.lit());
  await first.begins(docId, "steward");
  const repo = openRepo({ backend: first.backend }); await repo.import<Note>(automergeSave(pinnedDoc<Note>({ bread: "the steward's" })), { docId });
  await repo.flush();
  const address = await own.backend.locks(addressOfDocument(docId));
  expect(address).toHaveLength(1);
  await own.hive.meet(await guest.hive.card()); await guest.hive.meet(await own.hive.card());
  await own.hive.seat(address[0]!, guest.hive.id, "edit"); await own.backend.news();
  await repo.shutdown();
  // The guest's own catalog names the lock the share handed over, so its home trusts the owner's words there.
  const at = addressOfDocument(docId), handed = (home: LitHome): Promise<void> => home.backend.handed(at, address);
  await handed(guest);
  await expect.poll(() => guest.backend.holds(at)).toBe(true);

  // The guest's own home answers, as it does where the guest's wear names the layer.
  await first.begins(docId, "engineer");
  const worn = openRepo({ backend: homesBackend(() => [guest.backend]) }), theirs = await worn.find<Note>(url);
  expect(theirs.doc()?.["bread"], "the guest reads what the owner wrote").toBe("the steward's");
  await theirs.change((d) => { d["salt"] = "the engineer's"; });
  await worn.flush(); await worn.shutdown();
  const both = { bread: "the steward's", salt: "the engineer's" };
  await expect.poll(async () => ({ ...await readAtRest(own.backend, at) })).toMatchObject(both);
  await rest(first);

  for (const face of [["steward", steward], ["engineer", engineer]] as const) {
    const again = await stand(place.lit()); await handed(await again.light(face[0], face[1].lit()));
    expect(await again.read(docId), `${face[0]} stands alone and reads both words`).toMatchObject(both);
    await rest(again);
  }
});

test("RED: a layer its own face shared outward answers for that face first on a second device where the guest sits and its owner stands lit beside it", async () => {
  // The owner's other device wrote the layer and seated the guest on its lock.
  const secret = new Uint8Array(32).fill(0x7a), url = layerDocUrl(wikiAddressKey(secret, DAEMON_WIKI_SLUG), "working"), docId = parseAutomergeUrl(url as never).documentId, at = addressOfDocument(docId);
  const desk = await stand(resting(0x71).lit()), there = await desk.light("steward", resting(0x72).lit());
  await desk.begins(docId, "steward");
  const wrote = openRepo({ backend: desk.backend }); await wrote.import<Note>(automergeSave(pinnedDoc<Note>({ bread: "the steward's" })), { docId }); await wrote.flush();
  const laptop = await stand(resting(0x73).lit()), guest = await laptop.light("engineer", resting(0x74).lit()), own = await laptop.light("steward", resting(0x75).lit()), [lock] = await there.backend.locks(at);
  for (const home of [guest, own]) {
    await there.hive.meet(await home.hive.card()); await home.hive.meet(await there.hive.card());
    await there.hive.seat(lock!, home.hive.id, "edit");
    const over = (to: LitHome, back: () => PieceLink): PieceLink => ({ peer: to.hive.id, send: (message) => { void to.backend.trade.hear(back(), message.slice()); } });
    const out: PieceLink = over(home, () => back), back: PieceLink = over(there, () => out);
    await Promise.all([there.backend.link(out), home.backend.link(back)]);
  }
  await own.backend.handed(at, [lock!]);   // the owner's home vouches for its own lock; the guest took no share under that name
  await expect.poll(async () => [await guest.backend.holds(at), await own.backend.holds(at)]).toEqual([true, true]);

  const repo = openRepo({ backend: laptop.backend });
  const bindings = faceBindings({
    auth: { atom: { key: "engineer" }, faceAddressSecret: "11".repeat(32) }, siblings: () => new Map(), onStop: () => {}, owns: () => {},
    hiveDoor: async (key: string) => ({ holds: (id: string) => laptop.face(key)!.backend.holds(addressOfDocument(id)), begins: (id: string) => laptop.begins(id, key) }) as unknown as HiveDoor,
  } as unknown as FaceBindingPorts);
  const layer = await bindings.layerOfFace({ repo } as unknown as BindingContext, { key: "steward", secret: "7a".repeat(32), catalogUrl: null })(DAEMON_WIKI_SLUG);
  expect(layer).toMatchObject({ url, owner: null });
  await expect.poll(async () => (await repo.find<Note>(url as never).catch(() => null))?.doc()?.["bread"] ?? null).toBe("the steward's");
  await repo.shutdown(); await wrote.shutdown();
});

test("RED: a document two lit faces hold stays open when the face it read through goes dark: a word written after reads back at the other's home", async () => {
  const url = privateDocUrl("a realm's register"), docId = parseAutomergeUrl(url).documentId, at = addressOfDocument(docId);
  const vessel = await stand(resting(0x81).lit()), own = await vessel.light("steward", resting(0x82).lit()), guest = await vessel.light("engineer", resting(0x83).lit());
  await vessel.begins(docId, "steward");
  const repo = openRepo({ backend: vessel.backend }), register = await repo.import<Note>(automergeSave(pinnedDoc<Note>({ bread: "the steward's" })), { docId });
  await repo.flush();
  const address = await own.backend.locks(at);
  await own.hive.meet(await guest.hive.card()); await guest.hive.meet(await own.hive.card());
  await own.hive.seat(address[0]!, guest.hive.id, "edit"); await own.backend.news();
  await guest.backend.handed(at, address);
  await expect.poll(async () => ({ ...await readAtRest(guest.backend, at) })).toMatchObject({ bread: "the steward's" });

  await vessel.darken("steward");
  await register.change((d) => { d["salt"] = "written with the steward dark"; });
  await repo.flush();
  expect(await readAtRest(guest.backend, at)).toMatchObject({ bread: "the steward's", salt: "written with the steward dark" });
  await repo.shutdown();
});

test("RED: a document one face alone holds waits while that face sleeps: the same handle writes again once the face lights, and a word refused meanwhile rests then", async () => {
  const url = privateDocUrl("a register one face holds"), docId = parseAutomergeUrl(url).documentId, at = addressOfDocument(docId), steward = resting(0x92);
  const vessel = await stand(resting(0x91).lit());
  await vessel.light("steward", steward.lit());
  await vessel.begins(docId, "steward");
  const repo = openRepo({ backend: vessel.backend }), register = await repo.import<Note>(automergeSave(pinnedDoc<Note>({ bread: "the steward's" })), { docId });
  await repo.flush();

  await vessel.darken("steward");
  await expect((async () => { await register.change((d) => { d["oil"] = "written in the dark"; }); })()).rejects.toThrow();
  const again = await vessel.light("steward", steward.lit());
  await vessel.begins(docId, "steward");
  await register.change((d) => { d["salt"] = "written after the face lit again"; });
  await repo.flush();
  expect(await readAtRest(again.backend, at)).toMatchObject({ bread: "the steward's", oil: "written in the dark", salt: "written after the face lit again" });
  await repo.shutdown();
});

test("RED: a document whose founding a full disk refused founds at the face's next home", async () => {
  const url = privateDocUrl("a wiki the disk refused"), docId = parseAutomergeUrl(url).documentId, steward = resting(0xa2), vessel = await stand(resting(0xa1).lit());
  await vessel.light("steward", steward.lit());
  await vessel.begins(docId, "steward");
  const repo = openRepo({ backend: vessel.backend }), found = async () => { const wiki = await repo.import<Note>(automergeSave(pinnedDoc<Note>({ bread: "the first page" })), { docId }); await repo.flush([docId]); return wiki; };
  steward.disk.full = true;
  await expect(found()).rejects.toThrow();
  steward.disk.full = false;

  await vessel.darken("steward");
  const again = await vessel.light("steward", steward.lit());
  await vessel.begins(docId, "steward");
  await found();
  expect(await readAtRest(again.backend, addressOfDocument(docId))).toMatchObject({ bread: "the first page" });
  await repo.shutdown();
});

test("RED: a word that waits sealed for a face that locked reads as waiting at every later asking, and as rested once the store took it", async () => {
  const url = privateDocUrl("a wiki whose face locks on a full disk"), docId = parseAutomergeUrl(url).documentId, steward = resting(0xb2), vessel = await stand(resting(0xb1).lit());
  const lit = steward.lit();
  await vessel.light("steward", { ...lit, rests: await holdingRests("steward's hive", async () => lit.rests) });
  await vessel.begins(docId, "steward");
  const repo = openRepo({ backend: vessel.backend }), wiki = await repo.import<Note>(automergeSave(pinnedDoc<Note>({ bread: "the first page" })), { docId });
  await repo.flush([docId]);
  holdHive("steward's hive", "the steward");
  steward.disk.full = true;
  await wiki.change((d) => { d["salt"] = "sealed ahead of the lock"; });
  const asked = (ids?: (typeof docId)[]): Promise<string> => repo.flush(ids).then(() => "rested", (error: unknown) => onlyWaits(error) ? "waits" : String(error));
  expect(await asked([docId]), "CONTROL: while the face stands lit").toBe("waits");
  await vessel.darken("steward");
  expect([await asked([docId]), await asked()], "the lock moved no word onto the disk").toEqual(["waits", "waits"]);
  steward.disk.full = false;
  expect(await asked([docId])).toBe("rested");
  endHold("steward's hive");
  await repo.shutdown();
});
