import { afterEach, expect, test } from "vitest";
import { FACE_LANE_VERBS, FACE_NEUTRAL_VERBS, operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { makeCapVerify, runLocalVerb, VerbDispatcher, VerbTable } from "@lararium/tw5";
import { faceBindings } from "@lararium/keyhive/face-bindings";
import { hivesOverPort } from "@lararium/keyhive/hive-port";
import { HOUSE_VERBS, standHouseVerbs } from "@lararium/keyhive/house-verbs";
import { foundFaceCatalog } from "@lararium/mesh/worn-catalog";
import { hatWikiId } from "@lararium/mesh/wiki-recipe";
import { hearthName } from "@lararium/mesh/hearth-roster";
import * as ed25519 from "@noble/ed25519";
import { hex, hexToBytes } from "@lararium/mesh/crypto";
import { realmFeedAskImage, signFaceLeafBond } from "@lararium/mesh/face-leaf-bond";
import { signAsFaceAtom } from "@lararium/mesh/face-atom";
import { seatRepoReach } from "@lararium/mesh/repo-wear";
import { DAEMON_BAG_ID, recipeUri } from "@lararium/mesh/lar-uris";
import { floorSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { FLOOR_BAG, wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { mutableLarRecord, type LarDoc } from "@lararium/mesh/base-doc";
import { standFoundedIsland, foundedHivePort } from "./stand-founded-island.js";

const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) { try { teardown.pop()!(); } catch { /* best-effort */ } } });
const BAG = "lar:///ha.ka.ba/@test/bags/fence";
const entry = (auth: any) => {
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags } = auth;
  return { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags };
};

/** One founded island with a sibling face lit beside the mounted one, and the daemon's verbs wired onto a table. */
async function standTwoFaces(facts: object = {}, cross: (...args: any[]) => Promise<Record<string, unknown>> = async () => ({}), house?: (...args: any[]) => Promise<Record<string, unknown>>) {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const opts = operatorDaemonOptions({ daemonAuth: { ...a.daemonAuth, joinedFaces: [entry(b.daemonAuth)], ...facts } } as never,
    { dyadReading: () => "clear", hivePort: await foundedHivePort() });
  const kh = await opts.verifierFactory!(a.ctx) as { dispose?: () => Promise<void> };
  teardown.push(() => { void kh.dispose?.(); });
  const registry = new VerbTable();
  opts.wireWorkerVerbs!(registry, a.ctx, cross, house as never);
  // `bound` names a session's proof subject on the invocation, as the vessel's session door books it; a one-shot carries none.
  const ctxOf = (presenter?: string, local = false, bound = false) => ({ daemon: {} as never, invocation: { requestId: "r1", args: {}, ...(bound ? { face: "proof-session" } : {}) } as never, cap: async () => ({ ok: true }), local, ...(presenter === undefined ? {} : { presenter }) }) as never;
  const call = (verb: string, presenter: string | undefined, args: Record<string, unknown>, local = false, bound = false) =>
    Promise.resolve().then(() => registry.get(verb)!(args, ctxOf(presenter, local, bound))).then(() => null, (e: { reason?: string }) => e);
  // Each face's bond for its leaf at a realm: its atom signs from the fixture's own seed, a fresh leaf signs beside it.
  const bondOf = async ({ daemonAuth: auth, veil }: Awaited<ReturnType<typeof standFoundedIsland>>, realm: string) => {
    const atomSeed = hexToBytes(veil.atom.seed);
    const leafSeed = ed25519.utils.randomSecretKey();
    const leaf = hex(await ed25519.getPublicKeyAsync(leafSeed));
    const bond = await signFaceLeafBond({ atom: auth.atom.key, leaf, nexusAid: "bafy-fence-nexus", realm },
      { atom: (bytes) => signAsFaceAtom(atomSeed, bytes), leaf: async (bytes) => hex(await ed25519.signAsync(bytes, leafSeed)) });
    // The fixture's calls all ride request "r1": the atom signs its ask over that request.
    const askSig = await signAsFaceAtom(atomSeed, realmFeedAskImage({ requestId: "r1", realm, writer: leaf }));
    return { leaf, bond, askSig };
  };
  return { a, b, opts, kh, ctx: a.ctx as any, registry, call, ctxOf, composite: (a.ctx as any).composite, sibling: `0x${b.daemonAuth.atom.key}`, mounted: `0x${a.daemonAuth.atom.key}`,
    siblingBond: (realm: string) => bondOf(b, realm), mountedBond: (realm: string) => bondOf(a, realm) };
}

