/**
 * kilo's `wire` and `grade` passes (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo#/passes), seated by
 * wiring.seats.wire-and-grade under "everywhere loaded, locally awake".
 *
 * WIRE: the reaction router keeps the graph and seats it (`$tw.lares.reactionGraph`); kilo's `wire` pass runs wherever the
 * vessel's triad grant stands (every wiki it boots), with no pointer naming it, and lands one msg under the target per source
 * head. The pointer names the sprite passes alone; its words never gate delivery, so no wire stands dark.
 * GRADE: a slot child moving under a pointer naming `grade` lays ONE grade msg under its composed root (only where it lacks);
 * the grading hand hears it, awaits the grader, and raises or clears the one Alert rail.
 * Driven over a fake `$tw` whose wiki batches `change` on a microtask, every listener in registration order.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { startup as routerStartup, getReactionGraph } from "../src/modules/reaction-router.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { KILO_POINTER } from "../src/kilo-place.js";
import { papaloheMsgTitle, sourceHead, type WireGraph } from "../src/wire-pass.js";
import { hasTriad, KILO_WIRE_SEAT, TRIAD_GRANT } from "../src/triad-grant-cap.js";
import { gradeMsgTitle, gradePass, composedRootOf, GRADE_FROM } from "../src/grade-pass.js";
import { armGradeHand } from "../src/meme-grade.js";
import { placeMeme, wikiMemeSink, memeAlertTitle } from "../src/place-meme.js";
import type { TiddlerFields } from "../src/deserializer.js";
import { msgWireOf, shrineMsgTitle, shrineOf } from "../src/msg-wire.js";
import { STREAM_STAGE } from "../src/msg-log.js";
import { owedOf, readerOf } from "../src/shrine-hearing.js";
// @ts-expect-error The forge's host observer is an ESM tool, not a TypeScript package.
import { vesselNotices } from "../../../tools/vessel-notices.mjs";

type Changes = Record<string, { modified?: boolean; deleted?: boolean }>;

function fakeWiki() {
  const store = new Map<string, Record<string, unknown>>();
  const listeners: Array<(c: Changes) => void> = [];
  const fired: Record<string, unknown>[] = [];
  let pending: Changes = {};
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    const changes = pending;
    pending = {};
    for (const l of listeners) l(changes);
  };
  const enqueue = (title: string, deleted: boolean) => {
    pending[title] = deleted ? { deleted: true } : { modified: true };
    if (!scheduled) { scheduled = true; queueMicrotask(flush); }
  };
  const filterTiddlers = (filter: string): string[] => {
    const prefix = /^\[prefix\[(.*?)\]/.exec(filter);
    if (prefix) return [...store.keys()].filter((t) => t.startsWith(prefix[1]!)).sort();
    const list = /^\[list\[(.*?)\]\]$/.exec(filter);
    if (list) return ((store.get(list[1]!)?.["list"] as string[] | undefined) ?? []);
    return [];
  };
  return {
    store, fired,
    allTitles: () => [...store.keys()],
    filterTiddlers,
    getTiddler: (t: string) => (store.has(t) ? { fields: store.get(t)! } : undefined),
    getTiddlerText: (t: string) => store.get(t)?.["text"] as string | undefined,
    addTiddler: (f: Record<string, unknown>) => { store.set(String(f["title"]), { ...f }); enqueue(String(f["title"]), false); },
    deleteTiddler: (t: string) => { store.delete(t); enqueue(t, true); },
    addEventListener: (type: string, l: (c: Changes) => void) => { if (type === "change") listeners.push(l); },
    dispatchEvent: (_n: string, e: Record<string, unknown>) => { fired.push(e); },
  };
}

const settle = () => new Promise((res) => setTimeout(res, 20));

const CARRIER = "lar:///t/carrier";
const A = `${CARRIER}#a`;
const B = `${CARRIER}#b`;
const WIRE = `<<~ kau slot=\`#a\` name=\`Lamp\`>>\n<<~ kau slot=\`#b\` name=\`Bell\`>>\n<<~ papalohe from=\`${A}\` to=\`${B}\` listenable=\`Lit\` subscribable=\`Ring\`>>`;
const MSG = papaloheMsgTitle({ fromUri: A, toUri: B, listenable: "Lit", subscribable: "Ring" });

/** Boot the router and kilo on one fake wiki, the router first (its `before` names kilo), as TW5 orders them. */
function boot(passes: string | null, triad = true) {
  const wiki = fakeWiki();
  const lares: Record<string, unknown> = {};
  (globalThis as Record<string, unknown>)["$tw"] = { wiki, lares };
  if (passes !== null) wiki.store.set(KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes });
  wiki.store.set(CARRIER, { title: CARRIER, text: WIRE });
  wiki.store.set(A, { title: A, state: "dark" });
  wiki.store.set(B, { title: B });
  routerStartup();
  if (triad) lares[TRIAD_GRANT] = true;
  const standing = standKilo(wiki as unknown as KiloTw5Wiki, { triad: () => lares[TRIAD_GRANT] === true, wires: () => lares["reactionGraph"] as WireGraph | undefined });
  lares[KILO_WIRE_SEAT] = standing.deliverAll;
  return { wiki, lares };
}

