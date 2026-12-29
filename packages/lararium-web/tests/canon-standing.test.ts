/**
 * canon-standing — the canon a page stands on and what waits beside it, over a small stand-in for the page's engine
 * (`src/page/canon-standing.ts`). The vessel's `status.canon` lands as `$:/temp/lares/canon/standing`; ONE alert stands only
 * while an offer does, keyed by a floor's whole CID; `tm-lares-take-canon` takes the canon at the vessel and the waiting build
 * together, and a build moves alone only beside a peer on this vessel's own floor.
 *
 * THE KEEPER'S FLOOR (KF): the page keeps the floor its vessel mounts next and names it to its keeper with each door. These run the
 * real keeper worker module and the real gate (`gateRoots`) over an in-memory custody record; the session itself stays a stand-in.
 */
import { afterEach, expect, test, vi } from "vitest";
import { ACCEPT_RELEASE_MESSAGE, CANON_BACK_MESSAGE, CANON_PLUGINS_WAITING_PREFIX, CANON_STANDING_TITLE, CANON_WAITING_ALERT_PREFIX, RELEASE_WAITING_ALERT_PREFIX, TAKE_CANON_MESSAGE, dressAsk, keepAnsweredFloor, keepMountedFloor, makeCanonStanding, nextMountOf, offerOf, readMountedFloor, type WaitingBuild } from "../src/page/canon-standing.js";

type Fields = Record<string, unknown>;
const OLD = "a".repeat(64), NEW = "b".repeat(64), ENGINE = "c".repeat(64), BUILD = "d".repeat(64);
const PEER = "https://hearth.example";
const waits = { floor: OLD, engine: ENGINE, waiting: NEW as string | null, peer: NEW as string | null, left: null as string | null, taken: null as string | null };
const level = { ...waits, waiting: null, peer: OLD };

function rig(opts: { answer?: () => Promise<unknown>; build?: { verified: boolean }; back?: () => Promise<unknown>; release?: () => Promise<unknown>; accept?: () => Promise<unknown> } = {}) {
  const store = new Map<string, Fields>();
  const listeners = new Map<string, (event: { param?: string }) => boolean>();
  const did: string[] = [];
  const engine = {
    Tiddler: class { fields: Fields; constructor(fields: Fields) { this.fields = fields; } },
    wiki: {
      addTiddler: (tiddler: unknown) => { const f = (tiddler as { fields: Fields }).fields; store.set(String(f["title"]), f); },
      deleteTiddler: (title: string) => { store.delete(title); },
    },
    rootWidget: { addEventListener: (type: string, listener: (event: { param?: string }) => boolean) => { listeners.set(type, listener); } },
  };
  const build: WaitingBuild | null = opts.build ? { build: BUILD, verified: opts.build.verified, take: () => { did.push("build"); } } : null;
  const canon = makeCanonStanding(() => { did.push("canon"); return (opts.answer ?? (async () => ({ ok: true, floor: NEW, moved: true })))(); },
    { build: () => build, reload: () => { did.push("reload"); }, peer: PEER, ...(opts.release ? { release: opts.release } : {}), ...(opts.accept ? { accept: () => { did.push("accept"); return opts.accept!(); } } : {}), back: () => { did.push("back"); return (opts.back ?? (async () => ({ ok: true, floor: OLD, leaves: NEW })))(); } });
  const status = (c: typeof waits) => canon.hear({ kind: "status", status: { canon: c } } as never);
  const alerts = () => [...store.keys()].filter((title) => title.startsWith(CANON_WAITING_ALERT_PREFIX));
  const alert = (key: string) => String(store.get(`${CANON_WAITING_ALERT_PREFIX}${key}`)?.["text"] ?? "");
  return { store, listeners, engine, canon, status, alerts, alert, did };
}

test("RED: a status heard before the engine stands lands once it seats; the standing tiddler carries floor, engine, waiting and peer whole", () => {
  const r = rig();
  r.status(waits);
  expect(r.store.size, "no engine yet, so nothing writes").toBe(0);
  r.canon.seat(r.engine);
  expect(r.store.get(CANON_STANDING_TITLE)).toMatchObject({ floor: OLD, engine: ENGINE, waiting: NEW, peer: NEW });
});

