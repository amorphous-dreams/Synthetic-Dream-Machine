/**
 * faces-reading — what the page lays down about the faces this browser holds (`src/page/faces-reading.ts`), for the faces pane.
 * The vessel's `vessel faces` answer feeds it, by short ordinal and with no id; a choice goes back as `vessel choose h<N>`.
 */
import { expect, test } from "vitest";
import { FACES_PREFIX, FACES_READING, makeFacesReading } from "../src/page/faces-reading.js";
import type { VesselBootEvent } from "../src/page/vessel-boot.js";

const KEY = "0123456789ab", BOOK = `$:/lares/names/${KEY}`;
type Fields = Record<string, unknown>;
type Face = { h: number; mine: boolean; lit?: boolean; worn?: boolean; name?: string };

function rig(faces: Face[], unsent?: { seat(h: number): void; waiting(): { h: number | null; n: number }[] }) {
  const heard: Array<(changes: Record<string, unknown>) => void> = [];
  const store = new Map<string, Fields>([["$:/status/UserName", { title: "$:/status/UserName", text: KEY }]]), asked: string[][] = [];
  const state: { faces: Face[]; refuses?: Error } = { faces };
  const verb = async (argv: readonly string[]): Promise<unknown> => { asked.push([...argv]); if (argv[1] === "choose" && state.refuses) throw state.refuses; return argv[1] === "faces" ? { faces: state.faces } : { op: "choose" }; };
  const engine = {
    Tiddler: class { fields: Fields; constructor(fields: Fields) { this.fields = fields; } },
    wiki: {
      addTiddler: (t: unknown) => { const f = (t as { fields: Fields }).fields; store.set(String(f["title"]), f); },
      deleteTiddler: (title: string) => { store.delete(title); },
      getTiddler: (title: string) => { const fields = store.get(title); return fields && { fields }; },
      addEventListener: (_type: "change", listener: (changes: Record<string, unknown>) => void) => { heard.push(listener); },
    },
  };
  const reading = makeFacesReading({ readFace: () => "https://porch.example", ...(unsent ? { unsent: () => unsent } : {}) });
  const lay = (fields: Fields): void => { store.set(String(fields["title"]), fields); for (const hear of heard) hear({ [String(fields["title"])]: { modified: true } }); };
  const stood = (): void => reading.hear({ kind: "stood", stood: { vessel: { verb } } } as unknown as VesselBootEvent);
  const status = (s: Fields): void => reading.hear({ kind: "status", status: s } as unknown as VesselBootEvent);
  const face = (n: number): Fields | undefined => store.get(`${FACES_PREFIX}h${n}`);
  const settle = async (): Promise<void> => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
  return { store, lay, state, asked, reading, engine, stood, status, face, settle, open: async () => { stood(); reading.seat(engine); await settle(); } };
}

test("each held face lands as one tiddler: its short form, whether this tab wears it, and how it stands", async () => {
  const r = rig([{ h: 0, mine: true, lit: true, worn: true }, { h: 1, mine: false, lit: true, worn: false }, { h: 2, mine: false, lit: false, worn: false }]);
  await r.open();
  expect(r.face(0)).toMatchObject({ short: "face h0", ordinal: "0", here: "yes", stands: "lit", key: KEY });
  expect(r.face(1)).toMatchObject({ here: "no", stands: "lit", key: "" });
  expect(r.face(2)).toMatchObject({ here: "no", stands: "dark", key: "" });
  expect(r.store.get(FACES_READING)).toMatchObject({ drawn: "here" });
  expect(r.asked).toEqual([["vessel", "faces"]]);
});

test("a tab the vessel does not paint keeps no key; a session with nothing open to read leaves its siblings unsaid", async () => {
  const beside = rig([{ h: 0, mine: true, lit: true, worn: false }, { h: 1, mine: false, lit: true, worn: true }]);
  await beside.open();
  expect(beside.face(0)).toMatchObject({ here: "yes", key: "" });
  expect(beside.store.get(FACES_READING)).toMatchObject({ drawn: "elsewhere" });
  const waiting = rig([{ h: 0, mine: true }, { h: 1, mine: false }]);
  await waiting.open();
  expect([waiting.face(0)?.["stands"], waiting.face(1)?.["stands"]]).toEqual(["unsaid", "unsaid"]);
});