test("a routed wiki-act crosses the same presenter fence before routing", async () => {
  const { registry, composite, sibling, mounted } = await standTwoFaces();
  const routed: string[] = [];
  // Both asks arrive over the vessel's own channel: the fence reads the presenter, not the channel, for a sibling's DID.
  const dispatcher = new VerbDispatcher({ daemon: composite, registry, localOf: () => true, verifier: { verify: async () => ({ ok: true }) },
    routeFn: async (invocation: { requestedBy: string }) => { routed.push(invocation.requestedBy); return {}; } } as never);
  const invocation = (requestedBy: string) => ({ requestId: requestedBy, title: "t", action: "wiki-act", requestedBy,
    args: { wiki: "home", verb: "CLEAR", args: { bag: "lar:///ha.ka.ba/wikis/home/working" } } });
  // CONTROL: a mounted presenter reaches main.
  await expect((dispatcher as any).runHandler(invocation(mounted))).resolves.toEqual({});
  expect(routed).toEqual([mounted]);
  // RED today: the routed path checks only capabilities and skips the table's fence.
  await expect((dispatcher as any).runHandler(invocation(sibling))).rejects.toMatchObject({ reason: "content-mounted-only" });
  expect(routed).toEqual([mounted]);
  // A face tiddler that addresses no wiki acts on the session's own face (the store door reads the face it names), so a
  // sibling's session routes it: the held-out realm cells feed a second face this way (CI held-out on 64b2018e0).
  const faceTiddler = { requestId: "tiddler", title: "t", action: "cabal-face", requestedBy: sibling, args: { realm: "ab".repeat(32), present: true } };
  await expect((dispatcher as any).runHandler(faceTiddler)).resolves.toEqual({});
  expect(routed).toEqual([mounted, sibling]);
  // A synced ask (not local) routes nothing, even one that claims the mounted face's own atom (Sol's read, slice 4).
  const synced = new VerbDispatcher({ daemon: composite, registry, localOf: () => false, verifier: { verify: async () => ({ ok: true }) },
    routeFn: async (invocation: { requestedBy: string }) => { routed.push(invocation.requestedBy); return {}; } } as never);
  await expect((synced as any).runHandler({ ...faceTiddler, requestId: "face-synced", requestedBy: mounted })).rejects.toMatchObject({ reason: "content-mounted-only" });
  expect(routed).toEqual([mounted, sibling]);
});

test("a verb of the house asked from inside the island meets the fence, the hand and the cap of the caller it serves", async () => {
  const { registry, composite, ctxOf, sibling, mounted } = await standTwoFaces();
  const routed: unknown[] = [], caps: unknown[] = [];
  let open = true;
  const door = new VerbDispatcher({ daemon: composite, registry, verifier: { verify: async (ask: unknown) => { caps.push(ask); return { ok: open, reason: "no grant" }; } },
    routeFn: async (inv: { action: string; args: unknown }, _signal: unknown, beside: unknown) => { routed.push([inv.action, inv.args, beside]); return { ok: true }; } } as never);
  const ask = (who: string, more: object = {}) => door.routeHouse("wiki-act", { wiki: "works", verb: "shore", args: { op: "list" } }, { ...(ctxOf(who, true) as object), ...more } as never);
  await expect(ask(sibling)).rejects.toMatchObject({ reason: "content-mounted-only" });
  await ask(mounted, { asker: "seat" });
  expect(routed).toEqual([["wiki-act", { wiki: "works", verb: "shore", args: { op: "list" } }, { asker: "seat" }]]);
  expect(caps).toEqual([expect.objectContaining({ presenter: mounted, channel: "local" })]);
  open = false;
  await expect(ask(mounted)).rejects.toThrow("capability denied");
  expect(routed).toHaveLength(1);
});