afterEach(() => { delete (globalThis as Record<string, unknown>)["$tw"]; });

describe("a hand's msg rides the one road: kilo's wire pass lands it as a one-shot wire (ewer.pours.every-breath, sharpening (2))", () => {
  const FROM = "lar://forge/ha.ka.ba/shrine/spirit/iris-sprite-awakens/ewer.pours.every-breath";
  const entry = (h8: string, f: Record<string, unknown>) => ({ title: `${STREAM_STAGE}iris-sprite-awakens-${h8}-a-word`, stream: "iris-sprite-awakens", ...f });
  const shrineMsgs = (wiki: ReturnType<typeof fakeWiki>) => [...wiki.store.keys()].filter((t) => t.startsWith(`${shrineOf("vulcan-sprite-awakens")}/msg/`));

  test("a vessel standing notice lands under the breathing stream where its ear reads it", async () => {
    const { wiki } = boot(null);
    const stream = "lar:///ha.ka.ba/shrine/spirit/owl/watch.house.waits";
    const queued: Array<{ args: { params: Record<string, string> } }> = [];
    const notice = vesselNotices({ records: async () => [{ title: stream, breath: "om" }],
      enqueue: (intent: { args: { params: Record<string, string> } }) => queued.push(intent), pour: async () => {} });
    await notice("standing");
    const params = queued[0]!.args.params;
    const title = `${STREAM_STAGE}${params["stream"]}-0123abcd-vessel-standing`;
    wiki.addTiddler({ title, ...params });
    await settle();
    const reader = readerOf(stream)!;
    const owed = owedOf(wiki.store, reader);
    expect(owed).toHaveLength(1);
    expect(wiki.store.get(owed[0]!)).toMatchObject({ "msg-to": stream, "msg-from": params["from"], note: params["note"], "caused-by": title });
  });

  test("an entry to a pet lands ONE msg in the one shape at the addressee's shrine; a second drop lands its own; a rewrite lands none", async () => {
    const { wiki } = boot(null);
    const one = entry("0123abcd", { to: "vulcan-sprite-awakens", from: FROM, note: "the ewer pours sibling ahs", about: "lar:///ha.ka.ba/lares/templates/waking-card" });
    wiki.addTiddler(one);
    await settle();
    const at = shrineMsgTitle("vulcan-sprite-awakens", FROM, one.title);
    expect(at).toMatch(/^lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/vulcan-sprite-awakens\/msg\/hear\/[0-9a-f]{14}$/);
    expect(wiki.store.get(at)).toEqual({
      title: at, "msg-to": shrineOf("vulcan-sprite-awakens"), "msg-from": FROM, "caused-by": one.title, listenable: "msg", subscribable: "hear",
      note: "the ewer pours sibling ahs", about: "lar:///ha.ka.ba/lares/templates/waking-card",
    });
    // the next drop from the same sender keeps its own record, never overwriting the unread one
    const two = entry("4567cdef", { to: "vulcan-sprite-awakens", from: FROM, note: "and a second word" });
    wiki.addTiddler(two);
    await settle();
    expect(shrineMsgs(wiki)).toHaveLength(2);
    // an edit of a landed entry's note keeps its title: the drop stands delivered, once
    const before = wiki.store.get(at);
    wiki.addTiddler({ ...one, note: "the ewer pours sibling ahs (trued)" });
    await settle();
    expect(wiki.store.get(at)).toBe(before);
  });

  test("A BREATHING STREAM'S MSG CARRIES THE WORDS WHOLE: the entry lands, kilo delivers once, and the msg's cause holds every line (the ewer hands them, tests/ewer-pour.test.ts)", async () => {
    const { wiki } = boot(null);
    const PET = "vulcan-sprite-awakens";
    wiki.addTiddler({ title: `${shrineOf(PET)}/forge.burns.bright`, text: "orders", breath: "om" });
    const WORDS = ["first line: the forge wants the bellows", "second ".repeat(80).trim(), "third: carry it whole"].join("\n");
    const sent = entry("feedbeef", { to: PET, from: FROM, note: "first line: the forge wants the bellows", text: WORDS });
    wiki.addTiddler(sent);
    await settle();
    const delivered = shrineMsgs(wiki);
    expect(delivered).toHaveLength(1);
    const cause = wiki.store.get(String(wiki.store.get(delivered[0]!)?.["caused-by"]));
    for (const line of WORDS.split("\n")) expect(cause?.["text"]).toContain(line);
    wiki.addTiddler({ ...sent });
    await settle();
    expect(shrineMsgs(wiki)).toHaveLength(1);
  });

  test("no from: the sender reads as the writer's shrine; a beat, a branch address and a root ride no wire", async () => {
    const { wiki } = boot(null);
    const bare = entry("89abcdef", { to: "vulcan-sprite-awakens", note: "a word" });
    wiki.addTiddler(bare);
    wiki.addTiddler(entry("00000001", { note: "a thought to self" }));
    wiki.addTiddler(entry("00000002", { to: "github.com/amorphous-dreams/Synthetic-Dream-Machine@develop", note: "wave: x" }));
    await settle();
    expect(wiki.store.get(shrineMsgTitle("vulcan-sprite-awakens", shrineOf("iris-sprite-awakens"), bare.title))?.["msg-from"]).toBe(shrineOf("iris-sprite-awakens"));
    expect([...wiki.store.keys()].filter((t) => t.includes("/msg/hear/"))).toHaveLength(1);
    expect(msgWireOf(`${STREAM_STAGE}iris-sprite-awakens`, { stream: "iris-sprite-awakens", to: "vulcan-sprite-awakens" })).toBeNull();
    expect(msgWireOf("lar:///elsewhere/x", { stream: "iris-sprite-awakens", to: "vulcan-sprite-awakens" })).toBeNull();
  });

  test("RED WITHOUT: an island holding no triad grant delivers no msg, and no router graph or pointer is needed for one to land", async () => {
    const dark = boot("placement", false);
    dark.wiki.addTiddler(entry("0123abcd", { to: "vulcan-sprite-awakens", from: FROM, note: "x" }));
    await settle();
    expect(shrineMsgs(dark.wiki)).toHaveLength(0);
    const wiki = fakeWiki();
    standKilo(wiki as unknown as KiloTw5Wiki, { triad: () => true });
    wiki.addTiddler(entry("0123abcd", { to: "vulcan-sprite-awakens", from: FROM, note: "x" }));
    await settle();
    expect(shrineMsgs(wiki)).toHaveLength(1);
  });
});

