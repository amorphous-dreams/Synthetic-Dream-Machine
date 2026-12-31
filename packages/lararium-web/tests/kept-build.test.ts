/**
 * kept-build — THE BROKER ANSWERS THE VESSEL'S OWN CODE FIRST, AND A NEWER BUILD WAITS FOR THE PERSON
 * (`public/ceremony-broker.js`, `src/kept-build.ts`; lar:///ha.ka.ba/kina/canon-arrives-before-its-code).
 *
 *   KB1 RED  OWN CODE FIRST. A build stands and the seeding peer serves a NEWER page: the document and the code answer from the
 *            standing build, marked `X-Lares-Kept`, and the peer hears no ask for either. CONTROL: no build stands (a first
 *            arrival), and the peer's page answers, unmarked.
 *   KB2 RED  THE PEER AWAY, the standing build still answers; a file no build holds reads as an error.
 *   KB3 RED  A NEWER BUILD WAITS. A second build rests whole beside the standing one: every answer still comes from the standing
 *            build. Once the pointer names the newer one (the person's accept), the next document and its code come from it.
 *   KB4 RED  a kept file whose bytes hash apart from its build's own line answers nothing kept; so does a build with no mark,
 *            and one whose lines read as no JSON. CONTROL: the untouched file beside it still answers.
 *   KB5      the page asks the seeding peer past the broker: a request that carries `X-Lares-Ask-Peer` the broker leaves alone.
 *   KB6 RED  THE SEED CROSSES AS CANON: the peer answers for it first, unmarked, though a kept seed rests here; the peer away,
 *            the kept seed answers, marked. CONTROL: no kept seed and no peer reads as an error.
 *   KB7      where a kept file matches the line this broker's own script carries, the script's headers answer; a file of another
 *            build answers under its build's own headers.
 *   KB8 RED  A TAB ON A BUILD THE PERSON LEFT still reads its own code, and any new document comes from the standing build.
 *            CONTROL: the same build, left without its mark, answers nothing.
 *   KB9 RED  THE ACCEPT tells the keeper which code comes before anything moves, and moves nothing where the keeper refuses. It keeps the older build's files while a tab holds its code, offers it to nobody, and clears it once no tab does.
 */
import { createHash } from "node:crypto";
import { expect, test, vi } from "vitest";
import { clearLeftBuilds, ownCodeLeft, readBuilds, takeWaitingBuild, waitingImage } from "../src/kept-build.js";
import { standBroker, type Kept } from "./fixtures/broker-scope.js";

const sha = (text: string): string => createHash("sha256").update(text).digest("hex");
const MARK = "X-Lares-Kept";
const OLD = "lares-build-old", NEW = "lares-build-new";
const CODE = "/assets/index-old.js", NEWER_CODE = "/assets/index-new.js";

/** One kept build as a cache: its files, its own lines over them, and its mark. */
function build(files: Record<string, string>, headers: Record<string, string> = { "content-type": "text/plain" }): Record<string, string> {
  const lines = Object.fromEntries(Object.entries(files).map(([path, body]) => [path, { sha256: sha(body), headers }]));
  return { ...files, "/lares-build-lines": JSON.stringify(lines), "/lares-build-whole": "whole" };
}
const old = (): Record<string, string> => build({ "/": "the old page", "/ceremony.html": "the old rite", [CODE]: "old code" });
const newer = (): Record<string, string> => build({ "/bundle-closure.json": "the newer closure", "/": "the newer page", "/ceremony.html": "the newer rite", [NEWER_CODE]: "newer code" });
const standing = (name: string): Record<string, string> => ({ "/lares-standing": name });
const peerNewer = { "/": "the newer page", [NEWER_CODE]: "newer code", [CODE]: "the peer's own bytes", "/genesis/seed.json": "the peer's seed" };
const read = async (answer: Response | undefined): Promise<[string, string | null]> => [await answer!.text(), answer!.headers.get(MARK)];

test("KB1 RED — a build stands: its page and code answer first, and the seeding peer hears no ask; CONTROL: a first arrival reads the peer", async () => {
  const broker = standBroker([], { built: {}, caches: { "lares-standing": standing(OLD), [OLD]: old() }, peer: peerNewer });
  expect(await read(await broker.ask("/", "navigate"))).toEqual(["the old page", "1"]);
  expect(await read(await broker.ask(CODE))).toEqual(["old code", "1"]);
  expect(await read(await broker.ask("/index.html", "navigate"))).toEqual(["the old page", "1"]);
  expect(broker.asked, "the peer hears nothing of the vessel's own code").toEqual([]);
  const first = standBroker([], { built: {}, caches: {}, peer: peerNewer });
  expect(await read(await first.ask("/", "navigate"))).toEqual(["the newer page", null]);
  expect(first.asked).toEqual(["/"]);
});

