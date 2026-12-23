/**
 * wiki-act-mounts-its-wiki — W27: "An act aimed at a wiki no island mounts asks the vessel to mount it, and refuses
 * gracefully, naming the cause, when the mount cannot stand." A working slot's cap mints at the wiki's FIRST MOUNT, and
 * the keyholder gate clears the cap BEFORE the wiki-act handler mounts anything, so an unmounted wiki's act refused
 * `bag not registered` and the mount that would register it never ran (the seed read 2/6 on a fresh root).
 *
 * Proven: an act on an unmounted wiki asks main to mount it (wiki-switch) and then lands; a presenter the fence
 * refuses triggers no mount (control: no wiki-switch recorded); a mount that cannot stand refuses by the name
 * `wiki-mount-refused: <cause>`; a daemon-slug or non-slot act asks no mount. A granted verb opens its wiki the same way, and a
 * read's opening mints nothing.
 */
import { answerRingOf } from "@lararium/mesh/answer-home";
import { memoryAnswerStore } from "./answer-store-fixture.js";
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
import { type CapabilityVerifier } from "@lararium/mesh/capability";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { VerbDispatcher, VerbTable } from "../src/verb-dispatcher.js";
import { routedWikiSlug } from "../src/verb-local-dispatch.js";

const makeDaemon = (): CompositeStore => {
  const c = new CompositeStore();
  c.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
  return c;
};
const settle = async (): Promise<void> => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0)); };
/** The verdict record's fields, with the `results` the whole answer carries in the store's answer ring (no entry rests a body). */
const outcomeOf = async (daemon: CompositeStore, id: string): Promise<Record<string, unknown> | undefined> => {
  const entry = (await daemon.getLive(OUTCOME_URI_PREFIX + id))?.tiddler;
  return entry ? { ...entry, results: answerRingOf(daemon).get(id)?.tiddler["results"] } : entry;
};

const WORKING = "lar:///ha.ka.ba/wikis/orchard/working";
function stand(opts: { textOnly?: boolean; switchAnswer?: Record<string, unknown> | Error; fence?: boolean; deny?: string } = {}) {
  const daemon = makeDaemon();
  const control = memoryAnswerStore();
  const routed: string[] = [];
  let mounted = false;
  // The working slot's cap mints at the first mount, as resolveBinding does.
  const verifier: CapabilityVerifier = {
    verify: async ({ bagUrl }) => opts.deny ? { ok: false, reason: opts.deny }
      : bagUrl === WORKING && !mounted ? (opts.textOnly ? { ok: false, reason: `bag not registered: ${bagUrl}` } : { ok: false, kind: "bag-not-registered", bagUrl, reason: `bag not registered: ${bagUrl}` })
      : { ok: true },
  };
  const registry = new VerbTable();
  if (opts.fence) registry.fence({ open: {}, check: (verb, context) => {
    if (context.presenter !== "did:key:mounted") throw Object.assign(new Error(`${verb}: fenced`), { reason: "content-mounted-only" });
  } });
  const dispatcher = new VerbDispatcher({
    daemon, answers: control, registry, verifier, localOf: () => true,
    routeFn: async (inv) => {
      routed.push(inv.action);
      if (inv.action === "wiki-switch") {
        if (opts.switchAnswer instanceof Error) throw opts.switchAnswer;
        const answer = opts.switchAnswer ?? { active: true };
        if (answer["active"] === true) mounted = true;
        return answer;
      }
      return { landed: true };
    },
  });
  dispatcher.start();
  const act = (requestedBy: string, to = WORKING, requestId = "r1") => dispatcher.placeVerb({
    verb: "wiki-act", args: { verb: "LOAD", args: { "to-bag": to, "source-uri": "/x" } }, requestedBy, requestId,
  });
  return { daemon, control, routed, act, dispatcher };
}