describe("the wire pass: kilo delivers, the router keeps the graph", () => {
  test("the router seats its graph for the pass", () => {
    const { lares } = boot("wire");
    expect(lares["reactionGraph"]).toBe(getReactionGraph());
  });

  test("UNDER THE GRANT, a pointer naming no `wire`: a write to A lands one msg under B; the same head writes nothing", async () => {
    const { wiki } = boot("placement talos vulcan");
    wiki.addTiddler({ title: A, state: "lit" });
    await settle();
    expect(wiki.store.get(MSG)).toEqual({
      title: MSG, "msg-from": A, "msg-to": B, listenable: "Lit", subscribable: "Ring", "caused-by": sourceHead({ title: A, state: "lit" }),
    });
    wiki.store.delete(MSG);
    wiki.addTiddler({ title: A, state: "lit", modified: "20261216000000000" });
    await settle();
    // the msg was taken away by hand above, so the same head lays it again: the pass reads the target, never a memory of its own
    expect(wiki.store.has(MSG)).toBe(true);
    const before = wiki.store.get(MSG);
    wiki.addTiddler({ title: A, state: "lit", modified: "20261216000000001" });
    await settle();
    expect(wiki.store.get(MSG)).toBe(before);
  });

  test("no pointer at all: the grant alone delivers (the default wiki's shape)", async () => {
    const { wiki } = boot(null);
    wiki.addTiddler({ title: A, state: "lit" });
    await settle();
    expect(wiki.store.has(MSG)).toBe(true);
    expect(wiki.store.has("lar:///ha.ka.ba/lararium/kilo/wire-dark"), "no witness stands: no wire can stand dark").toBe(false);
  });

  test("RED WITHOUT: an island holding no triad grant delivers nothing, whatever its pointer names", async () => {
    const { wiki } = boot("placement wire", false);
    wiki.addTiddler({ title: A, state: "lit" });
    await settle();
    expect(wiki.store.has(MSG)).toBe(false);
    expect(wiki.fired).toContainEqual(expect.objectContaining({ uri: A, listenable: "Lit" }));
  });

  test("THE GRANT'S LENDING delivers what changed before it stood: the cap asks kilo's seat for every standing wire", async () => {
    const { wiki, lares } = boot(null, false);
    wiki.store.set(A, { title: A, state: "lit" });
    expect(wiki.store.has(MSG)).toBe(false);
    const $tw = { wiki, lares };
    const teardown = await hasTriad({ space: "default" }).onEa!({ tw5: { ready: true, $tw } } as never);
    expect(lares[TRIAD_GRANT]).toBe(true);
    expect(lares["space"]).toBe("default");
    expect(wiki.store.get(MSG)?.["caused-by"]).toBe(sourceHead({ title: A, state: "lit" }));
    (teardown as () => void)();
    expect(lares[TRIAD_GRANT]).toBeUndefined();
  });
});