test("a vessel's own table runs a wiki verb for the face that asked, after the island's hand, fence and cap answered", async () => {
  let door!: VerbDispatcher;
  const island = await standTwoFaces({ bindsAtVessel: true }, undefined, (verb, args, context) => door.routeHouse(verb, args, context));
  const { a, b, ctx, registry, composite, sibling, mounted } = island;
  // THE VESSEL: the same module over the same documents, on a table that checks nothing.
  const siblings = new Map<string, any>([[b.daemonAuth.atom.key, { ...entry(b.daemonAuth), handleIndex: 1 }]]);
  await foundFaceCatalog(b.daemonAuth.faceAddressSecret as string, { repo: ctx.repo, begins: async () => {} });
  const vessel = new VerbTable(), posted: any[] = [], crossed: string[] = [];
  // The fixture's homes answer that they hold every address; no canon of this test stands yet.
  const hives = hivesOverPort(await foundedHivePort()), hiveDoor = async (key: string | null) => ({ ...await hives(key), holds: async () => false });
  const bindings = faceBindings({ auth: a.daemonAuth as never, siblings: () => siblings, hiveDoor, dyadReading: () => "clear",
    owns: () => {}, custody: async () => {}, layersStand: async () => {}, seatsMoved: () => {}, onStop: (stop) => { teardown.push(stop); } });
  standHouseVerbs(vessel, { ctx, auth: a.daemonAuth as never, bindings, siblings: () => siblings, stands: (key) => siblings.has(key), facesSettled: async () => {},
    post: (msg) => { posted.push(msg); }, left: () => {}, asks: () => async () => ({}), onStop: (stop) => { teardown.push(stop); } });
  door = new VerbDispatcher({ daemon: composite, registry, verifier: { verify: async () => ({ ok: false, reason: "no grant" }) },
    // Main hears `requestedBy` alone, as a delegate carries it.
    routeFn: async (inv: any) => { crossed.push(inv.action); return runLocalVerb(inv, { daemon: composite, registry: vessel }); } } as never);
  /** One ask at the island, whose envelope claims the worn face whoever presents it. */
  const ask = (verb: string, presenter: string, args: object, more: object = {}) => registry.get(verb)!(args as never,
    { ...(island.ctxOf(presenter, true, true) as any), invocation: { requestId: "r1", action: verb, args, requestedBy: mounted, face: "proof-session" }, asker: "cli", ...more });

  expect(Object.keys(HOUSE_VERBS).filter((verb) => !registry.has(verb) || !vessel.has(verb)), "each name stands on both tables").toEqual([]);
  // THE SIBLING'S WIKI IS THE SIBLING'S: its own catalog names it, the worn face's never does.
  expect(await ask("init-wiki", sibling, { slug: "hers" })).toMatchObject({ slug: "hers", status: "minted" });
  expect(posted.at(-1)).toMatchObject({ type: "daemon:wiki-seats-moved", founded: [hatWikiId(hearthName(b.daemonAuth.atom.key), "hers")] });
  const slugs = async (who: string) => JSON.stringify(await ask("list-wikis", who, {}));
  expect(await slugs(sibling)).toContain("hers");
  expect(await slugs(mounted)).not.toContain("hers");
  // WHAT THE ISLAND REFUSES NEVER CROSSES: a verb outside a sibling's lane, a seat's census of a bag it may not read.
  crossed.length = 0;
  await expect(ask("circle-list", sibling, {})).rejects.toMatchObject({ reason: "content-mounted-only" });
  await expect(ask("add-bag", sibling, { slug: "hers", bagUrl: BAG })).rejects.toMatchObject({ reason: "content-mounted-only" });
  await expect(ask("bag-census", mounted, { bagUrl: BAG }, { asker: "seat", cap: async () => ({ ok: false, reason: "no grant" }) })).rejects.toMatchObject({ reason: "cap-denied" });
  expect(crossed).toEqual([]);
  // A FACE THAT WENT DARK ON THE WAY refuses at the vessel; its ask never falls to the worn face.
  siblings.clear();
  await expect(ask("list-wikis", sibling, {})).rejects.toMatchObject({ reason: "face-not-open" });
  await expect(ask("share-list", sibling, { slug: "hers" })).rejects.toMatchObject({ reason: "face-not-open" });
});

