/** Two faces lit on one vessel hold one shared document: each home keeps every word, whichever face wrote it. */
import { afterEach, expect, test } from "vitest";
import { automergeSave } from "@lararium/mesh/automerge";
import { addressOfDocument, openRepo, parseAutomergeUrl } from "@lararium/mesh/automerge-repo";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { readAtRest } from "@lararium/mesh/rest-read";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { homesBackend } from "../src/homes-backend.js";
import { standVesselHives, type HiveRests, type HomeLit, type LitHome, type VesselHives } from "../src/vessel-hives.js";

type Note = Record<string, string>;
const vessels: VesselHives[] = [], faults: unknown[] = [];
afterEach(async () => { for (const vessel of vessels.splice(0)) await vessel.close(); expect(faults.splice(0)).toEqual([]); });

/** One home's rest, which outlives each opening of it. */
function resting(seed: number) {
  let archive: Uint8Array | null = null;
  const pieces = new Map<string, Map<string, Uint8Array>>(), locks: [string, string][] = [], at = (s: string) => pieces.get(s) ?? pieces.set(s, new Map()).get(s)!;
  const rests = (): HiveRests => ({
    archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
    pieces: { names: async (s) => [...at(s).keys()], read: async (s, n) => at(s).get(n) ?? null, write: async (s, n, p) => { at(s).set(n, Uint8Array.from(p)); }, drop: async (s) => { pieces.delete(s); } },
    folds: { read: async () => [], write: async () => {}, drop: async () => {} }, locks: { all: async () => [...locks], add: async (s, l) => { locks.push([s, l]); } }, close: () => {},
  });
  return { rests, lit: (circle?: string): HomeLit => ({ seed: async () => new Uint8Array(32).fill(seed), rests: rests(), ...(circle === undefined ? {} : { circle }) }) };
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
  await expect.poll(async () => ({ ...await readAtRest(own.backend, at) }), "the owner's home holds both").toMatchObject(both);
  await rest(first);

  for (const face of [["steward", steward], ["engineer", engineer]] as const) {
    const again = await stand(place.lit()); await handed(await again.light(face[0], face[1].lit()));
    expect(await again.read(docId), `${face[0]} stands alone and reads both words`).toMatchObject(both);
    await rest(again);
  }
});