test("KB2 RED — the seeding peer away, the standing build still answers; a file no build holds reads as an error", async () => {
  const broker = standBroker([], { built: {}, caches: { "lares-standing": standing(OLD), [OLD]: old() }, peer: null });
  expect(await read(await broker.ask("/", "navigate"))).toEqual(["the old page", "1"]);
  expect(await read(await broker.ask("/ceremony.html", "navigate"))).toEqual(["the old rite", "1"]);
  await expect(broker.ask("/assets/unknown.js")).rejects.toThrow();
});

test("KB3 RED — a newer build waits beside the standing one and answers nothing, until the pointer names it", async () => {
  const visit: Kept = { built: {}, caches: { "lares-standing": standing(OLD), [OLD]: old(), [NEW]: newer() }, peer: peerNewer };
  const broker = standBroker([], visit);
  expect(await read(await broker.ask("/", "navigate"))).toEqual(["the old page", "1"]);
  expect(await read(await broker.ask(CODE))).toEqual(["old code", "1"]);
  // The newer build's code, asked while the older stands: no standing line names it, so the peer answers, unmarked.
  expect(await read(await broker.ask(NEWER_CODE))).toEqual(["newer code", null]);
  // THE PERSON'S ACCEPT: the pointer moves and the older build leaves (`takeWaitingBuild`).
  visit.caches = { "lares-standing": standing(NEW), [NEW]: newer() };
  expect(await read(await broker.ask("/", "navigate"))).toEqual(["the newer page", "1"]);
  expect(await read(await broker.ask(NEWER_CODE))).toEqual(["newer code", "1"]);
});

test("KB4 RED — a kept file that hashes apart from its build's line, an unmarked build and unreadable lines answer nothing kept", async () => {
  const torn = { ...old(), "/ceremony.html": "a rite rewritten in the cache" };
  const broker = standBroker([], { built: {}, caches: { "lares-standing": standing(OLD), [OLD]: torn }, peer: null });
  await expect(broker.ask("/ceremony.html", "navigate")).rejects.toThrow();
  expect(await read(await broker.ask("/", "navigate")), "CONTROL: the untouched page still answers").toEqual(["the old page", "1"]);
  const unmarked = Object.fromEntries(Object.entries(old()).filter(([path]) => path !== "/lares-build-whole"));
  const half = standBroker([], { built: {}, caches: { "lares-standing": standing(OLD), [OLD]: unmarked }, peer: peerNewer });
  expect(await read(await half.ask("/", "navigate")), "a build whose keep broke off never stands").toEqual(["the newer page", null]);
  const garbled = standBroker([], { built: {}, caches: { "lares-standing": standing(OLD), [OLD]: { ...old(), "/lares-build-lines": "not json" } }, peer: peerNewer });
  expect(await read(await garbled.ask("/", "navigate"))).toEqual(["the newer page", null]);
  const stray = standBroker([], { built: {}, caches: { "lares-standing": standing("some-other-cache"), "some-other-cache": old() }, peer: peerNewer });
  expect(await read(await stray.ask("/", "navigate")), "a pointer that names no build cache stands nothing").toEqual(["the newer page", null]);
});

test("KB5 — a request that carries X-Lares-Ask-Peer passes the broker by", async () => {
  const broker = standBroker([], { built: {}, caches: { "lares-standing": standing(OLD), [OLD]: old() }, peer: peerNewer });
  expect(await broker.ask("/", "no-cors", { "X-Lares-Ask-Peer": "1" })).toBeUndefined();
  expect(await broker.ask("/genesis/seed.json", "no-cors", { "X-Lares-Ask-Peer": "1" })).toBeUndefined();
  expect(await broker.ask("/.well-known/lar"), "the arrival probe never belonged to the broker").toBeUndefined();
});

test("KB6 RED — the seed crosses as canon: the peer first, the kept seed where the peer stays away", async () => {
  const caches = { "lares-seed": { "/genesis/seed.json": "the seed this vessel stood on" } };
  const lit = standBroker([], { built: {}, caches, peer: peerNewer });
  expect(await read(await lit.ask("/genesis/seed.json"))).toEqual(["the peer's seed", null]);
  const away = standBroker([], { built: {}, caches, peer: null });
  expect(await read(await away.ask("/genesis/seed.json"))).toEqual(["the seed this vessel stood on", "1"]);
  const bare = standBroker([], { built: {}, caches: {}, peer: null });
  expect((await bare.ask("/genesis/seed.json"))!.type).toBe("error");
});