test("a circle's answer comes from the vessel and paints in the engine of the island that asked", async () => {
  const { registry, ctx, ctxOf, mounted } = await standTwoFaces({ bindsAtVessel: true }, undefined, async (verb, args) => ({ verb, circle: args.circle, members: ["nym-a"] }));
  const painted: any[] = [];
  ctx.tw5.setTiddler = (fields: object) => { painted.push(fields); };
  expect(await registry.get("circle-list")!({ circle: "following" }, ctxOf(mounted, true))).toMatchObject({ members: ["nym-a"] });
  expect(painted).toEqual([expect.objectContaining({ title: "$:/temp/lares/circles", circle: "following", "nym-0": "nym-a" })]);
});

test("RED: the daemon's fence answers before any grant gets built; the mounted face's grant crosses beside the verb, and the args grant nothing", async () => {
  let live!: VerbDispatcher;
  const { opts, kh, ctx, registry, sibling, mounted, composite } = await standTwoFaces({ wikisAtHome: true }, (crossing, context) => live.routeGranted(crossing, context));
  seatRepoReach(ctx.repo, "life-1");
  const catalog = await ctx.repo.find(ctx.catalogUrl);
  for (const slug of ["notes", "herm"]) catalog.change((d: LarDoc) => { d.tiddlers[recipeUri("catalog", slug)] = storedLarRecord(recipeUri("catalog", slug), { "bag-stack": wikiBagUri(slug) }, "test"); });
  const crossed: any[] = [], built: string[] = [], opened: unknown[] = [];
  /** One ask at the door, as the island dispatches it: the table's own reactor runs, and an ordinary wiki's verb crosses from inside it. */
  const ask = (action: string, requestedBy: string, args: object, { local = true, face }: { local?: boolean; face?: string } = {}) => {
    live = new VerbDispatcher({ daemon: composite, registry, verifier: kh, localOf: () => local, askerOf: () => "cli",
      grantOf: (slug: string, context: never) => { built.push(slug); return opts.grantOf!(ctx, slug, context); },
      routeFn: async (inv: { action: string; requestId: string; args: unknown }, _signal: unknown, beside: object) => { if (inv.action === "wiki-switch") { opened.push(inv.args); return { active: true }; } crossed.push({ verb: inv.action, id: inv.requestId, args: inv.args, ...beside }); return {}; } } as never);
    return (live as any).runHandler({ requestId: "r1", title: "t", action, requestedBy, args, ...(face ? { face } : {}) });
  };
  for (const [local, who] of [[true, sibling], [true, `0x${"11".repeat(32)}`], [false, mounted]] as const) {
    await expect(ask("tiddler-get", who, { recipe: "notes", title: "x" }, { local })).rejects.toMatchObject({ reason: "content-mounted-only" });
  }
  expect([built, opened]).toEqual([[], []]);
  const claims = { recipe: "notes", title: "x", grant: { wiki: "notes" }, presenter: sibling, asker: "seat", channel: "local" };
  await ask("tiddler-get", mounted, claims);
  expect(opened, "a layer nothing registered yet: the wiki opens first").toEqual([{ slug: "notes" }]);
  const [{ grant, ...beside }] = crossed;
  expect(beside).toEqual({ verb: "tiddler-get", id: "r1", args: claims, asker: "cli" });
  expect(grant).toMatchObject({ wiki: "notes", presenter: mounted, asker: "cli", ask: { act: { action: "tiddler-get", requestId: "r1" } }, face: { group: expect.any(String), under: expect.stringContaining("life-1") } });
  expect(structuredClone(grant)).toEqual(grant);
  // THE HERM RUNS IN ONE ENGINE TOO, its own island's. A slug no recipe names and a visit keep this island's roads.
  await ask("tiddler-get", mounted, { recipe: "herm", title: "x" });
  expect(crossed[1]?.grant).toMatchObject({ wiki: "herm", presenter: mounted });
  for (const [verb, args] of [["tiddler-get", { recipe: "nowhere", title: "x" }], ["wiki-filter", { recipe: "notes", filter: ":visit[tag[x]]" }]] as const) {
    await ask(verb, mounted, args).catch(() => {});
  }
  // The wiki's island lays the worn face's layers, so a sibling's own session passes the fence and still draws no grant.
  await expect(ask("tiddler-get", sibling, { recipe: "notes", title: "x" }, { face: "proof-session" })).rejects.toBeDefined();
  expect(crossed).toHaveLength(2);
  // WITH NO FACE THE PLACE ASKS, and its herm answers from its own island. A relay stands no wiki pool, so there the verb stays here.
  const place = `0x${"a".repeat(64)}`;
  for (const [vessel, crosses] of [[{ wikisAtHome: true }, 3], [{}, 3]] as const) {
    const bare = operatorDaemonOptions({ daemonAuth: { placeVerifyingKey: place.slice(2), registerBags: [wikiSlotUri("herm", "working")], ...vessel } } as never), table = new VerbTable();
    let door!: VerbDispatcher;
    bare.wireWorkerVerbs!(table, ctx, (crossing, context) => door.routeGranted(crossing, context));
    door = new VerbDispatcher({ daemon: composite, registry: table, verifier: await bare.verifierFactory!(ctx), localOf: () => true, askerOf: () => "cli",
      grantOf: (slug: string, context: never) => bare.grantOf!(ctx, slug, context),
      routeFn: async (inv: { action: string; args: unknown }, _signal: unknown, beside: object) => { if (inv.action === "wiki-switch") return { active: true }; crossed.push({ verb: inv.action, ...beside }); return {}; } } as never);
    await (door as any).runHandler({ requestId: "r2", title: "t", action: "tiddler-get", requestedBy: place, args: { recipe: "herm", title: "x" } }).catch(() => {});
    expect(crossed, JSON.stringify(vessel)).toHaveLength(crosses);
  }
  expect(crossed[2].grant).toMatchObject({ wiki: "herm", presenter: place });
  expect(crossed[2].grant.face, "no face adds a layer").toBeUndefined();
});

