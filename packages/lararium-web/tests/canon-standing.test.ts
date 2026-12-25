/**
 * canon-standing — the canon a page stands on and what waits beside it, over a small stand-in for the page's engine
 * (`src/page/canon-standing.ts`). The vessel's `status.canon` lands as `$:/temp/lares/canon/standing`; ONE alert stands only
 * while an offer does, keyed by a floor's whole CID; `tm-lares-take-canon` takes the canon at the vessel and the waiting build
 * together, and a build moves alone only beside a peer on this vessel's own floor.
 * UNRUN AT WRITING (the box held load): written red-first by reading.
 */
import { expect, test } from "vitest";
import { CANON_PLUGINS_WAITING_PREFIX, CANON_STANDING_TITLE, CANON_WAITING_ALERT_PREFIX, TAKE_CANON_MESSAGE, makeCanonStanding, offerOf, type WaitingBuild } from "../src/page/canon-standing.js";

type Fields = Record<string, unknown>;
const OLD = "a".repeat(64), NEW = "b".repeat(64), ENGINE = "c".repeat(64), BUILD = "d".repeat(64);
const waits = { floor: OLD, engine: ENGINE, waiting: NEW, peer: NEW };
const level = { floor: OLD, engine: ENGINE, waiting: null, peer: OLD };

function rig(opts: { answer?: () => Promise<unknown>; build?: { verified: boolean } } = {}) {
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
    { build: () => build, reload: () => { did.push("reload"); } });
  const status = (c: typeof waits | typeof level) => canon.hear({ kind: "status", status: { canon: c } } as never);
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
  r.status({ floor: NEW, engine: ENGINE, waiting: null, peer: NEW });
  expect(r.alerts()).toEqual([]);
});

test("RED: canon alone: the press asks the take door once, the alert says the floor mounts at the next boot, and nothing reloads or mounts now", async () => {
  const r = rig();
  r.canon.seat(r.engine);
  r.status(waits);
  expect(r.listeners.get(TAKE_CANON_MESSAGE)!({ param: NEW })).toBe(true);
  await r.canon.press(NEW);
  expect(r.did.filter((d) => d === "reload")).toEqual([]);
  expect(r.did).toContain("canon");
  expect(r.alert(NEW)).toContain("Taken.");
  expect(r.store.get(CANON_STANDING_TITLE), "the take mounts nothing now").toMatchObject({ floor: OLD, waiting: NEW });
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