test("RED: a waiting floor raises ONE alert keyed by its whole CID, tagged as an alert, that transcludes the plugin record and carries the take button", () => {
  const r = rig();
  r.canon.seat(r.engine);
  r.status(waits);
  expect(r.alerts()).toEqual([`${CANON_WAITING_ALERT_PREFIX}${NEW}`]);
  expect(r.store.get(`${CANON_WAITING_ALERT_PREFIX}${NEW}`)!["tags"]).toEqual(["$:/tags/Alert"]);
  expect(r.alert(NEW)).toContain(`{{${CANON_PLUGINS_WAITING_PREFIX}${NEW}}}`);
  expect(r.alert(NEW)).toContain(`message="${TAKE_CANON_MESSAGE}" param="${NEW}"`);
  expect(r.alert(NEW)).toContain("the next boot");
  expect(r.did, "showing the offer takes nothing").toEqual([]);
});

test("CONTROL: a vessel that stands on the offered floor raises no alert, and a floor that stops waiting clears its alert", () => {
  const r = rig();
  r.canon.seat(r.engine);
  r.status(level);
  expect(r.alerts()).toEqual([]);
  expect(r.store.get(CANON_STANDING_TITLE)).toMatchObject({ floor: OLD, waiting: "" });
  r.status(waits);
  r.status({ ...waits, floor: NEW, waiting: null });
  expect(r.alerts()).toEqual([]);
});

test("RED: canon alone: the press takes, then boots the page again through its reload door, as the button's words say; this boot mounts nothing", async () => {
  const r = rig();
  r.canon.seat(r.engine);
  r.status(waits);
  expect(r.listeners.get(TAKE_CANON_MESSAGE)!({ param: NEW })).toBe(true);
  await r.canon.press(NEW);
  expect(r.did).toContain("canon");
  expect(r.did.at(-1), "the reload follows the take").toBe("reload");
  expect(r.did.indexOf("canon")).toBeLessThan(r.did.indexOf("reload"));
  expect(r.alert(NEW)).toContain("Taken.");
  expect(r.store.get(CANON_STANDING_TITLE), "the take mounts nothing now").toMatchObject({ floor: OLD, taken: NEW });
});

test("RED: canon and a verified build wait: one press takes the canon, then the build, then boots the page again, in that order", async () => {
  const r = rig({ build: { verified: true } });
  r.canon.seat(r.engine);
  r.status(waits);
  expect(r.alert(NEW)).toContain("the same press takes it");
  await r.canon.press(NEW);
  expect(r.did).toEqual(["canon", "build", "reload"]);
});

test("RED: a refused canon take holds the build back: code never moves past a canon that stayed", async () => {
  const r = rig({ build: { verified: true }, answer: async () => ({ ok: false, refusal: "canon-none-waiting", detail: "no floor waits" }) });
  r.canon.seat(r.engine);
  r.status(waits);
  await r.canon.press(NEW);
  expect(r.did).toEqual(["canon"]);
  expect(r.alert(NEW)).toContain("canon-none-waiting");
  expect(r.alert(NEW)).toContain("The waiting build stays too.");
});

test("RED: what moves alone: an unverified build stays; a lone build moves only beside a peer on this vessel's own floor", async () => {
  const build = (verified: boolean): WaitingBuild => ({ build: BUILD, verified, take: () => {} });
  expect(offerOf(waits, build(false))).toMatchObject({ key: NEW, canon: NEW, build: null, heldBuild: "unverified" });
  expect(offerOf(level, build(true))).toMatchObject({ key: OLD, canon: null, build: { build: BUILD } });
  expect(offerOf(level, build(false)), "an unverified lone build offers nothing").toBeNull();
  expect(offerOf({ ...level, peer: null }, build(true)), "a peer whose floor does not read vouches for no engine").toBeNull();
  expect(offerOf({ ...level, peer: NEW }, build(true)), "a peer on another floor that does not wait whole here vouches for no engine").toBeNull();
  expect(offerOf(null, build(true)), "no canon reading, no offer").toBeNull();
  expect(offerOf(level, null)).toBeNull();
  const r = rig({ build: { verified: true } });
  r.canon.seat(r.engine);
  r.status(level);
  expect(r.alerts(), "the lone build's alert keys by the standing floor").toEqual([`${CANON_WAITING_ALERT_PREFIX}${OLD}`]);
  await r.canon.press(OLD);
  expect(r.did, "no canon take rides a lone build").toEqual(["build", "reload"]);
});