test("RED: the grant opens what the daemon's own door opens the same asker, bag by bag, and nothing wider", async () => {
  const { opts, kh, ctx, mounted, composite } = await standTwoFaces();
  seatRepoReach(ctx.repo, "life-1");
  const catalog = await ctx.repo.find(ctx.catalogUrl);
  for (const slug of ["notes", "herm"]) {
    catalog.change((d: LarDoc) => { d.tiddlers[recipeUri("catalog", slug)] = storedLarRecord(recipeUri("catalog", slug), { "bag-stack": wikiBagUri(slug) }, "test"); });
    // The floor's registry names every layer, and a name there opens none: the door's verifier alone does.
    for (const kind of ["canon", "working", "personal"] as const) await composite.put(mutableLarRecord(floorSlotTitle(slug, kind), { text: "automerge:named" }, "test"), { kind: "lares-verb", requestId: "t" }, { bag: DAEMON_BAG_ID });
  }
  // The same vessel with no face standing: its floor holds one wiki's personal layer.
  const place = `0x${"a".repeat(64)}`, own = wikiSlotUri("notes", "personal");
  const bare = operatorDaemonOptions({ daemonAuth: { placeVerifyingKey: place.slice(2), registerBags: [own] } } as never);
  bare.wireWorkerVerbs!(new VerbTable(), ctx);
  const vessels = { faced: [opts, kh], bare: [bare, await bare.verifierFactory!(ctx)] } as const;
  const opened: string[] = [];
  for (const [vessel, who, local] of [["faced", mounted, true], ["faced", mounted, false], ["faced", "persona", true], ["bare", place, true], ["bare", "persona", true], ["bare", place, false]] as const) {
    const [at, door] = vessels[vessel], cap = makeCapVerify(door as never, who, local);
    for (const slug of ["notes", "herm"]) {
      const grant = await at.grantOf!(ctx, slug, { cap, presenter: who, local, invocation: { requestId: "r1", action: "tiddler-get", args: {} } } as never);
      for (const bag of Object.keys(grant.place.bags)) for (const access of ["read", "edit"] as const) {
        const told = `${vessel} ${who === mounted ? "face" : who === place ? "place" : who} ${local ? "here" : "afar"}: ${access} ${bag}`;
        const granted = [grant.face?.bags, grant.place.bags].some((bags) => bags?.[bag]?.[access].ok);
        expect(granted, told).toBe((await cap(access, bag)).ok);
        if (granted) opened.push(told);
      }
    }
  }
  expect(opened).toEqual(expect.arrayContaining([`faced face here: edit ${wikiSlotUri("herm", "working")}`, `bare place here: edit ${own}`, `bare place here: read ${FLOOR_BAG}`]));
  expect(opened.filter((told) => told.startsWith("faced persona") || told.startsWith("bare place afar"))).toEqual([]);
});

