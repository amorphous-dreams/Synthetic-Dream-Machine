/**
 * wiki-grant — THE GRANT THE WORN DAEMON-FACE WIKI READS FOR A WIKI'S OWN ISLAND. Shared code both vessels run; the real island serves
 * under it in `lararium-node/tests/wiki-island-serves-under-a-grant.test.ts` and behind the browser's pool in
 * `lararium-browser/tests/browser-wiki-grant.test.ts`.
 *
 *   C1  the grant asks each bag of the wiki's stack once for a read and once for a write, and crosses a port whole
 *   C2  a locked face grants nothing, and neither does a place with no reach standing
 *   C3  the herm's grant takes the shape every wiki's takes
 *   C4  a cap or a Kahu read that breaks crosses as a fault, never as a denial
 *   C5  the Kahu facts decide house canon past the port as they decide it here
 *   C6  the vessel's one answerer tells a standing reach, a turned one and an absent one apart, and a session's island reaches none
 *   C8  every grant starts from the place; a face adds its layer above, no face leaves the place alone, and an absent verifier grants nothing
 *   C7  a face that leaves turns its own mark and no sibling's; a daemon island's new life turns them all
 */
import { describe, expect, test } from "vitest";
import { requireKahuReach } from "@lararium/mesh/kahu-canon-reach";
import { LARES_DOC_URI } from "@lararium/mesh/lar-uris";
import type { WikiGrantFace, WikiMsg_GrantAnswer } from "@lararium/mesh/island-protocol";
import { answerWikiIslandAsks, hearRepoReach, repoReach, seatRepoReach, seatRepoWear } from "@lararium/mesh/repo-wear";
import { recipeFloorStack, wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { kahuHand, strangerHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";
import { makeDaemonBehavior } from "../src/daemon-behavior.js";
import { makeCapVerify } from "../src/verb-local-dispatch.js";
import { wikiGrantOf, type WikiGrantFaceInput, type WikiGrantInput } from "../src/wiki-grant.js";

/** A place that holds nothing here, beneath a face whose cap says yes to all: each test names what it changes. */
const input = (face: Partial<WikiGrantFaceInput> = {}, over: Partial<WikiGrantInput> = {}): WikiGrantInput => ({
  recipe: { wikiSlug: "notes" }, place: { key: "place-key", cap: async () => ({ ok: false, reason: "waking-floor: lightAFace" }) },
  face: { group: "group-a", under: "reach-1", locked: false, presenter: "asker", cap: async () => ({ ok: true }), ...face }, ...over,
});

describe("the grant for one asker in one wiki", () => {
  test("C1 RED: every bag of the stack answers for a read and a write, and the whole crosses a port", async () => {
    const asked: string[] = [];
    const grant = await wikiGrantOf(input({
      cap: async (access, bag) => { asked.push(`${access} ${bag}`); return access === "read" ? { ok: true } : { ok: false, reason: "no seat" }; },
      kahuReach: await kahuHand(), worn: { ordinal: 1, presenter: "asker", group: "group-a" },
    }, { asker: "seat", realmLabels: [{ owner: "elyncia", slug: "notes" }] }));
    const stack = recipeFloorStack({ wikiSlug: "notes" });
    expect(Object.keys(grant.face!.bags).sort()).toEqual([...stack].sort());
    expect(asked).toHaveLength(stack.length * 2);
    expect(grant).toMatchObject({ wiki: "notes", place: { key: "place-key" }, face: { group: "group-a", under: "reach-1" }, presenter: "asker", gate: wikiBagUri("notes"), asker: "seat" });
    expect(grant.face!.bags[wikiSlotUri("notes", "working")]).toEqual({ read: { ok: true }, admin: { ok: false, reason: "no seat" } });
    expect(structuredClone(grant)).toEqual(grant);
  });

  test("C2 RED: a locked face grants nothing, and neither does a place with no reach standing; no cap gets asked", async () => {
    let asks = 0;
    const cap: WikiGrantFaceInput["cap"] = async () => { asks++; return { ok: true }; };
    await expect(wikiGrantOf(input({ cap, locked: true }))).rejects.toMatchObject({ reason: "face-locked" });
    await expect(wikiGrantOf(input({ cap, under: null }))).rejects.toMatchObject({ reason: "wiki-grant-unread" });
    expect(asks).toBe(0);
  });

  test("C3 RED: the herm's grant takes the shape every wiki's takes", async () => {
    const [herm, notes] = [await wikiGrantOf(input({}, { recipe: { wikiSlug: "herm" } })), await wikiGrantOf(input())];
    expect(Object.keys(herm).sort()).toEqual(Object.keys(notes).sort());
    expect(Object.keys(herm.place.bags)).toEqual(expect.arrayContaining([wikiSlotUri("herm", "working")]));
  });

  test("C8 RED: every grant starts from the place; with no face it stands alone, and an absent verifier grants nothing", async () => {
    const working = wikiSlotUri("herm", "working"), personal = wikiSlotUri("herm", "personal"), recipe = { wikiSlug: "herm" };
    const place: WikiGrantInput["place"] = { key: "place-key", cap: async (_a, bag) => (bag === working ? { ok: true } : { ok: false, reason: "waking-floor: lightAFace" }) };
    const alone = await wikiGrantOf({ recipe, place });
    expect(alone.face).toBeUndefined();
    expect(alone.presenter).toBe("place-key");
    expect(alone.place.bags[working]).toEqual({ read: { ok: true }, admin: { ok: true } });
    expect(alone.place.bags[personal]!.read).toEqual({ ok: false, reason: "waking-floor: lightAFace" });
    // A worn face adds a layer and leaves the place's own as it lay.
    const { face, ...beneath } = await wikiGrantOf(input({}, { recipe, place }));
    expect(face).toBeDefined();
    expect({ ...beneath, presenter: "place-key" }).toEqual(alone);
    // The Anon floor takes that seat where no face does, and never beside one.
    const floor: WikiGrantInput["floor"] = async (_a, bag) => (bag === personal ? { ok: true } : { ok: false });
    const { floor: laid, ...under } = await wikiGrantOf({ recipe, place, floor });
    expect(laid![personal]!.admin).toEqual({ ok: true });
    expect(under).toEqual(alone);
    expect((await wikiGrantOf(input({}, { recipe, place, floor }))).floor).toBeUndefined();
    // The dispatcher's own stand-in for an absent verifier says yes to all; the grant carries none of it.
    const unverified = await wikiGrantOf({ recipe, place: { key: "place-key", cap: makeCapVerify(undefined, "place-key") } });
    expect(Object.values(unverified.place.bags).filter((b) => b.read.ok || b.admin.ok)).toEqual([]);
  });

  test("C4 RED: a broken read crosses as a fault, and a bag that seats late answers its second ask", async () => {
    let first = true;
    const working = wikiSlotUri("notes", "working"), canon = wikiBagUri("notes");
    const grant = await wikiGrantOf(input({
      cap: async (access, bag) => {
        if (bag === canon) throw new Error("hive-unread");
        if (bag === working && access === "read" && first) { first = false; return { ok: false, kind: "bag-not-registered", bagUrl: bag }; }
        return { ok: true };
      },
      kahuReach: () => { throw new Error("board-unread"); },
    }));
    expect(grant.face!.bags[canon]!.read).toEqual({ ok: false, fault: true, reason: "hive-unread" });
    expect(grant.face!.bags[working]!.read).toEqual({ ok: true });
    expect(grant.face!.kahu).toEqual({ fault: "board-unread" });
  });

  test("C5 RED: the Kahu facts decide house canon past the port as they decide it here", async () => {
    const past = async (kahuReach: NonNullable<WikiGrantFaceInput["kahuReach"]>): Promise<WikiGrantFace["kahu"]> => structuredClone((await wikiGrantOf(input({ kahuReach }))).face!.kahu);
    const kahu = await past(await kahuHand()), stranger = await past(await strangerHand("admitted-not-joined")), none = await past(await strangerHand("no-cabal"));
    const reach = (facts: WikiGrantFace["kahu"]) => requireKahuReach(LARES_DOC_URI, () => facts as never, "tiddler-put");
    await expect(reach(kahu)).resolves.toBeUndefined();
    await expect(reach(stranger)).rejects.toMatchObject({ reason: "kahu-reach" });
    await expect(reach(none)).rejects.toMatchObject({ reason: "kahu-reach" });
  });
});

describe("the vessel's one answerer", () => {
  const port = () => {
    const said: Array<Record<string, unknown>> = [];
    let hear: (msg: unknown) => void = () => {};
    return { said, ask: async (msg: unknown) => { hear(msg); await new Promise((r) => setImmediate(r)); return said.at(-1); },
      port: { post: (msg: unknown) => { said.push(msg as Record<string, unknown>); }, listen: (cb: (msg: unknown) => void) => { hear = cb; return () => { hear = () => {}; }; } } };
  };

  test("C6 RED: a standing reach, a turned one and an absent one read apart; a session's island reaches none", async () => {
    const repo = {}, wiki = port(), session = port();
    answerWikiIslandAsks(wiki.port, repo); answerWikiIslandAsks(session.port, null);
    const standing = async (p: ReturnType<typeof port>, under: string) => ((await p.ask({ type: "wiki:grant-ask", requestId: "g", under })) as unknown as WikiMsg_GrantAnswer).standing;
    expect(await standing(wiki, "reach-1/asker/0")).toBe("unavailable");
    const off = seatRepoReach(repo, "reach-1"), mark = repoReach(repo, "asker")!;
    expect(await standing(wiki, mark)).toBe("stands");
    seatRepoReach(repo, "reach-2");
    expect(await standing(wiki, mark)).toBe("stale");
    off();   // an older daemon that goes late takes nothing down
    const now = repoReach(repo, "asker")!;
    expect(await standing(wiki, now)).toBe("stands");
    expect(await standing(session, now)).toBe("unavailable");

    const ask = { type: "daemon:wear-actor-request", requestId: "w", face: "group-a", documentId: "d", replica: "r" };
    expect(await wiki.ask(ask)).toEqual({ type: "daemon:wear-actor-result", requestId: "w", refusal: "worn-face-unwritable" });
    seatRepoWear(repo, { actor: async (face, doc, replica) => `${face}/${doc}/${replica}` });
    expect(await wiki.ask(ask)).toEqual({ type: "daemon:wear-actor-result", requestId: "w", actor: "group-a/d/r" });
    expect(await session.ask(ask)).toMatchObject({ refusal: "worn-face-unwritable" });
  });
});

describe("the daemon island names the reach it gives", () => {
  test("C7 RED: a face that leaves turns its own mark, on its own Repo and by its word to the vessel; a new life turns every mark", async () => {
    const island = {}, vessel = {};
    let settled: (() => void) | null = null, answer: "stands" | "stale" | "unavailable" | null = null, hear: (msg: unknown) => void = () => {};
    const wiki = { getTiddlerText: () => "", getTiddler: () => undefined, filterTiddlers: () => [], addEventListener: () => {}, removeEventListener: () => {} };
    const post = (msg: { type: string }) => { if (msg.type === "daemon:reach-stands") hearRepoReach(vessel, msg as never); if (msg.type === "daemon:face-settled") settled?.(); };
    const ctx = { repo: island, tw5: { $tw: { wiki } }, composite: {}, recipe: { wikiSlug: "daemon" }, post } as never;
    const boot = async () => {
      const behavior = makeDaemonBehavior({ onHostMessage: async () => {}, verifierFactory: async () => { throw new Error("the rig stops the boot here"); } });
      await expect(Promise.resolve().then(() => behavior.onEa(ctx))).rejects.toThrow("the rig stops the boot here");
      return behavior;
    };
    answerWikiIslandAsks({ post: (msg) => { answer = (msg as WikiMsg_GrantAnswer).standing; }, listen: (cb) => { hear = cb; return () => {}; } }, vessel);
    const standing = (under: string) => { hear({ type: "wiki:grant-ask", requestId: "g", under }); return answer; };

    const behavior = await boot();
    const [mounted, sibling] = [repoReach(island, "0xAA")!, repoReach(island, "bb")!];
    expect(mounted).not.toBe(sibling);
    // One key reads one mark, however a door spells it.
    expect(repoReach(vessel, "aa")).toBe(mounted);
    expect([standing(mounted), standing(sibling)]).toEqual(["stands", "stands"]);
    const left = new Promise<void>((resolve) => { settled = resolve; });
    behavior.onSignal!("daemon:face-drop", { type: "daemon:face-drop", atomKey: "0xbb" }, ctx);
    const between = repoReach(island, "bb")!;
    await left;
    expect([standing(mounted), standing(sibling)]).toEqual(["stands", "stale"]);
    // A grant read while the face was leaving goes with it.
    expect(standing(between)).toBe("stale");
    expect(repoReach(vessel, "bb")).toBe(repoReach(island, "bb"));
    await boot();
    expect([standing(mounted), standing(repoReach(island, "aa")!)]).toEqual(["stale", "stands"]);
  });
});