test("CONTROLS: a press naming another floor takes nothing; a thrown take says why and offers the press again", async () => {
  const stale = rig();
  stale.canon.seat(stale.engine);
  stale.status(waits);
  await stale.canon.press("e".repeat(64));
  expect(stale.did).toEqual([]);
  const thrown = rig({ answer: async () => { throw new Error("floor-vessel-unlit"); } });
  thrown.canon.seat(thrown.engine);
  thrown.status(waits);
  await thrown.canon.press();
  expect(thrown.alert(NEW)).toContain("floor-vessel-unlit");
  expect(thrown.alert(NEW)).toContain(`message="${TAKE_CANON_MESSAGE}"`);
});

test("RED: the alert names who offers it by origin, and says a hash proves the bytes whole, never whose they are", () => {
  const r = rig();
  r.canon.seat(r.engine);
  r.status(waits);
  expect(r.alert(NEW)).toContain(`offered by the seeding peer at <code>${PEER}</code>`);
  expect(r.alert(NEW)).toContain("it never proves whose they are");
  expect(r.store.get(`${CANON_WAITING_ALERT_PREFIX}${NEW}`)!["offers"]).toBe(PEER);
  expect(r.store.get(CANON_STANDING_TITLE)!["offers"]).toBe(PEER);
});

test("RED: a take names the floor it left; the standing tiddler then carries it as a field, and none where no take rests; its words hold no markup", async () => {
  const r = rig();
  r.canon.seat(r.engine);
  r.status(waits);
  expect(r.store.get(CANON_STANDING_TITLE), "no take, no go-back").toMatchObject({ left: "", "back-said": "" });
  await r.canon.press(NEW);
  const standing = r.store.get(CANON_STANDING_TITLE)!;
  expect(standing).toMatchObject({ floor: OLD, taken: NEW, left: OLD, waiting: "" });
  // The core draws every `$:/temp/` page as code, so a mark in its words would read raw.
  expect(String(standing["text"])).not.toMatch(/[<>]|''/);
});

test("RED: go-back from a take pressed this boot undoes it, and the offer waits again; from a mounted take the next boot returns to the floor it left", async () => {
  const pending = rig();
  pending.canon.seat(pending.engine);
  pending.status(waits);
  await pending.canon.press(NEW);
  expect(pending.listeners.has(CANON_BACK_MESSAGE)).toBe(true);
  await pending.canon.back();
  expect(pending.did).toEqual(["canon", "reload", "back"]);
  expect(pending.store.get(CANON_STANDING_TITLE)).toMatchObject({ floor: OLD, taken: "", left: "", waiting: NEW });
  expect(pending.alerts(), "the offer stands again").toEqual([`${CANON_WAITING_ALERT_PREFIX}${NEW}`]);
  expect(pending.alert(NEW)).toContain(`message="${TAKE_CANON_MESSAGE}"`);

  const mounted = rig();
  mounted.canon.seat(mounted.engine);
  mounted.status({ ...waits, floor: NEW, waiting: null, left: OLD });
  await mounted.canon.back();
  expect(mounted.store.get(CANON_STANDING_TITLE)).toMatchObject({ floor: NEW, taken: OLD, left: "" });
  expect(mounted.store.get(CANON_STANDING_TITLE)!["back-said"]).toBe(`Going back: floor ${OLD.slice(0, 12)}… stands at the next boot.`);
});