const KEY_VERBS = ["seat-duties"];
// The verbs that close over the mounted face's mint, slot documents or catalog (Aftermath M1 on PR #110).
const MOUNTED_MATERIAL = ["add-bag", "remove-bag", "bag-census", "rotate-recipe", "restamp-bag-tier", "draft"];

test("a content verb refuses a presenter that is not the mounted face, by name", async () => {
  const { registry, call, sibling, mounted } = await standTwoFaces();
  const args = { keys: { bag: BAG, text: "x", ref: "" }, create: { bag: BAG, plane: "persona" }, wiki: { slug: "fence" }, bag: { bag: BAG, wiki: "fence", slug: "fence" } };
  // Silent-zero guard: this fixture lights a face with a catalog and an oracle, so EVERY named verb stands.
  expect(KEY_VERBS.filter((verb) => registry.has(verb))).toEqual(KEY_VERBS);
  expect(MOUNTED_MATERIAL.filter((verb) => registry.has(verb))).toEqual(MOUNTED_MATERIAL);
  expect(registry.seatOf("lar:///carriage.bag.ranks")).toEqual({ verb: "bag-census" }); // the card reaches the fenced verb, never a road past it
  const cases = [["CREATE", args.create], ["init-wiki", args.wiki], ...KEY_VERBS.map((v) => [v, args.keys] as const), ...MOUNTED_MATERIAL.map((v) => [v, args.bag] as const)] as const;
  for (const [verb, a2] of cases) {
    expect(await call(verb, sibling, a2), verb).toMatchObject({ reason: "content-mounted-only" });
    // The fence fails closed: a call that names no presenter refuses too.
    expect(await call(verb, undefined, a2), `${verb} no presenter`).toMatchObject({ reason: "content-mounted-only" });
    // CONTROL: the mounted face's call passes the fence (it may refuse for another reason).
    expect(await call(verb, mounted, a2, true), `${verb} mounted`).not.toMatchObject({ reason: "content-mounted-only" });
    // A sibling's DID on the vessel's own channel refuses too; the channel lends no face. EACH HAT REACHED BY NAME: a lane verb
    // (`FACE_LANE_VERBS`) answers by face instead, and this sibling stands joined but never lit, so it refuses `face-not-open`
    // (a lit sibling's own lane: keyhive `face-lane`).
    // A ONE-SHOT NEVER PRESENTS A SIBLING (Sol 407c H4): with no bound session, a sibling's DID refuses at the fence for every
    // verb; only a session bound to that face reaches its lane (here, joined but never lit, so `face-not-open`).
    expect(await call(verb, sibling, a2, true), `${verb} local sibling, no session`).toMatchObject({ reason: "content-mounted-only" });
    expect(await call(verb, sibling, a2, true, true), `${verb} local sibling, bound session`).toMatchObject({ reason: FACE_LANE_VERBS.has(verb) ? "face-not-open" : "content-mounted-only" });
  }
});

test("the vessel's own channel pushes under a label that names no face: it passes the fence, and the same label synced refuses", async () => {
  const { registry, call } = await standTwoFaces();
  for (const verb of ["switcher-state", "persona-state", "ward-alert"]) {
    expect(registry.has(verb), verb).toBe(true);
    expect(await call(verb, "persona", {}, true), `${verb} local label`).not.toMatchObject({ reason: "content-mounted-only" });
    expect(await call(verb, "persona", {}, false), `${verb} synced label`).toMatchObject({ reason: "content-mounted-only" });
    expect(await call(verb, "did:key:z6MkStranger", {}, true), `${verb} local stranger DID`).toMatchObject({ reason: "content-mounted-only" });
  }
  // A lane verb from a stranger's DID names no face of this island: the face lane never takes it (no `face-not-open`, which
  // names a face of this vessel standing shut), and the fence refuses it.
  for (const verb of FACE_LANE_VERBS) {
    expect(await call(verb, `0x${"11".repeat(32)}`, { bag: BAG }, true), `${verb} local stranger key`).toMatchObject({ reason: "content-mounted-only" });
  }
});

