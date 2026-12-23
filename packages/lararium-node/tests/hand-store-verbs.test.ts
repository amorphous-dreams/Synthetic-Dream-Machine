/**
 * hand-store-verbs — the store door names the hand store tiddlers: each acts as a face, the hand-only set carries `lei-needs-hand` for the three
 * that set or issue, `lei-show` stays open to a seat, the socket's hand-only table merges the promote and hand store codes, and with no
 * standing daemon wiki every tiddler refuses by name before it loads a face.
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { expect, test } from "vitest";
import {
  KAHUA_OPERATOR_VERBS, PROMOTE_HAND_CODES, STORE_DOOR_FACE_VERBS, STORE_DOOR_HAND_CODES, STORE_DOOR_HAND_ONLY_ACTS, STORE_DOOR_VERBS, HAND_STORE_HAND_CODES,
  storeDoorReactors, type StoreDoorDeps,
} from "../src/store-door-verbs.js";

const TIDDLERS = ["lei-show", "lei-kui", "lei-unstring", "lei-restring"] as const;

test("RED: the house cap and the lane shares hold no tiddler; CONTROL: the lei tiddlers stand", () => {
  expect(STORE_DOOR_VERBS.filter((v) => v.startsWith("lei-"))).toEqual([...TIDDLERS]);
});

test("RED: every hand store tiddler is a store-door verb that acts as a face; CONTROL: the kahua operator tiddlers stay as they stood", () => {
  for (const tiddler of TIDDLERS) {
    expect(STORE_DOOR_VERBS as readonly string[], tiddler).toContain(tiddler);
    expect(STORE_DOOR_FACE_VERBS.has(tiddler as never), tiddler).toBe(true);
  }
  expect(KAHUA_OPERATOR_VERBS).toEqual(new Set(["kahua-lift", "kahua-withdraw", "kahua-carry"]));
});

test("RED: the hand-only hand store tiddlers carry `lei-needs-hand`; CONTROL: lei-show is not hand-only", () => {
  expect(Object.fromEntries(HAND_STORE_HAND_CODES)).toEqual({ "lei-kui": "lei-needs-hand", "lei-unstring": "lei-needs-hand", "lei-restring": "lei-needs-hand" });
  expect(HAND_STORE_HAND_CODES.has("lei-show")).toBe(false);
});

test("RED: the socket's hand-only table holds the kahua, promote and hand store tiddlers together; CONTROL: the promote codes stand unchanged and the open tiddlers join none", () => {
  for (const tiddler of [...KAHUA_OPERATOR_VERBS, ...PROMOTE_HAND_CODES.keys(), ...HAND_STORE_HAND_CODES.keys()]) expect(STORE_DOOR_HAND_ONLY_ACTS.has(tiddler), tiddler).toBe(true);
  for (const [tiddler, code] of [...PROMOTE_HAND_CODES, ...HAND_STORE_HAND_CODES]) expect(STORE_DOOR_HAND_CODES.get(tiddler), tiddler).toBe(code);
  for (const open of ["lei-show", "promote-prepare", "kapae-flag", "promote-list", "kahua-propose"]) expect(STORE_DOOR_HAND_ONLY_ACTS.has(open), open).toBe(false);
});

test("RED: with no standing daemon wiki every hand store tiddler refuses by name and loads no face; CONTROL: the refusal rides the tiddler's own name", async () => {
  const deps: StoreDoorDeps = { storageDir: "/tmp/unused", sealHome: "/tmp/unused-seal", repo: {} as StoreDoorDeps["repo"] };
  const tiddlers = storeDoorReactors(deps);
  const worn = { worn: { ordinal: 0, presenter: `0x${"b1".repeat(32)}` } } as never;
  for (const [tiddler, args] of [["lei-show", {}], ["lei-kui", { branch: "b", head: "a".repeat(40) }]] as const) {
    const out = await tiddlers[tiddler](args, worn);
    expect(out["refused"], tiddler).toContain("no standing daemon: the hand's store needs the founded wiki");
    expect(out["refusal"], tiddler).toBe(`${tiddler}-refused`);
  }
});