test("CONTROLS: a refused go-back says its refusal and keeps the take; no take, no go-back call", async () => {
  const refused = rig({ back: async () => ({ ok: false, refusal: "canon-left-floor-absent", detail: "the floor this vessel left rests nowhere here" }) });
  refused.canon.seat(refused.engine);
  refused.status({ ...waits, floor: NEW, waiting: null, left: OLD });
  await refused.canon.back();
  expect(refused.store.get(CANON_STANDING_TITLE)).toMatchObject({ floor: NEW, left: OLD });
  expect(refused.store.get(CANON_STANDING_TITLE)!["back-said"]).toBe("The go-back stopped (canon-left-floor-absent): the floor this vessel left rests nowhere here");
  const none = rig();
  none.canon.seat(none.engine);
  none.status(waits);
  await none.canon.back();
  expect(none.did).toEqual([]);
});

test("CONTROL: a take the vessel refuses, or one that throws, boots nothing again", async () => {
  const refused = rig({ answer: async () => ({ ok: false, refusal: "canon-none-waiting", detail: "no floor waits" }) });
  refused.canon.seat(refused.engine);
  refused.status(waits);
  await refused.canon.press(NEW);
  expect(refused.did).not.toContain("reload");
  const thrown = rig({ answer: async () => { throw new Error("the vessel went away"); } });
  thrown.canon.seat(thrown.engine);
  thrown.status(waits);
  await thrown.canon.press(NEW);
  expect(thrown.did).not.toContain("reload");
  expect(thrown.alert(NEW)).toContain("The take stopped");
});

test("RED: an offer claims no order between floors: another canon waits, and the floor this page left says so by name", () => {
  const r = rig({ build: { verified: true } });
  r.canon.seat(r.engine);
  r.status(waits);
  expect(r.alert(NEW)).toContain("''Another canon waits.''");
  const other = r.alert(NEW);
  // The vessel stands on NEW, and its peer offers the floor the take left.
  r.status({ ...waits, floor: NEW, waiting: OLD, peer: OLD, left: OLD });
  expect(r.alert(OLD)).toContain("''The canon this page left waits.''");
  // CONTROL: a third floor reads as another one, though a left floor stands.
  r.status({ ...waits, floor: NEW, waiting: "e".repeat(64), peer: "e".repeat(64), left: OLD });
  expect(r.alert("e".repeat(64))).toContain("''Another canon waits.''");
  r.status({ ...level, peer: OLD });
  for (const text of [other, r.alert(OLD)]) expect(text).not.toMatch(/newer|older|newest|latest/i);
});

test("RED: a refusal says its code once, read off the refusal's own code; words with no code pass as they stand", async () => {
  const refusal = (code: string | undefined, message: string) => async () => { throw Object.assign(new Error(message), { refusal: code }); };
  const said = async (answer: () => Promise<unknown>): Promise<string> => {
    const r = rig({ answer });
    r.canon.seat(r.engine); r.status(waits); await r.canon.press(NEW);
    return r.alert(NEW).split("\n")[0]!;
  };
  const words = "that passphrase opens no custody this browser holds; the act did not run";
  expect(await said(refusal("no-slot-opens", `no-slot-opens: no-slot-opens: ${words}`))).toBe(`The take stopped (no-slot-opens): ${words}`);
  expect(await said(refusal("no-slot-opens", "no-slot-opens: no-slot-opens"))).toBe("The take stopped (no-slot-opens).");
  expect(await said(refusal(undefined, "odd: odd: words"))).toBe("The take stopped: odd: odd: words");
  expect(await said(async () => ({ ok: false, refusal: "canon-none-waiting", detail: "no floor waits" }))).toBe("The take stopped (canon-none-waiting): no floor waits");
  const back = rig({ back: refusal("hand-declined", "hand-declined: the person declined floor accept; nothing ran") });
  back.canon.seat(back.engine);
  back.status({ ...waits, floor: NEW, waiting: null, left: OLD });
  await back.canon.back();
  expect(back.store.get(CANON_STANDING_TITLE)!["back-said"]).toBe("The go-back stopped (hand-declined): the person declined floor accept; nothing ran");
});