test("the tab's own pet name writes into the reader's book once, under the id it signs by, and never over an entry", async () => {
  const faces: Face[] = [{ h: 0, mine: true, lit: true, worn: true, name: "gecko" }];
  const fresh = rig(faces);
  await fresh.open();
  expect(fresh.store.get(BOOK)).toMatchObject({ title: BOOK, text: "gecko", wiki: "daemon" });
  // The vessel's word names the ids of its other wikis later, and each takes the name with the wiki it signs in.
  fresh.lay({ title: "$:/temp/lares/switcher", "user-id-daemon": KEY, "user-id-camp": "ba9876543210", list: "daemon camp" });
  expect(fresh.store.get("$:/lares/names/ba9876543210")).toEqual({ title: "$:/lares/names/ba9876543210", text: "gecko", wiki: "camp" });
  const kept = rig(faces);
  kept.store.set(BOOK, { title: BOOK, text: "my own word" });
  await kept.open();
  expect(kept.store.get(BOOK)?.["text"]).toBe("my own word");
  const beside = rig([{ h: 0, mine: true, lit: true, worn: false, name: "gecko" }]);
  await beside.open();
  expect(beside.store.get(BOOK)).toBeUndefined();
});

test("choosing a face asks the vessel by its ordinal, and the face the tab wears asks nothing", async () => {
  const r = rig([{ h: 0, mine: true, lit: true, worn: true }, { h: 1, mine: false, lit: false, worn: false }]);
  await r.open();
  r.asked.length = 0;
  await r.reading.choose(1);
  await r.reading.choose(0);
  await r.reading.choose(7);
  expect(r.asked).toEqual([["vessel", "choose", "h1"]]);
});

test("a face the index drops leaves the pane, and a status that moves reads the faces afresh", async () => {
  const r = rig([{ h: 0, mine: false, lit: true, worn: true }, { h: 1, mine: true, lit: true, worn: false }]);
  await r.open();
  r.state.faces = [{ h: 1, mine: true, lit: true, worn: true }];
  r.status({ unworn: true });
  await r.settle();
  expect(r.face(0)).toBeUndefined();
  expect(r.face(1)).toMatchObject({ key: KEY });
});

test("every held face carries its pet name in page temp state, and no sibling's name lands outside $:/temp/", async () => {
  const r = rig([{ h: 0, mine: true, lit: true, worn: true, name: "gecko" }, { h: 1, mine: false, lit: false, worn: false, name: "moth" }, { h: 2, mine: false, lit: false, worn: false, name: "heron" }]);
  await r.open();
  expect([0, 1, 2].map((n) => r.face(n)?.["name"])).toEqual(["gecko", "moth", "heron"]);
  const travels = [...r.store].filter(([title]) => !title.startsWith("$:/temp/") && title !== "$:/status/UserName");
  expect(travels.map(([title]) => title), "the tab's own entry in its own book alone").toEqual([BOOK]);
  expect(JSON.stringify(travels), "no sibling's name and no joining of faces").not.toMatch(/moth|heron|face h|h1|h2/);
});

test("a switch refused for another open tab rests as one line on the face asked, and the next press or return clears it", async () => {
  const r = rig([{ h: 0, mine: true, lit: true, worn: true }, { h: 1, mine: false, lit: false, worn: false }]);
  await r.open();
  const refusal = Object.assign(new Error("face-switch-needs-lone-tab: another tab stands open"), { refusal: "face-switch-needs-lone-tab" });
  r.state.refuses = refusal;
  await r.reading.choose(1);
  expect(r.store.get("$:/temp/lares/faces/refused")).toMatchObject({ ordinal: "1", code: "face-switch-needs-lone-tab" });
  await r.reading.returned();
  expect(r.store.get("$:/temp/lares/faces/refused")).toBeUndefined();
  r.state.refuses = Object.assign(new Error("face-not-held: none"), { refusal: "face-not-held" });
  await expect(r.reading.choose(1)).rejects.toThrow("face-not-held");
});

test("writes that wait for another face land their count on that face's line, and the worn face takes its ordinal", async () => {
  const seated: number[] = [];
  const r = rig([{ h: 0, mine: true, lit: true, worn: true }, { h: 1, mine: false, lit: false, worn: false }], { seat: (h) => { seated.push(h); }, waiting: () => [{ h: 1, n: 2 }, { h: null, n: 3 }] });
  await r.open();
  expect(seated).toContain(0);
  expect(r.face(1)).toMatchObject({ owed: "2" });
  expect(r.face(0)?.["owed"]).toBeUndefined();
  expect(r.store.get(FACES_READING)).toMatchObject({ bare: "3" });
});