test("THE CENSUS: every daemon verb is fenced unless it stands on the named neutral list, and a new verb is fenced by default", async () => {
  const { registry, call, sibling, siblingBond } = await standTwoFaces();
  const neutral: Readonly<Record<string, string>> = FACE_NEUTRAL_VERBS ?? {};
  // A verb registered after the wiring (the intent door's `intent-view` arrives this way) and named nowhere.
  registry.register("planted-unlisted", async () => ({ verb: "planted-unlisted" }));
  const verbs = registry.list();
  // Silent-zero guard: the census must see the wired registry, every named content verb and the plant among it.
  for (const verb of [...KEY_VERBS, ...MOUNTED_MATERIAL, "CREATE", "init-wiki", "planted-unlisted"]) expect(verbs, verb).toContain(verb);
  // Each neutral entry names a verb this daemon registers, and carries its one-line reason.
  for (const [verb, why] of Object.entries(neutral)) {
    expect(verbs, `neutral ${verb} registers`).toContain(verb);
    expect(why, `neutral ${verb} reason`).toMatch(/^[^\n]{12,}$/);
  }
  // The calendar a votum pays through declares itself on this table: a summary of a sentence at least, and no surface.
  expect(registry.spec("ddate")?.summary ?? "", "ddate spec").toMatch(/^[^\n]{24,}$/);
  expect(registry.spec("ddate")?.surfaces ?? null).toEqual([]);
  // Each neutral verb runs WHOLE for the sibling on arguments it accepts: a refusal of any kind reads as a fence.
  // A sibling's session arrives local, so each neutral verb runs as one.
  const fed = await siblingBond("ab".repeat(32));
  const neutralArgs: Record<string, Record<string, unknown>> = {
    "realm-clock": { realm: "ab".repeat(32) },
    "ddate": { today: { year: 2026, month: 11, day: 21 } },
    "realm-feed": { realm: "ab".repeat(32), writer: fed.leaf, bond: fed.bond, askSig: fed.askSig },
  };
  const open: string[] = [];
  const unfenced: string[] = [];
  for (const verb of verbs) {
    if (Object.hasOwn(neutral, verb)) {
      const refusal = await call(verb, sibling, neutralArgs[verb] ?? {}, true);
      if (refusal !== null) open.push(`${verb}: ${String((refusal as { message?: string }).message ?? refusal)}`);
    } else if ((await call(verb, sibling, {}))?.reason !== "content-mounted-only") unfenced.push(verb);
  }
  expect(unfenced, "verbs neither fenced nor named neutral").toEqual([]);
  expect(open, "neutral verbs that refused the sibling").toEqual([]);
});

test("RED: realm-feed stands neutral, and a sibling feeds as its own leaf through its bond; CONTROL: the mounted face's bond feeds nothing for the sibling", async () => {
  const { call, sibling, siblingBond, mountedBond } = await standTwoFaces();
  const realm = "ef".repeat(32);
  expect(Object.keys(FACE_NEUTRAL_VERBS)).toContain("realm-feed");
  const own = await siblingBond(realm);
  expect(await call("realm-feed", sibling, { realm, writer: own.leaf, bond: own.bond, askSig: own.askSig }, true)).toBeNull();
  const theirs = await mountedBond(realm);
  expect(String((await call("realm-feed", sibling, { realm, writer: theirs.leaf, bond: theirs.bond, askSig: theirs.askSig }, true) as Error)?.message)).toMatch(/writer-not-presenter/);
  // A synced summons naming the sibling and carrying its whole bond feeds nothing.
  expect(String((await call("realm-feed", sibling, { realm, writer: own.leaf, bond: own.bond, askSig: own.askSig }, false) as Error)?.message)).toMatch(/realm-feed-not-local/);
});

test("L2 RED: a lit sibling whose proven planes never mounted (it stands no intent door) clears no intent tiddler, nor any other face tiddler; CONTROL: the mounted face clears both", async () => {
  const { registry, ctxOf, sibling, mounted } = await standTwoFaces();
  const clear = (verb: string, presenter: string): unknown => { try { registry.admitRouted(verb, ctxOf(presenter, true) as never); return null; } catch (e) { return (e as { reason?: string }).reason; } };
  for (const verb of ["intent-issue", "intent-show", "intent-answer"]) {
    expect(clear(verb, sibling), `${verb} for a doorless sibling`).toBe("content-mounted-only");
  }
  expect(clear("intent-issue", mounted)).toBeNull();
  expect(clear("intent-show", mounted)).toBeNull();
});
