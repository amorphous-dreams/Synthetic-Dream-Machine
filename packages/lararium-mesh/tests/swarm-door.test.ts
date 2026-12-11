/**
 * swarm-door — the lei's verbs: show a line, string, restring and unstring a lei.
 *
 * Only a hand issues (a seat refuses `swarm-needs-hand`), only the face's grant key signs (through `SwarmSignerPort`),
 * and with no standing daemon wiki every act refuses by name and writes nothing. Show reads and
 * is open to a seat. Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { describe, expect, test } from "vitest";
import type { LarDoc } from "../src/base-doc.js";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "../src/ed25519-door.js";
import { SWARM_VERB_HAND_CODES, swarmCommand, type SwarmDoorDeps } from "../src/swarm-door.js";
import { putSwarmAct, signSwarmAct, swarmActCid, swarmLeiTitle, readLei, type SignedSwarmAct, type SwarmWikiPort } from "../src/swarm-tiddlers.js";
import { cosignPortWitness, intentPlaneCosignPort } from "../src/ward-cosign-gate.js";
import { faceIntentVerbs } from "../src/intent-verbs.js";
import { makeHandLineage } from "../src/hand-lineage.js";
import { soloCosign } from "./ward-cosign-table.js";

const GROUP = "face-group", HEAD = "a".repeat(40);
const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });

async function stand(over: Partial<SwarmDoorDeps> = {}) {
  const root = await keyed(1), outsider = await keyed(3);
  const tiddlers = new Map<string, string>();
  const wiki: SwarmWikiPort = { read: async (t) => tiddlers.get(t) ?? null, write: async (t, x) => { tiddlers.set(t, x); }, writeNew: async (t, x) => (tiddlers.has(t) ? false : (tiddlers.set(t, x), true)),
    list: async (prefix) => [...tiddlers.keys()].filter((t) => t.startsWith(prefix)) };
  const trust = { hand: (k: string) => k === root.key, vessel: () => false, place: () => false };
  const deps: SwarmDoorDeps = {
    group: GROUP, face: { group: GROUP, grant: (k) => k === root.key }, signer: root, trust, epoch: () => 0, wiki,
    who: { kind: "hand", id: root.key }, cosign: () => soloCosign(GROUP, root), ...over,
  };
  return { deps, tiddlers, wiki, trust, root, outsider };
}

/** The lei the door wrote last under the branch. */
const latestLei = (tiddlers: ReadonlyMap<string, string>): SignedSwarmAct | null => {
  const text = [...tiddlers].filter(([t]) => t.startsWith(swarmLeiTitle("push", "feature/x"))).at(-1)?.[1];
  return text ? JSON.parse(text) as SignedSwarmAct : null;
};
/** A hand-signed lei rested straight into the wiki, past the door: at its own tiddler under the branch, and at the branch's title. */
const rest = async (s: { wiki: SwarmWikiPort; root: { key: string; sign(b: Uint8Array): Promise<string> } }, head: string, after: string | null): Promise<string> => {
  const lei = await signSwarmAct({ act: "lei", group: GROUP, rite: "push", reach: "head", branch: "feature/x", head, after }, s.root);
  await putSwarmAct(s.wiki, `${swarmLeiTitle("push", "feature/x")}/${swarmActCid(lei)}`, lei);
  await putSwarmAct(s.wiki, swarmLeiTitle("push", "feature/x"), lei);
  return swarmActCid(lei);
};

