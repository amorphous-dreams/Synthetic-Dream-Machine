/**
 * hand-store-verbs — the store door names the hand store tiddlers: each acts as a face, the hand-only set carries `swarm-needs-hand` for the three
 * that set or issue, `swarm-show` stays open to a seat, the socket's hand-only table merges the promote and swarm codes, and with no
 * standing daemon wiki every tiddler refuses by name before it loads a face.
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { expect, test } from "vitest";
import {
  KAHUA_OPERATOR_VERBS, PROMOTE_HAND_CODES, STORE_DOOR_FACE_VERBS, STORE_DOOR_HAND_CODES, STORE_DOOR_HAND_ONLY_ACTS, STORE_DOOR_VERBS, HAND_STORE_HAND_CODES,
  storeDoorReactors, type StoreDoorDeps,
} from "../src/store-door-verbs.js";

const TIDDLERS = ["swarm-show", "swarm-lei-kui", "swarm-lei-unstring", "swarm-lei-restring"] as const;

test("RED: the house cap and the lane shares hold no tiddler; CONTROL: the lei tiddlers stand", () => {
  expect(STORE_DOOR_VERBS.filter((v) => v.startsWith("swarm-"))).toEqual([...TIDDLERS]);
});

test("RED: every swarm tiddler is a store-door verb that acts as a face; CONTROL: the kahua operator tiddlers stay as they stood", () => {
  for (const tiddler of TIDDLERS) {
    expect(STORE_DOOR_VERBS as readonly string[], tiddler).toContain(tiddler);
    expect(STORE_DOOR_FACE_VERBS.has(tiddler as never), tiddler).toBe(true);
  }
  expect(KAHUA_OPERATOR_VERBS).toEqual(new Set(["kahua-lift", "kahua-withdraw", "kahua-carry"]));
});

test("RED: the hand-only swarm tiddlers carry `swarm-needs-hand`; CONTROL: swarm-show is not hand-only", () => {
  expect(Object.fromEntries(HAND_STORE_HAND_CODES)).toEqual({ "swarm-lei-kui": "swarm-needs-hand", "swarm-lei-unstring": "swarm-needs-hand", "swarm-lei-restring": "swarm-needs-hand" });
  expect(HAND_STORE_HAND_CODES.has("swarm-show")).toBe(false);
});

test("RED: the socket's hand-only table holds the kahua, promote and swarm tiddlers together; CONTROL: the promote codes stand unchanged and the open tiddlers join none", () => {
  for (const tiddler of [...KAHUA_OPERATOR_VERBS, ...PROMOTE_HAND_CODES.keys(), ...HAND_STORE_HAND_CODES.keys()]) expect(STORE_DOOR_HAND_ONLY_ACTS.has(tiddler), tiddler).toBe(true);
  for (const [tiddler, code] of [...PROMOTE_HAND_CODES, ...HAND_STORE_HAND_CODES]) expect(STORE_DOOR_HAND_CODES.get(tiddler), tiddler).toBe(code);
  for (const open of ["swarm-show", "promote-prepare", "kapae-flag", "promote-list", "kahua-propose"]) expect(STORE_DOOR_HAND_ONLY_ACTS.has(open), open).toBe(false);
});

test("RED: with no standing daemon wiki every swarm tiddler refuses by name and loads no face; CONTROL: the refusal rides the tiddler's own name", async () => {
  const deps: StoreDoorDeps = { storageDir: "/tmp/unused", sealHome: "/tmp/unused-seal", repo: {} as StoreDoorDeps["repo"] };
  const tiddlers = storeDoorReactors(deps);
  const worn = { worn: { ordinal: 0 } } as never;
  for (const [tiddler, args] of [["swarm-show", {}], ["swarm-lei-kui", { branch: "b", head: "a".repeat(40) }]] as const) {
    const out = await tiddlers[tiddler](args, worn);
    expect(out["refused"], tiddler).toContain("no standing daemon: swarm controls need the founded wiki");
    expect(out["refusal"], tiddler).toBe(`${tiddler}-refused`);
  }
});