/** The few DOM words `dressAsk` speaks, over plain nodes: this file runs in Node too. */
interface Node0 { className: string; dataset: Record<string, string>; style: { zIndex?: string }; kids: Node0[]; parent: Node0 | null; prepend(kid: Node0): void }
const node0 = (className = "", askId?: string): Node0 => ({
  className, dataset: askId ? { askId } : {}, style: {}, kids: [], parent: null,
  prepend(kid) { if (kid.parent) kid.parent.kids = kid.parent.kids.filter((k) => k !== kid); kid.parent = this; this.kids.unshift(kid); },
});

test("RED: an ask over a standing page wears the alert's own dress on a rail of its own, above the offer; a second ask joins that rail", () => {
  const body = node0(), offers = node0("tc-alerts");
  body.prepend(offers);
  const all = (at: Node0): Node0[] => at.kids.flatMap((k) => [k, ...all(k)]);
  const select = (selector: string): Node0[] => all(body).filter((n) => n.className.split(" ").includes(selector.slice(1)));
  const doc = { body, createElement: () => node0(), querySelector: (s: string) => select(s)[0] ?? null, querySelectorAll: select } as unknown as Document;
  const first = node0("ceremony-ask", "one"), second = node0("ceremony-ask", "two");
  body.prepend(first);
  dressAsk(doc, "one");
  expect(first.className).toBe("ceremony-ask tc-alert");
  const rail = first.parent!;
  expect(rail.className.split(" ")).toContain("tc-alerts");
  expect(Number(rail.style.zIndex), "the theme lays the page's alerts at 20000").toBeGreaterThan(20000);
  expect(offers.kids, "the engine draws its own alert rail; no foreign node enters it").toEqual([]);
  body.prepend(second);
  dressAsk(doc, "two");
  expect(rail.kids, "the latest ask reads first").toEqual([second, first]);
  dressAsk(doc, "gone");
  expect(select(".lar-ask-rail").length).toBe(1);
});

// ── the floor the keeper gates by ───────────────────────────────────────────────────────────────────

const custody = vi.hoisted(() => new Map<string, Uint8Array>());
vi.mock("../../lararium-browser/src/browser-custody.js", () => ({
  readKeystoreRecord: async (idb: string, name: string) => custody.get(`${idb}/${name}`),
  writeKeystoreRecord: async (idb: string, name: string, bytes: Uint8Array) => { custody.set(`${idb}/${name}`, bytes); },
}));
afterEach(() => { vi.unstubAllGlobals(); vi.doUnmock("@lararium/browser/keeper"); vi.resetModules(); custody.clear(); });

const storage = () => {
  const kept = new Map<string, string>();
  return () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } });
};

/** One page load: the keeper worker's own module over an origin whose seed names `served`, and one vessel door naming `mounted`.
 *  Answers the gate's reading for that door: its act where a session opens, its refusal's code where none does. */
async function pageLoad(at: { readonly served: string | null; readonly mounted: string | null; readonly closure?: boolean; readonly late?: boolean }): Promise<string> {
  vi.resetModules();
  const { gateRoots } = await import("../../lararium-browser/src/browser-keeper-admit.js");
  let answer!: (reading: string) => void;
  const read = new Promise<string>((resolve) => { answer = resolve; });
  vi.doMock("@lararium/browser/keeper", () => ({
    standBrowserKeeper: () => ({ serve: (_port: unknown, roots: Parameters<typeof gateRoots>[1]) => { void gateRoots("place", roots).then((g) => answer(g.ok ? `opened:${g.act}` : g.reading)); } }),
  }));
  let hear!: (event: unknown) => void;
  let bundleSaid!: () => void;
  const bundle = new Promise<void>((resolve) => { bundleSaid = resolve; });
  vi.stubGlobal("self", { location: { origin: PEER }, postMessage: () => { bundleSaid(); }, addEventListener: (type: string, listener: (event: unknown) => void) => { if (type === "message") hear = listener; } });
  const file = new TextEncoder().encode("code");
  const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", file))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const seed = { tiddlers: at.served === null ? {} : { "lar:///ha.ka.ba/bags/floor/genesis-cid-floor": { tiddler: { cid: at.served } } } };
  vi.stubGlobal("fetch", async (url: string) => url.endsWith("/bundle-closure.json")
    ? (at.closure === false ? new Response("gone", { status: 404 }) : new Response(JSON.stringify({ schema: "lararium-bundle-closure", files: [{ path: "/a.js", sha256 }] })))
    : url.endsWith("/a.js") ? new Response(file) : new Response(JSON.stringify(seed)));
  await import("../src/workers/keeper.worker.js");
  if (at.late) { await bundle; await vi.dynamicImportSettled(); }
  hear({ data: { t: "vessel", mounted: at.mounted }, ports: [{ close: () => { answer("closed"); } }] });
  return read;
}