test("KB7 — a kept file this broker's own script names answers under the script's headers; another build's file under its own", async () => {
  const built = { "/ceremony.html": { sha256: sha("the old rite"), headers: { "Content-Security-Policy": "default-src 'none'" } } };
  const same = standBroker([], { built, caches: { "lares-standing": standing(OLD), [OLD]: old() }, peer: null });
  expect((await same.ask("/ceremony.html", "navigate"))!.headers.get("Content-Security-Policy")).toBe("default-src 'none'");
  const other = standBroker([], { built, caches: { "lares-standing": standing(NEW), [NEW]: newer() }, peer: null });
  const rite = await other.ask("/ceremony.html", "navigate");
  expect([await rite!.text(), rite!.headers.get("Content-Security-Policy"), rite!.headers.get("content-type")]).toEqual(["the newer rite", null, "text/plain"]);
});

test("KB8 RED — a tab on a left build reads its own code, and a document comes from the standing build alone", async () => {
  const left = { ...old(), "/lares-build-left": "left" };
  const broker = standBroker([], { built: {}, caches: { "lares-standing": standing(NEW), [NEW]: newer(), [OLD]: left }, peer: { ...peerNewer, [CODE]: "not the old bytes" } });
  expect(await read(await broker.ask(CODE))).toEqual(["old code", "1"]);
  expect(await read(await broker.ask("/", "navigate"))).toEqual(["the newer page", "1"]);
  const unmarked = standBroker([], { built: {}, caches: { "lares-standing": standing(NEW), [NEW]: newer(), [OLD]: old() }, peer: peerNewer });
  expect(await read(await unmarked.ask(CODE)), "CONTROL").toEqual(["the peer's own bytes", null]);
});

/** This origin's caches, in memory, over the same shape the broker's stand-in reads. */
function cachesOver(held: Record<string, Record<string, string>>) {
  const open = async (name: string) => {
    const files = held[name] ??= {};
    return {
      match: async (path: string) => Object.hasOwn(files, path) ? new Response(files[path]) : undefined,
      put: async (path: string, body: Response) => { files[path] = await body.text(); },
      delete: async (path: string) => delete files[path],
      keys: async () => Object.keys(files),
    };
  };
  return { open, keys: async () => Object.keys(held), has: async (name: string) => Object.hasOwn(held, name), delete: async (name: string) => delete held[name] };
}

test("KB9 RED — an accept keeps the older build while a tab runs it, offers it to nobody, and clears it after", async () => {
  const held: Record<string, Record<string, string>> = { "lares-standing": standing(OLD), [OLD]: old(), [NEW]: newer() };
  vi.stubGlobal("caches", cachesOver(held));
  try {
    const running = (path: string) => ({ query: async () => ({ held: [{ name: `lares-runs:${path}` }] }) }) as unknown as LockManager;
    expect([await ownCodeLeft(CODE), await ownCodeLeft(NEWER_CODE)], "nobody moved yet").toEqual([false, false]);
    expect(await takeWaitingBuild(async () => { throw new Error("the place rests locked"); }), "the keeper refuses").toEqual({ why: "the place rests locked" });
    expect(await takeWaitingBuild(async () => sha("some other closure")), "a yes to another build moves nothing").toEqual({ why: "another build waits than the one admitted" });
    expect(await readBuilds(), "and nothing moved").toMatchObject({ standing: "old", waiting: { build: "new" } });
    expect(await waitingImage(), "the build goes by the digest of its own closure record").toBe(sha("the newer closure"));
    expect(await takeWaitingBuild(async () => { expect(await readBuilds(), "the keeper admits first").toMatchObject({ standing: "old" }); return waitingImage(); })).toEqual({ taken: "new" });
    expect(await readBuilds(), "a left build waits for nobody").toEqual({ standing: "new", waiting: null });
    expect([await ownCodeLeft(CODE), await ownCodeLeft(NEWER_CODE)], "the old tab turns, the new one stays").toEqual([true, false]);
    await clearLeftBuilds(undefined); await clearLeftBuilds(running(CODE));
    expect(Object.keys(held), "a tab still runs it").toContain(OLD);
    await clearLeftBuilds(running(NEWER_CODE));
    expect(Object.keys(held).sort()).toEqual([NEW, "lares-standing"].sort());
  } finally { vi.unstubAllGlobals(); }
});