describe("a wiki-act aimed at a wiki no island mounts asks the vessel to mount it", () => {
  test("RED: the act mounts the wiki (wiki-switch), then its working cap clears and the act lands", async () => {
    const s = stand();
    s.act("did:key:mounted");
    await settle();
    const out = await outcomeOf(s.control, "r1");
    expect(out?.["status"], String(out?.["results"])).toBe("done");
    expect(s.routed).toEqual(["wiki-switch", "wiki-act"]);
    s.dispatcher.stop();
  });

  test("RED: a presenter the fence refuses triggers no mount, and the act refuses by the fence's name", async () => {
    const s = stand({ fence: true });
    s.act("did:key:sibling");
    await settle();
    const out = await outcomeOf(s.control, "r1");
    expect(out?.["status"]).toBe("error");
    expect(String(out?.["results"])).toContain("fenced");
    expect(s.routed).toEqual([]);
    s.dispatcher.stop();
  });

  test("RED: a mount that cannot stand refuses by name, never `bag not registered`", async () => {
    const s = stand({ switchAnswer: { active: false, cause: "no-such-wiki", detail: "orchard holds no spec" } });
    s.act("did:key:mounted");
    await settle();
    const out = await outcomeOf(s.control, "r1");
    expect(out?.["status"]).toBe("error");
    const text = String(out?.["results"]);
    expect(text).toContain("wiki-mount-refused: no-such-wiki");
    expect(text).not.toContain("bag not registered");
    expect(s.routed).toEqual(["wiki-switch"]);
    s.dispatcher.stop();
  });

  test("RED: a mount that throws refuses by the same name", async () => {
    const s = stand({ switchAnswer: new Error("island down") });
    s.act("did:key:mounted");
    await settle();
    expect(String((await outcomeOf(s.control, "r1"))?.["results"])).toContain("wiki-mount-refused: island down");
    s.dispatcher.stop();
  });

  test.each([["a read opens the wiki and mints nothing", false, true, [{ slug: "orchard", need: "read" }]], ["a write opens it to write", true, true, [{ slug: "orchard" }]], ["a wiki that does not wake refuses as unreached", false, false, [{ slug: "orchard", need: "read" }]]] as const)(
    "RED: a granted verb that meets a layer nothing registered yet asks again once its wiki opened: %s", async (_name, mints, wakes, switched) => {
      const opens: unknown[] = [], rode: unknown[] = [];
      const bag = () => { const verdict = opens.length > 0 ? { ok: true } : { ok: false, kind: "bag-not-registered", bagUrl: WORKING, reason: "bag not registered" }; return { read: verdict, admin: verdict }; };
      const registry = new VerbTable();
      registry.register("wiki-filter", async () => ({}));
      const dispatcher = new VerbDispatcher({
        daemon: makeDaemon(), answers: memoryAnswerStore(), registry,
        grantOf: async () => ({ wiki: "orchard", gate: WORKING, place: { key: "place", bags: { [WORKING]: bag() } }, presenter: "asker" }) as never,
        routeFn: async (inv, _signal, beside) => { if (inv.action === "wiki-switch") { opens.push(inv.args); return { active: wakes, cause: "down" }; } rode.push(beside?.grant?.place.bags[WORKING]!.read.ok); return {}; },
      });
      const said = await dispatcher.routeGranted({ verb: "wiki-filter", args: {}, slug: "orchard", mints }, { invocation: { action: "call", requestId: "r9", args: {}, requestedBy: "asker" }, local: true, presenter: "asker" } as never).then(() => null, (err: { reason?: string }) => err.reason);
      expect([opens, rode, said]).toEqual([switched, wakes ? [true] : [], wakes ? null : "wiki-unreached"]);
    });

  test("RED (Copilot's read): a verb spelled in a case the main handler would not match aims at no wiki here either", async () => {
    const s = stand();
    s.dispatcher.placeVerb({ verb: "wiki-act", args: { verb: "load", args: { "to-bag": WORKING } }, requestedBy: "did:key:mounted", requestId: "r2" });
    await settle();
    expect(s.routed).not.toContain("wiki-switch");
    s.dispatcher.stop();
  });

  test("RED (Sol's read): a presenter the verifier denies for any reason but `bag not registered` triggers no mount, even with an explicit wiki", async () => {
    const s = stand({ deny: "no face provider for this label" });
    s.dispatcher.placeVerb({ verb: "wiki-act", args: { wiki: "orchard", verb: "LOAD", args: { "to-bag": WORKING } }, requestedBy: "did:key:label", requestId: "r3" });
    await settle();
    expect(s.routed).toEqual([]);
    expect(String((await outcomeOf(s.control, "r3"))?.["results"])).toContain("no face provider");
    s.dispatcher.stop();
  });

  test("RED: the mount trigger reads the refusal's TYPE; a denial that only spells `bag not registered` mounts nothing", async () => {
    const s = stand({ textOnly: true });
    s.act("did:key:mounted");
    await settle();
    expect(s.routed).toEqual([]);
    expect(String((await outcomeOf(s.control, "r1"))?.["results"])).toContain("bag not registered");
    s.dispatcher.stop();
  });

  test("RED (Sol's read): an explicit wiki with a malformed inner act mounts nothing (the denied bag names no slot of that wiki)", async () => {
    const s = stand();
    s.dispatcher.placeVerb({ verb: "wiki-act", args: { wiki: "orchard", verb: "NOPE", args: {} }, requestedBy: "did:key:mounted", requestId: "r4" });
    await settle();
    expect(s.routed).not.toContain("wiki-switch");
    s.dispatcher.stop();
  });

  test("RED (Sol's read): a MOVE out of the daemon wiki's slot into an unmounted wiki's slot aims at the destination wiki", () => {
    const inv = { requestId: "r5", title: "t", action: "wiki-act", requestedBy: "x", args: { verb: "MOVE", args: { "from-bag": "lar:///ha.ka.ba/wikis/daemon/working", "to-bag": WORKING } } } as never;
    expect(routedWikiSlug(inv)).toBe("orchard");
  });

  test("RED: a withdrawn watch in another wiki refuses by the watch's own name, so its line knows to come back; CONTROL: any other verb keeps the router's cause", async () => {
    const said = async (verb: string): Promise<unknown> => {
      const registry = new VerbTable(), leaves = new AbortController();
      registry.register(verb, async () => ({}));
      const dispatcher = new VerbDispatcher({ daemon: makeDaemon(), answers: memoryAnswerStore(), registry,
        grantOf: async () => ({ wiki: "orchard", gate: WORKING, place: { key: "place", bags: {} }, presenter: "asker" }) as never,
        routeFn: (_inv, signal) => new Promise((_, reject) => signal!.addEventListener("abort", () => reject(new Error("delegation abandoned")))) });
      const asked = dispatcher.routeGranted({ verb, args: {}, slug: "orchard", mints: false },
        { invocation: { action: "call", requestId: "r10", args: {}, requestedBy: "asker" }, local: true, presenter: "asker", signal: leaves.signal } as never);
      await settle();
      leaves.abort();
      return asked.then(() => null, (e: Error & { reason?: string }) => e.reason ?? e.message);
    };
    expect([await said("filter-watch"), await said("wiki-filter")]).toEqual(["watch-withdrawn", "delegation abandoned"]);
  });

  test("CONTROL: an act on a bag that names no non-daemon wiki slot asks no mount", async () => {
    const s = stand();
    s.act("did:key:mounted", "lar:///ha.ka.ba/bags/orchard");
    await settle();
    expect(s.routed).toEqual(["wiki-act"]);
    s.dispatcher.stop();
  });
});