describe("the hand issues a lei", () => {
  test("a bare show lists each line with returns and tip; a named line reads alone", async () => {
    const s = await stand();
    await swarmCommand({ action: "lei-kui", rite: "push", branch: "feature/x", returns: 3, after: null }, s.deps);
    const cid = swarmActCid(latestLei(s.tiddlers)!);
    expect(await swarmCommand({ action: "show" }, s.deps)).toEqual({ leis: [{ rite: "push", branch: "feature/x", lei: { standing: true, reach: "wide", returnsLeft: 3, returns: 3, after: cid } }] });
    expect(await swarmCommand({ action: "show", rite: "push", branch: "feature/x" }, s.deps)).toEqual({ lei: { standing: true, reach: "wide", returnsLeft: 3, returns: 3, after: cid } });
  });
  test("RED: lei-kui lands a hand-signed lei that reads for its branch and head; CONTROL: a later issue, naming the lei it follows, replaces it", async () => {
    const s = await stand();
    const out = await swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: HEAD, after: null }, s.deps);
    expect(out).toMatchObject({ branch: "feature/x", head: HEAD });
    expect(await readLei(s.wiki, { rite: "push", branch: "feature/x", head: HEAD }, s.trust, GROUP, cosignPortWitness(soloCosign(GROUP, s.root)))).toMatchObject({ ok: true });
    const first = latestLei(s.tiddlers);
    const shown = await swarmCommand({ action: "show", rite: "push", branch: "feature/x", head: HEAD }, s.deps) as { lei: { after: string } };
    expect(shown.lei.after).toBe(swarmActCid(first!));
    await swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: HEAD, after: shown.lei.after }, s.deps);
    expect(swarmActCid(latestLei(s.tiddlers)!)).not.toBe(swarmActCid(first!));
    expect(await swarmCommand({ action: "show", rite: "push", branch: "feature/x", head: HEAD }, s.deps)).toMatchObject({ lei: { standing: true } });
  });

  test("RED: a second lei naming an `after` a lei already follows refuses `swarm-lei-forked` and writes nothing, and one naming no lei of the chain refuses `swarm-lei-after-moved`; CONTROL: naming the tip lands", async () => {
    const s = await stand();
    await swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: HEAD, after: null }, s.deps);
    const first = latestLei(s.tiddlers);
    const before = s.tiddlers.size;
    await expect(swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: "b".repeat(40), after: null }, s.deps)).rejects.toMatchObject({ code: "swarm-lei-forked" });
    await expect(swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: "b".repeat(40), after: "9".repeat(64) }, s.deps)).rejects.toMatchObject({ code: "swarm-lei-after-moved" });
    expect(s.tiddlers.size).toBe(before);
    await swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: "b".repeat(40), after: swarmActCid(first!) }, s.deps);
    expect(await readLei(s.wiki, { rite: "push", branch: "feature/x", head: "b".repeat(40) }, s.trust, GROUP, cosignPortWitness(soloCosign(GROUP, s.root)))).toMatchObject({ ok: true });
  });

  test("RED: a rollback (an older lei written again, at its tiddler and at the branch's title) never stands; CONTROL: the chain's tip still does", async () => {
    const s = await stand();
    const witness = cosignPortWitness(soloCosign(GROUP, s.root));
    await swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: HEAD, after: null }, s.deps);
    const g1 = latestLei(s.tiddlers)!;
    await swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: "b".repeat(40), after: swarmActCid(g1) }, s.deps);
    await putSwarmAct(s.wiki, `${swarmLeiTitle("push", "feature/x")}/${swarmActCid(g1)}`, g1);
    await putSwarmAct(s.wiki, swarmLeiTitle("push", "feature/x"), g1);
    expect(await readLei(s.wiki, { rite: "push", branch: "feature/x", head: HEAD }, s.trust, GROUP, witness)).toMatchObject({ ok: false });
    expect(await readLei(s.wiki, { rite: "push", branch: "feature/x", head: "b".repeat(40) }, s.trust, GROUP, witness)).toMatchObject({ ok: true });
  });

  test("RED: two lei that name one `after` read as a fork, and neither stands until a fresh lei names one tip; CONTROL: that fresh lei stands", async () => {
    const s = await stand();
    const witness = cosignPortWitness(soloCosign(GROUP, s.root));
    const [left, right] = [await rest(s, HEAD, null), await rest(s, "b".repeat(40), null)];
    expect(await readLei(s.wiki, { rite: "push", branch: "feature/x", head: HEAD }, s.trust, GROUP, witness)).toEqual({ ok: false, refusal: "forked" });
    expect(await readLei(s.wiki, { rite: "push", branch: "feature/x", head: "b".repeat(40) }, s.trust, GROUP, witness)).toEqual({ ok: false, refusal: "forked" });
    expect(right).not.toBe(left);
    await swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: "c".repeat(40), after: left }, s.deps);
    expect(await readLei(s.wiki, { rite: "push", branch: "feature/x", head: "c".repeat(40) }, s.trust, GROUP, witness)).toMatchObject({ ok: true });
  });

  test("RED: a lei chained onto an orphan (an `after` no lei of the branch's chain carries) never stands; CONTROL: a straight chain stands at its tip alone", async () => {
    const s = await stand();
    const witness = cosignPortWitness(soloCosign(GROUP, s.root));
    await rest(s, HEAD, "7".repeat(64));
    expect(await readLei(s.wiki, { rite: "push", branch: "feature/x", head: HEAD }, s.trust, GROUP, witness)).toMatchObject({ ok: false });
    const c = await stand();
    let after: string | null = null;
    for (const head of ["1", "2", "3"].map((h) => h.repeat(40))) { await swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head, after }, c.deps); after = swarmActCid(latestLei(c.tiddlers)!); }
    expect(await readLei(c.wiki, { rite: "push", branch: "feature/x", head: "3".repeat(40) }, c.trust, GROUP, witness)).toMatchObject({ ok: true });
    for (const head of ["1", "2"].map((h) => h.repeat(40))) expect(await readLei(c.wiki, { rite: "push", branch: "feature/x", head }, c.trust, GROUP, witness)).toEqual({ ok: false, refusal: "head-mismatch" });
  });

  test("RED: `show` advertises `after` only from a standing lei: on a face of two devices a lei the root signed outside the door names none; CONTROL: a one-device face's lei names itself", async () => {
    const other = await keyed(7);
    const s = await stand();
    const lineage = makeHandLineage([{ epoch: 0, signers: [s.root.key], threshold: 1 }])!;
    const doc = { tiddlers: {} } as LarDoc;
    s.deps = { ...s.deps, cosign: () => intentPlaneCosignPort({ group: GROUP, requester: s.root, verbs: faceIntentVerbs(), plane: { doc: () => doc, change: (fn) => fn(doc) },
      face: () => ({ devices: [s.root.key, other.key], rosterCids: ["admit"], admittedAt: new Map([[s.root.key, "admit"], [other.key, "admit"]]), lineage }),
      standing: () => "stands", frontier: () => "0".repeat(64), stoodAt: () => true }) };
    await rest(s, HEAD, null);
    expect(await swarmCommand({ action: "show", rite: "push", branch: "feature/x", head: HEAD }, s.deps)).toMatchObject({ lei: { standing: false, after: null } });
    const c = await stand();
    const cid = await rest(c, HEAD, null);
    expect(await swarmCommand({ action: "show", rite: "push", branch: "feature/x", head: HEAD }, c.deps)).toMatchObject({ lei: { standing: true, after: cid } });
  });

  test("RED: a lei with no head, an empty branch, or no `after` (or one that names no cid) refuses; CONTROL: show of an unissued branch reads not standing", async () => {
    const s = await stand();
    await expect(swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", after: null } as never, s.deps)).rejects.toMatchObject({ code: "swarm-lei-malformed" });
    await expect(swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "", head: HEAD, after: null }, s.deps)).rejects.toMatchObject({ code: "swarm-lei-malformed" });
    await expect(swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: HEAD } as never, s.deps)).rejects.toMatchObject({ code: "swarm-lei-malformed" });
    await expect(swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "feature/x", head: HEAD, after: "not-a-cid" }, s.deps)).rejects.toMatchObject({ code: "swarm-lei-malformed" });
    expect(s.tiddlers.size).toBe(0);
    expect(await swarmCommand({ action: "show", rite: "push", branch: "nope", head: HEAD }, s.deps)).toMatchObject({ lei: { standing: false, refusal: "absent", after: null } });
  });
});

