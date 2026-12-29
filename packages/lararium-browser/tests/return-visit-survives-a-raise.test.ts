/**
 * A BOOTED BROWSER VESSEL HEARS A NEWER CANON AS AN OFFER (lar:///ha.ka.ba/kina/a-returning-page-stops-on-yesterdays-canon). Seen
 * once live: a browser that held an earlier floor woke again after its seeding peer raised a new genesis and stopped on "floor
 * mount refused (floor-envelope-pending) … rests in no CAS this shore reaches".
 *
 * The road, without a browser: the founding record names yesterday's floor; the store holds that floor short of one boot-needed
 * body; the seeding peer serves today's canon alone and answers every other CID with its closed 404. REDS:
 *   · once the seed's files rest whole its floor stands OFFERED, and this boot mounts nothing new;
 *   · the person's take records the floor with the engine its seed names, and the NEXT boot mounts it whole, serving that engine,
 *     with no ask for yesterday's body;
 *   · a taken floor keeps its own engine with no seed in reach.
 * CONTROLS: the founding record's floor refuses by the fault the walk showed; a boot whose fill never ran offers nothing; an
 * accept still decides its recipe; a seed naming the floor this boot stands on, or none, offers nothing; each outcome says one line.
 * UNRUN AT WRITING (the box held load): written red-first by reading.
 */
import { describe, expect, test } from "vitest";
import { cutFloor, floorCutMembers, GENESIS_FLOOR_TIDDLER, resolveFloor } from "@lararium/mesh/floor-manifest";
import { browserCidShore } from "../src/browser-cid-shore.js";
import { browserSeedFollow, canonStandingOf, canonTakenTitle, leaveTakenCanon, readCanonTaken, seedEngineOf, seedFloorCidOf, takeOfferedCanon } from "../src/browser-seed-follow.js";
import { ENGINE_CORE_ID, type LarDoc } from "@lararium/mesh/base-doc";
import { GENESIS_CID_ENGINE_TIDDLER, computeEngineCid } from "@lararium/mesh/genesis-doc";
import { seedCoreOf } from "@lararium/mesh/engine-serving";

const ORIGIN = "https://hearth.example";
const WELCOME = "$:/t/welcome";

/** One day's floor: a boot-needed welcome record beside an ordinary one. */
function floorOf(words: string) {
  const cut = cutFloor({ engine: "engine", plugins: "f".repeat(64), bags: {
    ledger: { "lar:///t/ledger": { tiddler: { title: "lar:///t/ledger", text: "ledger" } } },
    lararium: { [WELCOME]: { tiddler: { title: WELCOME, text: words } }, "lar:///t/notes": { tiddler: { title: "lar:///t/notes", text: `notes ${words}` } } },
  } } as unknown as Parameters<typeof cutFloor>[0]);
  const { mount, envelopes } = floorCutMembers(cut);
  const index = JSON.parse(new TextDecoder().decode(cut.bags["lararium"]!.index.bytes)) as { readonly records: Record<string, { readonly cid: string }> };
  const welcome = index.records[WELCOME]!.cid;
  return { cid: cut.manifestCid, mount, envelopes, welcome, seed: { tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: cut.manifestCid } } } } };
}

/** A page that first came yesterday, broke off short of the welcome body, and returns after the raise to a whole fill of today's seed. */
function returnVisit() {
  const yesterday = floorOf("yesterday"), today = floorOf("today");
  const store = new Map<string, Uint8Array>();
  for (const m of [...yesterday.mount, ...yesterday.envelopes]) if (m.cid !== yesterday.welcome) store.set(m.cid, m.bytes);
  for (const m of [...today.mount, ...today.envelopes]) store.set(m.cid, m.bytes);
  // THE HOUSE'S CLOSED DOOR: today's canon by CID, one 404 for every other ask.
  const serves = new Map([...today.mount, ...today.envelopes].map((m) => [m.cid, m.bytes]));
  const refused: string[] = [];
  const fetchFn = (async (input: RequestInfo | URL) => {
    const cid = String(input).split("/").at(-1)!;
    const bytes = serves.get(cid);
    if (!bytes) { refused.push(cid); return new Response("closed", { status: 404 }); }
    return new Response(new Uint8Array(bytes));
  }) as typeof fetch;
  const shore = browserCidShore({ readLocal: async (cid) => store.get(cid) ?? null, land: async (cid, bytes) => { store.set(cid, bytes); }, origin: ORIGIN, fetchFn });
  return { yesterday, today, shore, refused };
}