const URI = "lar:///t/x";
const CARRIER_TYPE = "text/memetic-wikitext+tiddlywiki";
const meme = (slots: readonly string[]): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/x"\n\`\`\`\n\n` +
  slots.map((s) => `<<~ ahu slot=\`#/${s}\`>>\n\n! ${s}\n\n<<~/ahu>>\n`).join("\n") +
  `\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

describe("the grade pass routes; the grading hand grades", () => {
  test("composedRootOf reads slot children alone (never a msg, never a root)", () => {
    expect(composedRootOf(`${URI}#/a`)).toBe(URI);
    expect(composedRootOf(URI)).toBeNull();
    expect(composedRootOf(gradeMsgTitle(URI))).toBeNull();
  });

  test("the pass lays one msg per moved root, only where it lacks; a moved child moves the head", () => {
    const store = new Map<string, Record<string, string>>([[URI, { title: URI }], [`${URI}#/a`, { title: `${URI}#/a`, text: "! a" }]]);
    const w = { get: (t: string) => store.get(t), put: (f: Record<string, string>) => { store.set(f["title"]!, { ...f }); }, titles: (p: string) => [...store.keys()].filter((t) => t.startsWith(p)).sort() };
    expect(gradePass(w, [`${URI}#/a`, `${URI}#/a`])).toEqual([gradeMsgTitle(URI)]);
    const msg = store.get(gradeMsgTitle(URI))!;
    expect(msg).toMatchObject({ "msg-to": URI, "msg-from": GRADE_FROM, listenable: "composed-root-moved", subscribable: "grade", child: `${URI}#/a` });
    expect(gradePass(w, [`${URI}#/a`]), "the same head: nothing written").toEqual([]);
    store.set(`${URI}#/a`, { title: `${URI}#/a`, text: "! a moved" });
    expect(gradePass(w, [`${URI}#/a`])).toEqual([gradeMsgTitle(URI)]);
    expect(store.get(gradeMsgTitle(URI))!["caused-by"]).not.toBe(msg["caused-by"]);
    expect(gradePass(w, ["lar:///t/orphan#/a"]), "no root above the child: nothing").toEqual([]);
  });

  describe("end to end: kilo routes, the hand grades and raises the one rail", () => {
    let wiki: ReturnType<typeof fakeWiki>;
    let hand: { idle(): Promise<void> };
    const alert = memeAlertTitle(URI);
    const arm = (passes: string) => {
      wiki = fakeWiki();
      (globalThis as Record<string, unknown>)["$tw"] = { wiki };
      wiki.store.set(KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes });
      standKilo(wiki as unknown as KiloTw5Wiki);
      hand = armGradeHand(wiki as never, wikiMemeSink(wiki as never));
    };
    const settleAll = async () => { await settle(); await hand.idle(); await settle(); };

    beforeEach(() => { arm("grade"); });

    test("an unclosed ahu in a child raises the rail naming the child; fixing it clears the rail", async () => {
      await placeMeme({ uri: URI, text: meme(["a"]) }, wikiMemeSink(wiki as never));
      await settleAll();
      expect(wiki.store.has(alert)).toBe(false);
      wiki.addTiddler({ ...wiki.store.get(`${URI}#/a`)!, text: "! a\n\n<<~ ahu slot=`#/a/z`>>\n\nno closer\n" });
      await settleAll();
      expect(wiki.store.has(gradeMsgTitle(URI))).toBe(true);
      expect(wiki.store.get(alert)?.["codes"]).toContain("ahu-unbalanced-open");
      expect(wiki.store.get(alert)?.["child"]).toBe(`${URI}#/a`);
      expect(String((wiki.store.get(`${URI}#/a`) as TiddlerFields)["text"]), "the hand surfaces, never fences").toContain("no closer");
      wiki.addTiddler({ ...wiki.store.get(`${URI}#/a`)!, type: CARRIER_TYPE, text: "! a CLEAN" });
      await settleAll();
      expect(wiki.store.has(alert)).toBe(false);
    });

    test("RED WITHOUT: a pointer naming no `grade` lays no msg, and the hand raises nothing", async () => {
      arm("placement proposals");
      await placeMeme({ uri: URI, text: meme(["a"]) }, wikiMemeSink(wiki as never));
      wiki.addTiddler({ ...wiki.store.get(`${URI}#/a`)!, text: "! a\n\n<<~ ahu slot=`#/a/z`>>\n\nno closer\n" });
      await settleAll();
      expect(wiki.store.has(gradeMsgTitle(URI))).toBe(false);
      expect(wiki.store.has(alert)).toBe(false);
    });
  });
});