describe("hand, grant and the standing daemon", () => {
  test("RED: a seat issues nothing: each mutating action refuses `swarm-needs-hand` and writes nothing; CONTROL: a seat reads show", async () => {
    const s = await stand({ who: { kind: "seat", id: "lead-a" } });
    for (const req of [{ action: "lei-kui", rite: "push", reach: "head", branch: "b", head: HEAD, after: null }] as const) {
      await expect(swarmCommand(req, s.deps), req.action).rejects.toMatchObject({ code: "swarm-needs-hand" });
    }
    expect(s.tiddlers.size).toBe(0);
    expect(await swarmCommand({ action: "show" }, s.deps)).toEqual({ leis: [] });
  });

  test("RED: a signer the face never granted refuses `swarm-signer-not-grant`; CONTROL: the granted signer lands", async () => {
    const s = await stand();
    const bad = await stand({});
    await expect(swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "b", head: HEAD, after: null }, { ...bad.deps, signer: s.outsider })).rejects.toMatchObject({ code: "swarm-signer-not-grant" });
    await expect(swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "b", head: HEAD, after: null }, s.deps)).resolves.toMatchObject({ branch: "b" });
  });

  test("RED: with no standing daemon wiki every action refuses by name and writes nothing; CONTROL: the same request lands once the wiki stands", async () => {
    const { wiki: _wiki, ...bare } = (await stand()).deps;
    const noWiki = bare as SwarmDoorDeps;
    for (const req of [{ action: "show" }, { action: "lei-kui", rite: "push", reach: "head", branch: "b", head: HEAD, after: null }] as const) {
      await expect(swarmCommand(req, noWiki), req.action).rejects.toMatchObject({ code: "swarm-no-daemon", message: expect.stringContaining("no standing daemon: swarm controls need the founded wiki") });
    }
    await expect(swarmCommand({ action: "lei-kui", rite: "push", reach: "head", branch: "b", head: HEAD, after: null }, (await stand()).deps)).resolves.toMatchObject({ branch: "b" });
  });

  test("RED: the hand codes name the three mutating verbs and leave show open; CONTROL: every code reads swarm-needs-hand", () => {
    expect(SWARM_VERB_HAND_CODES).toEqual({ "swarm-lei-kui": "swarm-needs-hand", "swarm-lei-unstring": "swarm-needs-hand", "swarm-lei-restring": "swarm-needs-hand" });
    expect(Object.hasOwn(SWARM_VERB_HAND_CODES, "swarm-show")).toBe(false);
  });
});