test("KF1 RED: a faced page on its mounted floor opens its keeper session while the origin serves a newer floor", async () => {
  expect(await pageLoad({ served: OLD, mounted: null }), "the first arrival founds on the seed's floor").toBe("opened:founding");
  expect(await pageLoad({ served: NEW, mounted: OLD }), "a door that waited on the keeper's chain").toBe("opened:founding");
  expect(await pageLoad({ served: NEW, mounted: OLD, late: true }), "a door that arrives after it").toBe("opened:founding");
  expect(await pageLoad({ served: null, mounted: OLD }), "a peer that serves no floor").toBe("opened:founding");
});

test("KF2 CONTROL: a mounted floor nobody admitted refuses by code, whatever floor the origin serves", async () => {
  expect(await pageLoad({ served: OLD, mounted: OLD })).toBe("opened:founding");
  expect(await pageLoad({ served: NEW, mounted: NEW })).toBe("pulama-floor-unadmitted");
  expect(await pageLoad({ served: OLD, mounted: NEW }), "an admitted offer lends the mounted floor nothing").toBe("pulama-floor-unadmitted");
  expect(await pageLoad({ served: NEW, mounted: null }), "a page that kept no floor stands by the served one").toBe("pulama-floor-unadmitted");
});

test("KF3 CONTROL: the founding admits the mounted floor and never the offer; the image gates first; no floor at all refuses", async () => {
  expect(await pageLoad({ served: OLD, mounted: OLD, closure: false })).toBe("pulama-image-unverified");
  expect(await pageLoad({ served: null, mounted: null })).toBe("pulama-floor-unverified");
  expect(await pageLoad({ served: NEW, mounted: OLD })).toBe("opened:founding");
  expect(JSON.parse(new TextDecoder().decode(custody.get("place/admitted-roots"))).floors).toEqual([{ nexus: null, manifest: OLD, act: "founding" }]);
});

test("KF4 RED: the page keeps the floor its vessel mounts next: the standing floor, a take's or a go-back's answer, never an offer", () => {
  const at = storage();
  expect(readMountedFloor(at), "a first arrival names none").toBeNull();
  keepMountedFloor(at, nextMountOf(waits));
  expect(readMountedFloor(at), "a waiting floor moves nothing").toBe(OLD);
  expect(keepAnsweredFloor(at, { ok: false, refusal: "canon-none-waiting", floor: NEW })).toMatchObject({ ok: false });
  expect(readMountedFloor(at), "a refused take moves nothing").toBe(OLD);
  keepAnsweredFloor(at, { ok: true, floor: NEW });
  expect(readMountedFloor(at), "a take names the next boot's floor").toBe(NEW);
  keepMountedFloor(at, nextMountOf({ floor: OLD, left: OLD, taken: NEW }));
  expect(readMountedFloor(at), "another tab's status keeps the pending take").toBe(NEW);
  expect(nextMountOf({ floor: BUILD, left: OLD, taken: NEW }), "a Nexus accept that outranks the take stands").toBe(BUILD);
  keepAnsweredFloor(at, { ok: true, floor: OLD });
  expect(readMountedFloor(at), "a go-back names the floor it returns to").toBe(OLD);
  for (const torn of [null, undefined, "", "not-a-cid", 7]) keepMountedFloor(at, torn);
  expect(readMountedFloor(at)).toBe(OLD);
  const withheld = (): never => { throw new DOMException("denied", "SecurityError"); };
  keepMountedFloor(withheld, NEW);
  expect(readMountedFloor(withheld)).toBeNull();
});

