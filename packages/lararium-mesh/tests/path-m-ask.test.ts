/**
 * Path M presents as the worn face (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/triad.stands.in-every-wiki): a pool island's
 * crossing `tiddler-put` reached the dispatcher presented by its listenable (`papalohe-cross`), which no verifier answers, so the
 * far record never landed. `pathMAsk` reads Path M's one shape and hands the vessel's worn face as presenter; every other ask
 * reads null and rides as before.
 */
import { describe, expect, test } from "vitest";
import { islandEventAsk, islandEventPlaced, pathMAsk, LARES_VERB_ARGS_WIRE_FIELD } from "../src/lar-uris.js";

const WORN = `0x${"ab".repeat(32)}`;
const MSG = "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/msg/fold/19858073a87123";
const event = (listenable: string, args: Record<string, unknown>, verb = "tiddler-put") =>
  islandEventAsk(listenable, { uri: MSG, origin: "content", verb, fromUri: MSG, [LARES_VERB_ARGS_WIRE_FIELD]: JSON.stringify(args) });
const crossing = { recipe: "default", title: MSG, fields: { "msg-to": "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens", "caused-by": "0b77c4c4b253d1", "from-space": "forge" } };

describe("pathMAsk: the crossing presents as the house that carries it", () => {
  test("RED WITHOUT: bare, the crossing presents as its listenable, a word no verifier answers", () => {
    expect(event("papalohe-cross", crossing)?.requestedBy).toBe("papalohe-cross");
  });
  test("the crossing and its arrival's answer home present as the worn face, on the vessel's own channel", () => {
    // A content-origin ask naming the worn face refuses `content-mounted-only` at the daemon's fence (noi.lands.the-far-record).
    expect(pathMAsk(event("papalohe-cross", crossing), WORN)).toMatchObject({ verb: "tiddler-put", requestedBy: WORN, origin: "channel", args: crossing });
    expect(pathMAsk(event("papalohe-arrived", { recipe: "forge", title: MSG, fields: { crossed: "0b77c4c4b253d1" } }), WORN)).toMatchObject({ requestedBy: WORN, origin: "channel" });
  });
  test("any other shape rides as before: another listenable or verb, a non-msg title, a field past the msg's, no worn face", () => {
    expect(pathMAsk(event("Lit", crossing), WORN)).toBeNull();
    expect(pathMAsk(event("papalohe-cross", crossing, "tiddler-delete"), WORN)).toBeNull();
    expect(pathMAsk(event("papalohe-cross", { ...crossing, title: "lar:///ha.ka.ba/memory/rulings/x" }), WORN)).toBeNull();
    expect(pathMAsk(event("papalohe-cross", { ...crossing, fields: { ...crossing.fields, text: "words" } }), WORN)).toBeNull();
    expect(pathMAsk(event("papalohe-cross", { ...crossing, bag: "lar:///ha.ka.ba/bags/floor" }), WORN)).toBeNull();
    expect(pathMAsk(event("papalohe-cross", crossing), "")).toBeNull();
    expect(pathMAsk(null, WORN)).toBeNull();
  });
  test("RED at 0f50f6881: a one-shot msg's carry (note, about) crosses, so its crossing reads Path M's shape (noi.asks.from-the-daemon)", () => {
    // `lares msg … to=lar://forge/… note=…` in default fired, and the daemon's out-path dropped the ask silently: `note` stood past the shape.
    const carried = { ...crossing, recipe: "forge", fields: { ...crossing.fields, "from-space": "default", note: "develop reads green", about: "lar:///ha.ka.ba/memory/x", topic: "noi" } };
    expect(pathMAsk(event("papalohe-cross", carried), WORN)).toMatchObject({ requestedBy: WORN, origin: "channel", args: carried });
  });
  test("the carry never makes the far record act: tags, type, list, a draft's fields, the receipts and an unplain name ride no crossing", () => {
    for (const k of ["tags", "type", "list", "draft-of", "text", "place", "fired", "answered", "created", "bag", "draft.of", "$:/x", "Note", "caption x"]) {
      expect(pathMAsk(event("papalohe-cross", { ...crossing, fields: { ...crossing.fields, [k]: "v" } }), WORN), k).toBeNull();
    }
    expect(pathMAsk(event("papalohe-cross", { ...crossing, fields: { ...crossing.fields, note: 3 } }), WORN)).toBeNull();
  });
  test("an answer home carries its receipt's `crossed` alone", () => {
    const answer = { recipe: "forge", title: `${MSG}/crossed`, fields: { crossed: "0b77c4c4b253d1" } };
    expect(pathMAsk(event("papalohe-arrived", answer), WORN)).toMatchObject({ origin: "channel" });
    expect(pathMAsk(event("papalohe-arrived", { ...answer, fields: { crossed: "0b77c4c4b253d1", note: "x" } }), WORN)).toBeNull();
  });
});

describe("islandEventPlaced: every vessel places an island event through one reading (island.book.wires-what-stands)", () => {
  const payload = (listenable: string, args: Record<string, unknown>) =>
    [listenable, { uri: MSG, origin: "content", verb: "tiddler-put", fromUri: MSG, [LARES_VERB_ARGS_WIRE_FIELD]: JSON.stringify(args) }] as const;
  test("RED WITHOUT: the browser vessel placed `islandEventAsk` bare, so a browser-booted crossing presented as its listenable", () => {
    expect(islandEventAsk(...payload("papalohe-cross", crossing))?.requestedBy).toBe("papalohe-cross");
  });
  test("a crossing presents as the worn face's atom, bare or 0x-spelt; a vessel wearing no face places it as the island named it", () => {
    const bare = "ab".repeat(32);
    expect(islandEventPlaced(...payload("papalohe-cross", crossing), bare)?.requestedBy).toBe(WORN);
    expect(islandEventPlaced(...payload("papalohe-cross", crossing), WORN)?.requestedBy).toBe(WORN);
    expect(islandEventPlaced(...payload("papalohe-cross", crossing), null)?.requestedBy).toBe("papalohe-cross");
    expect(islandEventPlaced(...payload("Lit", crossing), bare)?.requestedBy).toBe("Lit");
  });
  test("both vessels place through it: the browser and the node read the one helper, never `islandEventAsk` bare", async () => {
    const { readFileSync } = await import("node:fs");
    const browser = readFileSync(new URL("../../lararium-browser/src/open-browser-vessel.ts", import.meta.url), "utf8");
    const node = readFileSync(new URL("../../lararium-node/src/open-node-vessel.ts", import.meta.url), "utf8");
    for (const src of [browser, node]) {
      expect(src).toMatch(/islandEventPlaced\(/);
      expect(src).not.toMatch(/islandEventAsk\(/);
    }
  });
});