describe("a return visit survives a raise", () => {
  test("CONTROL: the founding record's floor refuses on the one body the store lacks, as the fault was seen", async () => {
    const v = returnVisit();
    const mounted = await resolveFloor(v.yesterday.cid, v.shore);
    expect(mounted).toMatchObject({ refusal: "floor-envelope-pending", reason: expect.stringContaining(`1 of 2 envelopes rest in no CAS this shore reaches; the first: ${v.yesterday.welcome} (${WELCOME})`) });
    expect(v.refused).toEqual([v.yesterday.welcome]);
  });

  /** A place's daemon document as the take needs it: a plain doc and its change door. */
  const home = () => { const doc = { tiddlers: {} } as unknown as LarDoc; return { doc, home: { doc: () => doc, change: (fn: (draft: LarDoc) => void) => fn(doc) } }; };
  /** Two vessels of one person: each keys its take by its own verifying key. */
  const ME = "1".repeat(64), OTHER = "2".repeat(64);
  const rests = async () => true;
  /** A seed with an engine of its own: a core blob entry and the witness its sha folds to. */
  const withEngine = (seed: { tiddlers: Record<string, unknown> }) => {
    const core = "e".repeat(64);
    return { blobs: { [ENGINE_CORE_ID]: { id: ENGINE_CORE_ID, sha256: core, mimeType: "application/javascript" } },
      tiddlers: { ...seed.tiddlers, [GENESIS_CID_ENGINE_TIDDLER]: { tiddler: { cid: computeEngineCid(core) } } }, core };
  };

  test("RED: once the served seed's files rest whole its floor stands offered, and this boot mounts nothing new", () => {
    const v = returnVisit();
    const said: string[] = [];
    const follow = browserSeedFollow(v.today.seed, (line) => said.push(line));
    follow.took(null);
    expect(follow.heard(), "before the fill the seed's floor reads unheard").toBeNull();
    follow.stands(v.yesterday.cid);
    expect([follow.offered(), follow.heard()]).toEqual([v.today.cid, v.today.cid]);
    expect(follow.over(null), "an offer mounts nowhere").toBeNull();
    expect(canonStandingOf({ mounted: follow.over(null) ?? v.yesterday.cid, engine: null, offered: follow.offered(), heard: follow.heard() }))
      .toEqual({ floor: v.yesterday.cid, engine: null, waiting: v.today.cid, peer: v.today.cid, left: null, taken: null });
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("offered, never mounted");
    expect(said[0]).not.toMatch(/visit|the house serves/);
  });

  test("RED: the person's take records the floor with its engine, and the next boot mounts it whole and serves that engine", async () => {
    const v = returnVisit();
    const seed = withEngine(v.today.seed);
    const place = home();
    const first = browserSeedFollow(seed as never, () => {});
    first.took(readCanonTaken(place.doc, ME));
    first.stands(v.yesterday.cid);
    expect(await takeOfferedCanon(first, place.home, ME, v.yesterday.cid)).toEqual({ ok: true, floor: v.today.cid, left: v.yesterday.cid, moved: true, takes: "the next boot mounts it" });
    expect(first.over(null), "the take mounts nothing in the boot that took it").toBeNull();
    expect(await takeOfferedCanon(first, place.home, ME, v.yesterday.cid)).toMatchObject({ ok: true, moved: false });
    expect(Object.keys(place.doc.tiddlers)).toEqual([canonTakenTitle(ME)]);
    expect(readCanonTaken(place.doc, ME)).toEqual({ floor: v.today.cid, ...seedEngineOf(seed as never), left: v.yesterday.cid, prior: null });
    // THE NEXT BOOT, the same seed in reach.
    const next = browserSeedFollow(seed as never, () => {});
    next.took(readCanonTaken(place.doc, ME));
    next.stands(v.yesterday.cid);
    expect(next.offered(), "the taken floor waits nowhere").toBeNull();
    expect(canonStandingOf({ mounted: next.over(null), engine: seed.core, offered: next.offered(), heard: next.heard(), take: readCanonTaken(place.doc, ME) }))
      .toEqual({ floor: v.today.cid, engine: seed.core, waiting: null, peer: v.today.cid, left: v.yesterday.cid, taken: null });
    const mount = next.over(null) ?? v.yesterday.cid;
    expect(mount).toBe(v.today.cid);
    const mounted = await resolveFloor(mount, v.shore);
    expect(mounted).not.toHaveProperty("refusal");
    expect((mounted as Exclude<typeof mounted, { refusal: unknown }>).bags["lararium"]!.read(WELCOME)?.tiddler["text"]).toBe("today");
    expect(v.refused).toEqual([]);
    expect(seedCoreOf(next.servingSeed()), "the serving reads the taken floor's engine").toBe(seed.core);
  });

  test("RED: a taken floor keeps its own engine with no seed in reach, and against a seed that offers a third floor", async () => {
    const v = returnVisit();
    const seed = withEngine(v.today.seed);
    const place = home();
    const first = browserSeedFollow(seed as never, () => {});
    first.took(null);
    first.stands(v.yesterday.cid);
    await takeOfferedCanon(first, place.home, ME, v.yesterday.cid);
    const offline = browserSeedFollow(null, () => {});
    offline.took(readCanonTaken(place.doc, ME));
    expect(offline.over(null)).toBe(v.today.cid);
    expect(seedCoreOf(offline.servingSeed())).toBe(seed.core);
    const third = floorOf("tomorrow");
    const later = browserSeedFollow(third.seed, () => {});
    later.took(readCanonTaken(place.doc, ME));
    later.stands(v.yesterday.cid);
    expect([later.over(null), later.offered()]).toEqual([v.today.cid, third.cid]);
    expect(seedCoreOf(later.servingSeed()), "the offered third floor chooses no engine").toBe(seed.core);
  });

  test("CONTROLS: no fill offers nothing; an accept decides its recipe; nothing waiting refuses the take; each outcome says one line", async () => {
    const v = returnVisit();
    const said: string[] = [];
    const follow = browserSeedFollow(v.today.seed, (line) => said.push(line));
    follow.took(null);
    expect([follow.offered(), follow.over(null)]).toEqual([null, null]);
    expect(await takeOfferedCanon(follow, home().home, ME, v.yesterday.cid)).toMatchObject({ ok: false, refusal: "canon-none-waiting" });
    follow.stands(v.yesterday.cid);
    follow.stands(v.yesterday.cid);
    expect(said).toHaveLength(1);
    expect(await takeOfferedCanon(follow, null, ME, v.yesterday.cid)).toMatchObject({ ok: false, refusal: "canon-state-unread" });
    const accept = "a".repeat(64);
    expect([follow.over(accept), follow.over(null)]).toEqual([accept, null]);
    // EVERY OUTCOME SAYS ONE LINE OF ITS OWN: a seed naming the floor this boot stands on, and a seed naming none, each print once.
    const sameSaid: string[] = [], noneSaid: string[] = [];
    const same = browserSeedFollow(v.yesterday.seed, (line) => sameSaid.push(line));
    same.took(null);
    same.stands(v.yesterday.cid);
    same.stands(v.yesterday.cid);
    expect(same.offered()).toBeNull();
    expect(sameSaid).toHaveLength(1);
    expect(sameSaid[0]).toContain("nothing waits");
    const none = browserSeedFollow({ tiddlers: {} }, (line) => noneSaid.push(line));
    none.took(null);
    none.stands(v.yesterday.cid);
    expect(noneSaid).toHaveLength(1);
    expect(noneSaid[0]).toContain("names no floor");
    expect([none.offered(), seedFloorCidOf(null), seedFloorCidOf({ tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: "not-a-cid" } } } } as never)]).toEqual([null, null, null]);
    // A torn taken record reads as none.
    expect(readCanonTaken({ tiddlers: { [canonTakenTitle(ME)]: { tiddler: { title: canonTakenTitle(ME), text: "{not json" } } } } as never, ME)).toBeNull();
  });

  test("RED (1): a take belongs to one device: a second vessel sharing the daemon document reads no take, mounts nothing of it, and keeps its own", async () => {
    const v = returnVisit();
    const place = home();
    const mine = browserSeedFollow(v.today.seed, () => {});
    mine.took(null);
    mine.stands(v.yesterday.cid);
    await takeOfferedCanon(mine, place.home, ME, v.yesterday.cid);
    expect(readCanonTaken(place.doc, OTHER), "the other vessel reads only its own title").toBeNull();
    const other = browserSeedFollow(v.today.seed, () => {});
    other.took(readCanonTaken(place.doc, OTHER));
    other.stands(v.yesterday.cid);
    expect([other.over(null), other.offered()], "the other vessel still hears an offer and mounts nothing").toEqual([null, v.today.cid]);
    // A record copied under another vessel's title still names its first vessel, and reads as none there.
    (place.doc.tiddlers as Record<string, unknown>)[canonTakenTitle(OTHER)] = (place.doc.tiddlers as Record<string, unknown>)[canonTakenTitle(ME)];
    expect(readCanonTaken(place.doc, OTHER)).toBeNull();
    expect(readCanonTaken(place.doc, ME)?.floor).toBe(v.today.cid);
  });

  test("RED (2): a Nexus accept made after the take wins and says why; an accept that stood as the person took yields to the take; the serving follows the winner", async () => {
    const v = returnVisit();
    const seed = withEngine(v.today.seed);
    const pinBefore = "a".repeat(64), pinAfter = "b".repeat(64);
    const boot = async (left: string) => {
      const place = home();
      const first = browserSeedFollow(seed as never, () => {});
      first.took(null);
      first.stands(v.yesterday.cid);
      await takeOfferedCanon(first, place.home, ME, left);
      const said: string[] = [];
      const next = browserSeedFollow(seed as never, (line) => said.push(line));
      next.took(readCanonTaken(place.doc, ME));
      return { next, said };
    };
    // The page stood on a Nexus accept as the person took: the take came later, and stands.
    const earlier = await boot(pinBefore);
    expect(earlier.next.over(pinBefore)).toBe(v.today.cid);
    expect(earlier.said.join("\n")).toContain("the take reads as the later act");
    expect(seedCoreOf(earlier.next.servingSeed())).toBe(seed.core);
    // The page joined a Nexus and accepted after the take: the accept differs from the floor the take left, and wins.
    const later = await boot(v.yesterday.cid);
    expect(later.next.over(pinAfter)).toBe(pinAfter);
    expect(later.next.over(pinAfter)).toBe(pinAfter);
    expect(later.said.filter((line) => line.includes("stands over the taken floor")), "one line, said once").toHaveLength(1);
    expect(later.said.join("\n")).toContain("this accept came after it");
    expect(seedCoreOf(later.next.servingSeed()), "under a winning accept the serving reads the boot's seed, as before any take").toBe(seedCoreOf(seed as never));
    // An accept naming the taken floor itself says nothing: both name one floor.
    const agree = await boot(v.yesterday.cid);
    expect(agree.next.over(v.today.cid)).toBe(v.today.cid);
    expect(agree.said).toEqual([]);
  });

  test("RED (3): the take names the floor it left, and go-back returns the next boot to it; a second take keeps the first as its prior, engine included", async () => {
    const v = returnVisit();
    const seed = withEngine(v.today.seed);
    const place = home();
    expect(await leaveTakenCanon(place.home, ME, rests)).toMatchObject({ ok: false, refusal: "canon-none-taken" });
    const first = browserSeedFollow(seed as never, () => {});
    first.took(null);
    first.stands(v.yesterday.cid);
    await takeOfferedCanon(first, place.home, ME, v.yesterday.cid);
    // A second boot stands on today's floor and takes a third.
    const third = floorOf("tomorrow");
    const second = browserSeedFollow(third.seed, () => {});
    second.took(readCanonTaken(place.doc, ME));
    second.stands(v.yesterday.cid);
    expect(await takeOfferedCanon(second, place.home, ME, v.today.cid)).toMatchObject({ ok: true, floor: third.cid, left: v.today.cid });
    expect(readCanonTaken(place.doc, ME)).toMatchObject({ floor: third.cid, left: v.today.cid, prior: { floor: v.today.cid, ...seedEngineOf(seed as never) } });
    // GO BACK ONCE: the earlier take returns, with its own engine.
    expect(await leaveTakenCanon(place.home, ME, rests)).toEqual({ ok: true, floor: v.today.cid, leaves: third.cid, takes: "the next boot mounts it" });
    const back = browserSeedFollow(null, () => {});
    back.took(readCanonTaken(place.doc, ME));
    expect(back.over(null)).toBe(v.today.cid);
    expect(seedCoreOf(back.servingSeed())).toBe(seed.core);
    // GO BACK AGAIN: one take back and never a chain, so the returned take names no floor it left; it clears, and the record's floor decides.
    expect(await leaveTakenCanon(place.home, ME, rests)).toMatchObject({ ok: true, floor: null, leaves: v.today.cid });
    expect(readCanonTaken(place.doc, ME)).toBeNull();
    const cleared = browserSeedFollow(null, () => {});
    cleared.took(readCanonTaken(place.doc, ME));
    expect(cleared.over(null)).toBeNull();
  });

  test("CONTROL (3): a floor that left the store refuses the go-back by name, and the take stands", async () => {
    const v = returnVisit();
    const place = home();
    const first = browserSeedFollow(v.today.seed, () => {});
    first.took(null);
    first.stands(v.yesterday.cid);
    await takeOfferedCanon(first, place.home, ME, v.yesterday.cid);
    expect(await leaveTakenCanon(place.home, ME, async () => false)).toMatchObject({ ok: false, refusal: "canon-left-floor-absent" });
    expect(readCanonTaken(place.doc, ME)?.floor).toBe(v.today.cid);
    expect(await leaveTakenCanon(null, ME, rests)).toMatchObject({ ok: false, refusal: "canon-state-unread" });
  });
});