const NEXUS = "e".repeat(64), RELEASE = "f".repeat(64), RELEASED = "9".repeat(64);
const board = { ok: true, nexus: NEXUS, newest: RELEASE as string | null, fastForward: true, descends: true as boolean | null, fork: null as string[] | null };
const releases = (r: ReturnType<typeof rig>) => [...r.store.keys()].filter((title) => title.startsWith(RELEASE_WAITING_ALERT_PREFIX));
const words = (r: ReturnType<typeof rig>) => String(r.store.get(`${RELEASE_WAITING_ALERT_PREFIX}${RELEASE}`)?.["text"] ?? "");

test("RED: a release of the person's own Nexus raises one notice, and the serving device's offer waits behind it; the notice says no way back stands", async () => {
  const r = rig({ release: async () => board, accept: async () => ({ ok: true, moved: true, pin: { manifest: RELEASED } }) });
  r.canon.seat(r.engine);
  r.status(waits);
  await vi.waitFor(() => expect(releases(r)).toEqual([`${RELEASE_WAITING_ALERT_PREFIX}${RELEASE}`]));
  expect(r.alerts(), "one notice at a time").toEqual([]);
  expect(words(r)).toContain(`message="${ACCEPT_RELEASE_MESSAGE}" param="${RELEASE}"`);
  expect(words(r)).toContain("forward only");
  expect(r.store.get(CANON_STANDING_TITLE)).toMatchObject({ release: RELEASE, "release-stop": "", waiting: NEW });
  expect(r.did, "showing it accepts nothing").toEqual([]);

  await r.canon.accept("another release");
  expect(r.did, "a press for a release that waits no more accepts nothing").toEqual([]);
  await r.canon.accept(RELEASE);
  expect(r.did, "the accept alone runs: no take, and the page stays up").toEqual(["accept"]);
  expect(words(r)).toContain("Accepted.");
  expect(r.store.get(CANON_STANDING_TITLE)).toMatchObject({ floor: RELEASED, release: "" });
});

test("RED: an accept the person declined leaves the release waiting, says why, and offers it again", async () => {
  const r = rig({ release: async () => board, accept: async () => { throw Object.assign(new Error("the person declined floor accept"), { refusal: "hand-declined" }); } });
  r.canon.seat(r.engine);
  r.status(level);
  await vi.waitFor(() => expect(releases(r)).toHaveLength(1));
  await r.canon.accept(RELEASE);
  expect(words(r)).toContain("The accept stopped (hand-declined)");
  expect(words(r)).toContain("Try the accept again");
  expect(r.store.get(CANON_STANDING_TITLE)).toMatchObject({ floor: OLD, release: RELEASE });
});

test("CONTROL: no Nexus, a silent board, or a release already accepted raises no notice, and the serving device's offer stands as before; a fork says why nothing can be pressed", async () => {
  const read = async (release: () => Promise<unknown>) => {
    const r = rig({ release, accept: async () => ({ ok: true }) });
    r.canon.seat(r.engine);
    r.status(waits);
    await new Promise((done) => setImmediate(done));
    return { notices: releases(r), offers: r.alerts().length, stop: String(r.store.get(CANON_STANDING_TITLE)?.["release-stop"]) };
  };
  expect(await read(async () => ({ ok: false, refusal: "floor-no-nexus" }))).toEqual({ notices: [], offers: 1, stop: "" });
  expect(await read(async () => { throw new Error("the porch answers nothing"); })).toEqual({ notices: [], offers: 1, stop: "" });
  expect(await read(async () => ({ ...board, fastForward: false }))).toEqual({ notices: [], offers: 1, stop: "" });
  const forked = await read(async () => ({ ...board, newest: null, fastForward: false, fork: [RELEASE, RELEASED] }));
  expect(forked).toMatchObject({ notices: [], offers: 1 });
  expect(forked.stop).toContain("side by side");
});
