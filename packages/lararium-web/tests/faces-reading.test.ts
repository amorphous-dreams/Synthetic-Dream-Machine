/**
 * faces-reading — what the page lays down about the faces this browser holds (`src/page/faces-reading.ts`), for the faces pane.
 * A face reads by its short form (`h<N>`, its ordinal here) on every tiddler; the PersonaGroup stays in this tab's memory and
 * storage. The vessel's two verbs feed it (`help`'s wear lines, `vessel read`'s lit set) beside the ceremony ask's own words.
 */
import { expect, test } from "vitest";
import { FACES_PREFIX, FACES_READING, FACES_SEEN_KEY, makeFacesReading } from "../src/page/faces-reading.js";
import type { VesselBootEvent } from "../src/page/vessel-boot.js";

const A = "group-alpha-secret", B = "group-beta-secret", C = "group-gamma-secret";
const KEY = "0123456789ab";
type Fields = Record<string, unknown>;

function rig(opts: { ordinals?: number[]; worn?: string; siblings?: string[] } = {}) {
  const store = new Map<string, Fields>();
  const kept = new Map<string, string>();
  const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
  const state = { ordinals: opts.ordinals ?? [0, 1, 2], worn: opts.worn ?? B, siblings: opts.siblings ?? [] as string[] };
  const verb = async (argv: readonly string[]): Promise<unknown> => argv[0] === "help"
    ? { entries: [...state.ordinals.flatMap((o) => [{ verb: `vessel wear h${o}` }, { verb: `vessel wear h${o} yes=true` }]), { verb: "vessel read" }], waits: [] }
    : { faces: { named: [A, B, C], worn: state.worn, siblings: state.siblings.map((group) => ({ group, session: true })) } };
  const engine = {
    Tiddler: class { fields: Fields; constructor(fields: Fields) { this.fields = fields; } },
    wiki: {
      addTiddler: (t: unknown) => { const f = (t as { fields: Fields }).fields; store.set(String(f["title"]), f); },
      deleteTiddler: (title: string) => { store.delete(title); },
    },
  };
  const reading = makeFacesReading({ storage: () => storage, readFace: () => "https://porch.example" });
  const stood = (trailKey: string | null = KEY): void => reading.hear({ kind: "stood", stood: { vessel: { verb }, trailKey } } as unknown as VesselBootEvent);
  const ask = (face: string | null, words: string): void => reading.hear({ kind: "ask", ask: { askId: "a", kind: "unlock", act: "boot", face, words } } as unknown as VesselBootEvent);
  const status = (s: Fields): void => reading.hear({ kind: "status", status: s } as unknown as VesselBootEvent);
  const face = (n: number): Fields | undefined => store.get(`${FACES_PREFIX}h${n}`);
  return { store, kept, state, reading, engine, stood, ask, status, face, settle: async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); } };
}
const noIds = (store: Map<string, Fields>): void => { for (const id of [A, B, C]) expect(JSON.stringify([...store])).not.toContain(id); };

test("every face this browser holds reads by short form, the tab's own face marked from its unlock ask", async () => {
  const r = rig();
  r.ask(B, "face h1 — attempt 1 of 3");
  r.status({ face: B });
  r.stood();
  r.reading.seat(r.engine);
  await r.settle();
  expect([...r.store.keys()].filter((t) => t.startsWith(FACES_PREFIX)).sort()).toEqual([0, 1, 2].map((n) => `${FACES_PREFIX}h${n}`));
  expect(r.face(1)).toMatchObject({ short: "face h1", ordinal: "1", here: "yes", stands: "lit", key: KEY });
  expect(r.face(0)).toMatchObject({ short: "face h0", here: "no", stands: "dark", key: "", switch: "no" });
  expect(r.store.get(FACES_READING)).toMatchObject({ drawn: "here" });
  noIds(r.store);
});

test("a lit set short of the whole leaves each sibling unsaid; a lit set that fills the index reads every face lit", async () => {
  const some = rig({ siblings: [A] });
  some.ask(B, "face h1"); some.status({ face: B }); some.stood(); some.reading.seat(some.engine);
  await some.settle();
  expect([some.face(0)?.["stands"], some.face(2)?.["stands"]]).toEqual(["unsaid", "unsaid"]);
  const all = rig({ siblings: [A, C] });
  all.ask(B, "face h1"); all.status({ face: B }); all.stood(); all.reading.seat(all.engine);
  await all.settle();
  expect([all.face(0)?.["stands"], all.face(2)?.["stands"]]).toEqual(["lit", "lit"]);
});

test("a tab the vessel does not draw keeps no trail key, and with two faces the other reads lit", async () => {
  const r = rig({ ordinals: [0, 1] });
  r.ask(A, "face h0"); r.status({ face: A, unworn: true }); r.stood(KEY); r.reading.seat(r.engine);
  await r.settle();
  expect(r.face(0)).toMatchObject({ here: "yes", stands: "lit", key: "" });
  expect(r.face(1)).toMatchObject({ here: "no", stands: "lit" });
  expect(r.store.get(FACES_READING)).toMatchObject({ drawn: "elsewhere" });
});

test("one face alone reads as the tab's own with no ask at all", async () => {
  const r = rig({ ordinals: [0], worn: A });
  r.status({ face: A }); r.stood(); r.reading.seat(r.engine);
  await r.settle();
  expect(r.face(0)).toMatchObject({ here: "yes", stands: "lit" });
  expect(JSON.parse(r.kept.get(FACES_SEEN_KEY)!)).toEqual({ "0": A });
});

test("a face this tab has met offers a switch that selects it and reloads; one it never met offers none", async () => {
  const r = rig();
  r.ask(A, "face h0"); r.status({ face: A });
  r.ask(B, "face h1"); r.status({ face: B }); r.stood(); r.reading.seat(r.engine);
  await r.settle();
  expect([r.face(0)?.["switch"], r.face(1)?.["switch"], r.face(2)?.["switch"]]).toEqual(["yes", "no", "no"]);
  expect(r.reading.targetOf(0)).toBe(A);
  expect(r.reading.targetOf(1)).toBeNull();
  expect(r.reading.targetOf(2)).toBeNull();
  noIds(r.store);
});

test("an ask that leads with no short form teaches nothing, and a face the index drops leaves the pane", async () => {
  const r = rig();
  r.ask(C, "Choose a passphrase"); r.ask(null, "face h2");
  r.ask(B, "face h1"); r.status({ face: B }); r.stood(); r.reading.seat(r.engine);
  await r.settle();
  expect(r.reading.targetOf(2)).toBeNull();
  r.state.ordinals = [1];
  await r.reading.read();
  expect(r.face(0)).toBeUndefined();
  expect(r.face(1)).toBeDefined();
});
