/**
 * A page's port on the daemon's own wiki: the shown bags alone, by every road, whatever a verifier answers, and only while the reach
 * they were read under stands.
 */
import { describe, expect, test } from "vitest";
import { SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { repoReach, seatRepoReach, turnRepoReach } from "@lararium/mesh/repo-wear";
import { FLOOR_BAG, wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { hasFencedPort, pageBagsOf, pageWritesOf } from "../src/fenced-port.js";
import { groundOfRecipe, wikiGrantOf } from "../src/wiki-grant.js";
import { AtomicMemoryStore } from "./atomic-memory-store.js";
import { askMsg, ioSettle, ofType, openMsg, rig } from "./record-port-real-rig.js";

const PERSONAL = wikiSlotUri("daemon", "personal"), WORKING = wikiSlotUri("daemon", "working"), DRAFT = wikiSlotUri("daemon", "draft"), DAEMON = wikiBagUri("daemon"), FACE = "face-atom";
const origin = { kind: "canon-hydrate", receipt: "test" } as const;
const rec = (title: string) => ({ tiddler: { title, text: title } }) as never;
const yes = async () => ({ ok: true }) as const;

/** The daemon island's own mix, every store holding one page, under a verifier that says yes to all unless a test says otherwise. */
async function stand(o: { faced?: boolean; faceReads?: (bag: string, access: string) => boolean; placeReads?: () => Promise<{ ok: boolean; reason?: string }>; layers?: string[]; saveBagOf?: (title: string) => string } = {}) {
  const repo = {}, stores = Object.fromEntries([FLOOR_BAG, DAEMON, SECRET_HOME_ID, "lar:///ha.ka.ba/bags/catalog", PERSONAL, ...(o.layers ?? [])].map((bag) => [bag, new AtomicMemoryStore(bag)]));
  for (const [bag, store] of Object.entries(stores)) await store.put(rec(`In ${bag}`), origin);
  seatRepoReach(repo, "life-1");
  let reads = 0;
  const cap = hasFencedPort(async () => {
    reads++;
    const under = repoReach(repo, FACE)!;
    const grant = await wikiGrantOf({ ground: groundOfRecipe({ wikiSlug: "daemon" }), place: { key: "place", cap: o.placeReads ?? yes }, ...(o.faced === false ? {} : {
      face: { group: "g", under, locked: false, presenter: FACE, cap: async (access: string, bag: string) => ({ ok: o.faceReads?.(bag, access) ?? true, reason: "no" }) } }) } as never);
    return { bags: pageBagsOf(grant), writes: pageWritesOf(grant), face: grant.face?.group ?? null, stands: () => repoReach(repo, FACE) === under };
  });
  const r = await rig({}, cap, (composite) => { for (const [bagId, store] of Object.entries(stores)) void composite.addLayer({ bagId, store, writable: true, defaultWritable: bagId === WORKING }); }, { repo, ...(o.saveBagOf ? { saveBagOf: o.saveBagOf } : {}) } as never);
  const lease = { type: "port:lease", portId: "p", grant: { faceId: "g", actor: "p", edits: true, bags: Object.keys(stores), admin: true } } as const;
  const send = async (msg: { type: string }) => { await r.send(msg); await ioSettle(); };
  await send(lease); await send(openMsg());
  const seen = () => ofType(r.messages, "port:snapshot").flatMap((part) => part.records.map((record) => record.title)).sort();
  return { r, repo, stores, send, seen, reads: () => reads };
}

describe("a page's port on an island that holds more than the page may read", () => {
  test("the secret home stands past every road a page has, under a verifier that says yes to all", async () => {
    const { r, stores, send, seen } = await stand();
    const secret = `In ${SECRET_HOME_ID}`;
    expect(await r.composite.get(secret), "the island itself holds it").not.toBeNull();
    expect(seen(), "nor the daemon document, the vessel's own state").toEqual([`In ${FLOOR_BAG}`, `In ${PERSONAL}`].sort());
    await send(askMsg("load", { titles: [secret, `In ${DAEMON}`, `In ${PERSONAL}`] }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "answered", result: [{ title: `In ${PERSONAL}` }] });
    for (const kind of ["filter", "render", "invoke", "verb", "call"] as const) {
      await send(askMsg(kind, kind === "invoke" ? { renderCursor: "c", affordanceId: "a" } : { subject: secret }));
      expect(ofType(r.messages, "port:answer").at(-1), kind).toMatchObject({ askId: kind, status: "refused", reason: "ask-runs-past-the-fence" });
    }
    await stores[SECRET_HOME_ID]!.put(rec("Moved in secret"), origin); await stores[PERSONAL]!.put(rec("Moved in sight"), origin); await ioSettle();
    expect(ofType(r.messages, "port:changes").flatMap((batch) => batch.entries.map((entry) => entry.title))).toEqual(["Moved in sight"]);
    await send({ type: "port:write", portId: "p", txId: "t", records: [{ title: "Planted", fields: { text: "x" }, bag: SECRET_HOME_ID }] } as never);
    expect(ofType(r.messages, "port:written").at(-1)?.status).toBe("refused");
    expect(await stores[SECRET_HOME_ID]!.get("Planted")).toBeNull();
    await r.close();
  });

  test("a page reads as its face, never as the place: the place's yes shows public canon alone", async () => {
    const own = await stand({ faceReads: (bag) => bag === PERSONAL });
    expect(own.seen()).toEqual([`In ${FLOOR_BAG}`, `In ${PERSONAL}`].sort());
    await own.r.close();
    // Public canon needs nobody's yes: a floor with no verifier standing still shows it.
    const faceless = await stand({ faced: false, placeReads: async () => ({ ok: true, reason: "no-verifier" }) });
    expect(faceless.seen()).toEqual([`In ${FLOOR_BAG}`]);
    await faceless.r.close();
  });

  test("a face that turns ends the view at once; the page's next open reads its bags anew under the lease it already held", async () => {
    let mayRead = true;
    const { r, repo, stores, send, seen, reads } = await stand({ faceReads: (bag) => bag === PERSONAL && mayRead });
    mayRead = false;
    turnRepoReach(repo, FACE);
    expect(ofType(r.messages, "port:reset").at(-1)).toMatchObject({ portId: "p", reason: "island-restarted" });
    await stores[PERSONAL]!.put(rec("After the turn"), origin); await ioSettle();
    expect(ofType(r.messages, "port:changes")).toEqual([]);
    r.messages.length = 0;
    await send(openMsg());
    expect([seen(), reads()]).toEqual([[`In ${FLOOR_BAG}`], 2]);
    await r.close();
  });

  test("a page saves as its face into the layer the cascade names, never past the face's own layers, and a turn stops the save as it enters", async () => {
    const { r, repo, stores, send } = await stand({ layers: [WORKING, DRAFT], saveBagOf: (title) => (title.startsWith("Draft of") ? DRAFT : title === "$:/palette" ? PERSONAL : title === "Ledger" ? DAEMON : WORKING) });
    let tx = 0;
    const save = async (title: string) => { await send({ type: "port:write", portId: "p", txId: `t${++tx}`, records: [{ title, fields: { text: "x" } }] } as never); return ofType(r.messages, "port:written").at(-1)!; };
    const as: unknown[] = [];
    r.composite.subscribe((change) => { as.push([change.title, change.bag, change.origin.face]); });
    expect([(await save("Page")).status, (await save("Draft of 'Page'")).status, (await save("$:/palette")).status]).toEqual(["applied", "applied", "applied"]);
    expect(as).toEqual([["Page", WORKING, "g"], ["Draft of 'Page'", DRAFT, "g"], ["$:/palette", PERSONAL, "g"]]);
    expect(await save("Ledger")).toMatchObject({ status: "refused", reason: "bag-not-granted" });
    // The face turns between the port's own checks and the layer's change.
    const store = stores[WORKING]!, enter = store.writeFamily.bind(store);
    store.writeFamily = async (puts, tombstones, by, options) => { turnRepoReach(repo, FACE); by.fence!.look(); return enter(puts, tombstones, by, options); };
    await save("Late");
    expect(await store.get("Late")).toBeNull();
    await r.close();
    const reader = await stand({ layers: [WORKING, DRAFT], faceReads: (_bag, access) => access === "read" });
    await reader.send({ type: "port:write", portId: "p", txId: "t", records: [{ title: "Page", fields: { text: "x" } }] } as never);
    expect(ofType(reader.r.messages, "port:written").at(-1)).toMatchObject({ status: "refused", reason: "bag-not-granted" });
    await reader.r.close();
  });
});
