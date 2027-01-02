/**
 * The waking floor holds no face, so it refuses every content verb by naming the lift, BEFORE the cap
 * check, the mint or any registry write. Carrying and serving stay: `where`, the readers.
 *
 *   V1 — every ACTION verb refuses on the floor, and `ctx.cap` is never reached
 *   V2 — the wiki-minting and composing verbs refuse the same way
 *   V3 — the refused set derives from the mesh table, so a verb added there cannot slip the floor
 *   control — with a face the real reactor registers (it fails on its own first line, not the floor's)
 */
import { describe, test, expect } from "vitest";
import { ACTION_VERBS } from "@lararium/mesh/residency-actions";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { operatorDaemonOptions } from "../src/operator-daemon-behavior.js";
import { VerbTable } from "@lararium/tw5";

const fakeCtx = () => ({
  composite: {} as never,
  answers:   {} as never,
  repo:      {} as never,
  catalogUrl: "automerge:fakeCatalog",
  floorUrl:  "automerge:fakeFloor",
  tw5:       {} as never,
  post:      () => {},
}) as never;

/**
 * The floor's verifier context: the daemon wiki's layers already stand, the personal one its default writable, so the factory's attach
 * finds them and the verifier reads alone.
 */
const floorCtx = () => {
  const saves = "lar:///ha.ka.ba/wikis/daemon/working";
  return {
    ...(fakeCtx() as object),
    recipe: { wikiSlug: "daemon" },
    composite: { hasBag: (bag: string) => bag.startsWith("lar:///ha.ka.ba/wikis/daemon/"), defaultWritableBagId: () => saves },
  } as never;
};

const manifest = (face: boolean) => ({
  daemonAuth: {
    placeVerifyingKey: "a".repeat(64),
    registerBags: [],
    ...(face ? { personaGroupId: "ab".repeat(16), atom: { key: "b".repeat(64) }, handleIndex: 0 } : {}),
  },
}) as never;

const wire = (face: boolean) => {
  const registry = new VerbTable();
  operatorDaemonOptions(manifest(face)).wireWorkerVerbs?.(registry, fakeCtx());
  return registry;
};

const FLOOR = /waking floor|found hearth=true/i;
const capCalls: unknown[] = [];
const verbCtx = () => ({
  daemon: {} as never,
  invocation: { requestId: "r1" } as never,
  cap: async (...a: unknown[]) => { capCalls.push(a); return { ok: true }; },
});

describe("the faceless floor refuses content verbs by name", () => {
  test("RED: a faceless daemon composes no Keyhive verifier; CONTROL: its public read stays registered", async () => {
    const opts = operatorDaemonOptions(manifest(false));
    const verifier = await opts.verifierFactory!(floorCtx());
    expect(await verifier.verify({ presenter: "public", bagUrl: "lar:///daemon", access: "read" })).toMatchObject({ ok: false, reason: expect.stringContaining("waking-floor") });
    expect(wire(false).get("where")).toBeTypeOf("function");
  });
  test("the floor's own presence clears the place's ground; a peer's ask and a face's bag still refuse", async () => {
    const opts = operatorDaemonOptions(manifest(false));
    const verifier = await opts.verifierFactory!(floorCtx());
    const ground = "lar:///ha.ka.ba/bags/daemon";
    expect(await verifier.verify({ presenter: "0xplace", bagUrl: ground, access: "edit", channel: "local" })).toEqual({ ok: true });
    // CONTROL: the same ask without the local channel refuses (a peer wrote its presenter), and so does a face's bag.
    expect(await verifier.verify({ presenter: "0xplace", bagUrl: ground, access: "edit" })).toMatchObject({ ok: false });
    expect(await verifier.verify({ presenter: "0xplace", bagUrl: "lar:///ha.ka.ba/bags/persona/some-face", access: "edit", channel: "local" })).toMatchObject({ ok: false, reason: expect.stringContaining("waking-floor") });
  });
  test("V1 — every ACTION verb refuses with the lift and reaches no cap", async () => {
    const registry = wire(false);
    capCalls.length = 0;
    expect(ACTION_VERBS.length).toBeGreaterThan(0);
    for (const v of ACTION_VERBS) {
      await expect(registry.get(v)!({}, verbCtx() as never), v).rejects.toThrow(FLOOR);
    }
    expect(capCalls).toEqual([]);
  });

  test("V2 — the wiki mint and compose verbs refuse the same way", async () => {
    const registry = wire(false);
    for (const v of ["init-wiki", "add-bag", "remove-bag"]) {
      await expect(registry.get(v)!({}, verbCtx() as never), v).rejects.toThrow(FLOOR);
    }
    expect(capCalls).toEqual([]);
  });

  test("V2b — the floor's refusal is a VerbRefusal named waking-floor, so a caller routes on the reason", async () => {
    const registry = wire(false);
    for (const v of [...ACTION_VERBS, "init-wiki", "circle-list", "circle-add"]) {
      const err = await registry.get(v)!({}, verbCtx()).catch((e: unknown) => e);
      expect(isVerbRefusal(err), v).toBe(true);
      expect((err as { reason: string }).reason, v).toBe("waking-floor");
      expect(String((err as Error).message), v).toMatch(FLOOR);
    }
  });

  test("V3 — the refused set covers the mesh table by iteration", () => {
    const registry = wire(false);
    for (const v of ACTION_VERBS) expect(registry.get(v), `${v} registered on the floor`).toBeTypeOf("function");
  });

  test("carrying and serving stay registered on the floor", () => {
    const registry = wire(false);
    for (const v of ["where", "list-wikis", "tiddler-get"]) {
      expect(registry.get(v), v).toBeTypeOf("function");
    }
    // The boot pointer burned whole (pin migration step 1): no `open-wiki` verb stands on any seat.
    expect(registry.get("open-wiki"), "open-wiki burned").toBeUndefined();
  });

  test("offer reads answer without a seated face", async () => {
    const registry = wire(false);
    for (const verb of ["offer-list", "offer-show"]) {
      const answer = await registry.get(verb)!({}, verbCtx() as never);
      expect(answer).toMatchObject({ ok: false, refusal: "offer-no-nexus" });
    }
  });

  test("a public `where` read runs at the floor without asking Keyhive", async () => {
    const registry = new VerbTable();
    const ctx = {
      repo: {} as never, catalogUrl: "automerge:fakeCatalog", floorUrl: "automerge:fakeFloor",
      tw5: {} as never, post: () => {}, answers: {} as never,
      composite: {
        listBagsHolding: async () => [],
        hasBag: () => false,
      },
    } as never;
    operatorDaemonOptions(manifest(false)).wireWorkerVerbs?.(registry, ctx);
    const read = await registry.get("where")!({ tiddler: "lar:///public" }, {
      ...verbCtx(),
      cap: async () => { throw new Error("public read asked Keyhive"); },
    } as never);
    expect(read).toMatchObject({ tiddler: "lar:///public", bags: [], primaryBag: null });
  });

  test("control — with a face, CREATE is the real reactor, not the floor's refusal", async () => {
    const registry = wire(true);
    const faced = { ...verbCtx(), local: true, presenter: "b".repeat(64) };
    const err = await registry.get("CREATE")!({}, faced).catch((e: Error) => e);
    expect(String(err)).toMatch(/malformed args/);
    expect(String(err)).not.toMatch(FLOOR);
    await expect(registry.get("init-wiki")!({}, faced)).rejects.not.toThrow(FLOOR);
  });
});
