/**
 * rite-verbs — the store door names the rite's entries (road L45d): `rite-begin` returns the rite's lei and rests the guest half of
 * its tessera, `rite-land` rests the host half, `rite-receipts` lists the halves and runs conferre. Each acts as a face; none
 * reads hand-only, since the lei carries the grant; with no standing daemon wiki each refuses by name before it loads a face.
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { expect, test } from "vitest";
import { STORE_DOOR_FACE_VERBS, STORE_DOOR_HAND_CODES, STORE_DOOR_HAND_ONLY_ACTS, STORE_DOOR_VERBS, entryRefusalName, storeDoorReactors, type StoreDoorDeps } from "../src/store-door-verbs.js";
import { storeVerbGatesFirst, storeVerbNeedsWard } from "../src/ward-credential.js";
import { beginLitFaces, litOfferFaces, offerVouchesOf, refuseStandingBegin, standingKukuluBegins, supersedeBegins, tesseraFaceRefusal } from "../src/commands/rite.js";
import { kukuluRiteOver } from "../src/kukulu-lei-seat.js";
import { HandStoreRefused } from "@lararium/mesh/hand-store-refused";
import { checkReturn, signHandStoreAct, handStoreActCid, handStoreLeiRecordTitle, handStoreLeiReturnedPrefix, handStoreLeiReturnedTitle, type HandStoreTrust, type HandStoreWikiPort } from "@lararium/mesh/hand-store-tiddlers";
import { abandonRite, beginChecked, conferre, landRite, pendingBegins } from "@lararium/mesh/hand-store-tessera";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";

const ENTRIES = ["rite-begin", "rite-land", "rite-receipts", "rite-offer"] as const;

test("RED (the-lei-sets-down-a-begun-half): the abandon is a store-door entry acting as a face that rides the lei as the spending entries do: no hand-only act, no hand code, no ward route; CONTROL: the four spending entries stay open to a seat", () => {
  expect(STORE_DOOR_VERBS as readonly string[]).toContain("rite-abandon");
  expect(STORE_DOOR_FACE_VERBS.has("rite-abandon")).toBe(true);
  expect(STORE_DOOR_HAND_ONLY_ACTS.has("rite-abandon")).toBe(false);
  expect(STORE_DOOR_HAND_CODES.has("rite-abandon")).toBe(false);
  expect(storeVerbNeedsWard("rite-abandon", {})).toBe(false);
  for (const entry of ENTRIES) expect(STORE_DOOR_HAND_ONLY_ACTS.has(entry), entry).toBe(false);
});

test("RED: every rite entry is a store-door verb, each acting as a face; CONTROL: a seat may run each, and none asks a ward route", () => {
  for (const entry of ENTRIES) {
    expect(STORE_DOOR_VERBS as readonly string[], entry).toContain(entry);
    expect(STORE_DOOR_FACE_VERBS.has(entry as never), entry).toBe(true);
    // The lei carries the grant: the hand strung it (a ward act), and the rite spends it.
    expect(STORE_DOOR_HAND_ONLY_ACTS.has(entry), entry).toBe(false);
    expect(storeVerbNeedsWard(entry, {}), entry).toBe(false);
    expect(storeVerbGatesFirst(entry), entry).toBe(false);
  }
});

test("RED: with no standing daemon wiki every rite entry refuses by name and loads no face; CONTROL: the refusal rides the entry's own name", async () => {
  const deps: StoreDoorDeps = { storageDir: "/tmp/unused", sealHome: "/tmp/unused-seal", repo: {} as StoreDoorDeps["repo"] };
  const entries = storeDoorReactors(deps);
  const worn = { worn: { ordinal: 0, presenter: `0x${"b1".repeat(32)}` } } as never;
  for (const [entry, args] of [["rite-begin", { rite: "kukulu", branch: "main", head: "a".repeat(40) }], ["rite-land", { tessera: "c".repeat(64), head: "a".repeat(40) }], ["rite-abandon", { tessera: "c".repeat(64) }], ["rite-receipts", {}]] as const) {
    const out = await entries[entry](args, worn);
    expect(out["refused"], entry).toContain("no standing daemon: a rite's records need the founded wiki");
    expect(out["refusal"], entry).toBe(`${entry}-refused`);
  }
});

test("RED: the offer gathers every lit face's line, one face each in the lit set's order and named by ordinal; CONTROL: no lit face, or a face whose log reads unloadable, refuses by name", async () => {
  const loaded: number[] = [];
  const face = async (ordinal: number) => { loaded.push(ordinal); if (ordinal === 5) throw new Error("no log"); return { group: `g${ordinal}`, trust: { hand: () => true, vessel: () => true }, ward: { accepts: () => true } }; };
  const faces = await litOfferFaces([0, 2], face);
  expect(loaded).toEqual([0, 2]);
  expect(faces.map((f) => [f.name, f.group])).toEqual([["h0", "g0"], ["h2", "g2"]]);
  await expect(litOfferFaces([], face)).rejects.toMatchObject({ code: "lit-faces-empty" });
  await expect(litOfferFaces([0, 5], face)).rejects.toMatchObject({ code: "face-log-unreadable", message: expect.stringContaining("h5") });
});

test("RED: a kūkulu checks every lit face before it begins any, each spending that face's own lei; a face whose lei is missing waits by name; CONTROL: every face waiting refuses by the lei's reading, another reading refuses the whole begin naming that face with nothing begun, and no lit face refuses", async () => {
  let began: number[] = [];
  const check = (missing: readonly number[], other: number | null = null) => async (ordinal: number) => {
    if (ordinal === other) throw new HandStoreRefused("lei-returned", "spent");
    if (missing.includes(ordinal)) throw new HandStoreRefused("lei-absent", `no lei of h${ordinal}`);
    return ordinal;
  };
  const begin = async (ordinal: number) => { began.push(ordinal); return { tessera: String(ordinal).repeat(64), lei: "l", n: 1, begun: "b" }; };
  expect(await beginLitFaces([0, 1, 2], check([1]), begin)).toEqual({
    rite: "kukulu", faces: [{ face: "h0", ordinal: 0, tessera: "0".repeat(64), lei: "l", n: 1, begun: "b" }, { face: "h2", ordinal: 2, tessera: "2".repeat(64), lei: "l", n: 1, begun: "b" }], waits: ["h1"],
  });
  expect(began).toEqual([0, 2]);
  began = [];
  await expect(beginLitFaces([0, 1], check([0, 1]), begin)).rejects.toMatchObject({ code: "lei-absent", message: expect.stringContaining("h0, h1") });
  await expect(beginLitFaces([0, 1, 2], check([], 1), begin)).rejects.toMatchObject({ code: "lei-returned", message: expect.stringContaining("h1") });
  await expect(beginLitFaces([], check([]), begin)).rejects.toMatchObject({ code: "lit-faces-empty" });
  expect(began).toEqual([]);
});

/**
 * THE SEAM, measured live on a three-face house: the kukulu lei the hand signed stands as the operator's consent, so each lent
 * face's begin spends one return of its own lei and rests its guest half with no receipt on the shared hand store wiki. The restand's
 * tessera par stays the after-the-fact verdict.
 */
test("RED: three lit faces each hold a kukulu lei and no receipt stands for the tree: the kūkulu begin spends one return per face and rests three guest halves; CONTROL: an exhausted lei still refuses", async () => {
  const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
  const house = async () => {
    const entries = new Map<string, string>();
    const wiki: HandStoreWikiPort = { read: async (t) => entries.get(t) ?? null, write: async (t, x) => { entries.set(t, x); }, writeNew: async (t, x) => (entries.has(t) ? false : (entries.set(t, x), true)),
      list: async (prefix) => [...entries.keys()].filter((t) => t.startsWith(prefix)) };
    const faces: { group: string; trust: HandStoreTrust; atom: Awaited<ReturnType<typeof keyed>>; lei: string }[] = [];
    for (const ordinal of [0, 1, 2]) {
      const group = `face-group-${ordinal}`, hand = await keyed(10 + ordinal), atom = await keyed(20 + ordinal);
      const trust: HandStoreTrust = { hand: (k) => k === hand.key, vessel: (k) => k === atom.key };
      const lei = await signHandStoreAct({ act: "lei", group, rite: "kukulu", branch: "develop", after: null, reach: "wide", returns: 2 }, hand);
      await wiki.write(handStoreLeiRecordTitle("kukulu", "develop", handStoreActCid(lei)), JSON.stringify(lei));
      faces.push({ group, trust, atom, lei: handStoreActCid(lei) });
    }
    const at = { rite: "kukulu" as const, branch: "develop", head: "a".repeat(40), tree: "b".repeat(40) };
    const check = (ordinal: number) => checkReturn(wiki, at, faces[ordinal]!.trust, faces[ordinal]!.group, faces[ordinal]!.atom, { accepts: () => true });
    const kukulu = (lent: readonly number[] = [0, 1, 2]) => beginLitFaces(lent, check, (c) => beginChecked(wiki, c));
    const claimed = () => faces.map((f) => [...entries.keys()].filter((t) => t.startsWith(handStoreLeiReturnedPrefix(f.lei))).length);
    const guests = () => [...entries.keys()].filter((t) => t.endsWith("/guest")).length;
    return { entries, faces, kukulu, claimed, guests };
  };
  const h = await house();
  const begun = await h.kukulu();
  expect(begun.waits).toEqual([]);
  expect(begun.faces.map((f) => [f.face, f.lei, f.n])).toEqual(h.faces.map((f, i) => [`h${i}`, f.lei, 1]));
  expect([h.claimed(), h.guests()]).toEqual([[1, 1, 1], 3]);
  // RED: h2's returns ran out, so the begin refuses naming h2 and claims no face's return nor rests any guest half.
  const spent = await house();
  for (const n of [1, 2]) spent.entries.set(handStoreLeiReturnedTitle(spent.faces[2]!.lei, n), "{}");
  await expect(spent.kukulu()).rejects.toMatchObject({ code: "lei-returns-spent", message: expect.stringContaining("h2") });
  expect([spent.claimed(), spent.guests()]).toEqual([[0, 0, 2], 0]);
  // CONTROL: a face with no lei of its own waits by name, and the others claim.
  const absent = await house();
  for (const t of [...absent.entries.keys()]) if (t === handStoreLeiRecordTitle("kukulu", "develop", absent.faces[1]!.lei)) absent.entries.delete(t);
  expect((await absent.kukulu()).waits).toEqual(["h1"]);
  expect([absent.claimed(), absent.guests()]).toEqual([[1, 0, 1], 2]);
});

/**
 * ONE BEGIN PER RAISE (gate 2, beta-release-zero): a kūkulu begun and never landed (a Ctrl+C at the census, the light or the
 * admit) reads as each lit face's guest half standing unlanded on its line, and a second begin spends nothing more.
 */
test("RED: a kūkulu begun and never landed reads each lit face's guest half standing on its line, and a second begin refuses `rite-begun-stands` before any return is claimed; CONTROL: a landed face reads nothing standing, and another line reads none", async () => {
  const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
  const entries = new Map<string, string>();
  const wiki: HandStoreWikiPort = { read: async (t) => entries.get(t) ?? null, write: async (t, x) => { entries.set(t, x); }, writeNew: async (t, x) => (entries.has(t) ? false : (entries.set(t, x), true)),
    list: async (prefix) => [...entries.keys()].filter((t) => t.startsWith(prefix)) };
  const faces: { group: string; trust: HandStoreTrust; atom: Awaited<ReturnType<typeof keyed>>; lei: string }[] = [];
  for (const ordinal of [0, 1]) {
    const group = `face-group-${ordinal}`, hand = await keyed(30 + ordinal), atom = await keyed(40 + ordinal);
    const trust: HandStoreTrust = { hand: (k) => k === hand.key, vessel: (k) => k === atom.key };
    const lei = await signHandStoreAct({ act: "lei", group, rite: "kukulu", branch: "develop", after: null, reach: "wide", returns: 3 }, hand);
    await wiki.write(handStoreLeiRecordTitle("kukulu", "develop", handStoreActCid(lei)), JSON.stringify(lei));
    faces.push({ group, trust, atom, lei: handStoreActCid(lei) });
  }
  const head = "a".repeat(40);
  const at = { rite: "kukulu" as const, branch: "develop", head, tree: "b".repeat(40) };
  const red = async (ordinal: number) => (await conferre(wiki, faces[ordinal]!.trust, faces[ordinal]!.group)).red;
  const claimed = () => faces.map((f) => [...entries.keys()].filter((t) => t.startsWith(handStoreLeiReturnedPrefix(f.lei))).length);
  const begin = async () => {
    refuseStandingBegin(await standingKukuluBegins([0, 1], red, "develop"));
    return beginLitFaces([0, 1], (o) => checkReturn(wiki, at, faces[o]!.trust, faces[o]!.group, faces[o]!.atom, { accepts: () => true }), (c) => beginChecked(wiki, c));
  };
  const first = await begin();
  const standing = await standingKukuluBegins([0, 1], red, "develop");
  expect(standing).toEqual(first.faces.map((f) => ({ face: f.face, ordinal: f.ordinal, tessera: f.tessera, branch: "develop", head })));
  // RED: the re-run's begin refuses by name and claims no second return.
  await expect(begin()).rejects.toMatchObject({ code: "rite-begun-stands", message: expect.stringContaining(first.faces[0]!.tessera) });
  expect(claimed()).toEqual([1, 1]);
  // CONTROL: another line reads none; a face whose half landed reads nothing standing.
  expect(await standingKukuluBegins([0, 1], red, "main")).toEqual([]);
  await landRite(wiki, { tessera: first.faces[0]!.tessera, head }, faces[0]!.trust, faces[0]!.group, faces[0]!.atom);
  expect((await standingKukuluBegins([0, 1], red, "develop")).map((s) => s.face)).toEqual(["h1"]);
  await landRite(wiki, { tessera: first.faces[1]!.tessera, head }, faces[1]!.trust, faces[1]!.group, faces[1]!.atom);
  expect(await standingKukuluBegins([0, 1], red, "develop")).toEqual([]);
  // CONTROL: once every half landed, the next raise begins afresh (one return more per face).
  const second = await begin();
  expect(second.faces.map((f) => f.n)).toEqual([2, 2]);
  // RED: THE HAND SETS A STALE HALF DOWN: no return spends, the line frees, and conferre reads it abandoned, never landed-absent.
  for (const f of second.faces) await abandonRite(wiki, { tessera: f.tessera }, faces[f.ordinal]!.trust, faces[f.ordinal]!.group, faces[f.ordinal]!.atom);
  expect(claimed()).toEqual([2, 2]);
  expect(await standingKukuluBegins([0, 1], red, "develop")).toEqual([]);
  expect(await pendingBegins(wiki, "kukulu", "develop")).toEqual([]);
  const read = await conferre(wiki, faces[0]!.trust, faces[0]!.group);
  expect(read.red.filter((t) => t.red === "landed-absent")).toEqual([]);
  expect(read.abandoned.map((t) => t.tessera)).toEqual([second.faces[0]!.tessera]);
  // CONTROL: the fresh begin proceeds over the set-down halves, one return more per face.
  expect((await begin()).faces.map((f) => f.n)).toEqual([3, 3]);
});

/**
 * KUKULU-SUPERSEDES-A-STALE-BEGIN: a kūkulu over a newer head names the halves it read as never landed (the host read the vessel
 * standing on the image the begin left), and its begin sets each down as the face that carries it before the fresh begin, so one
 * stopped restand never blocks the next behind a hand act.
 */
test("RED: a begin naming the stale halves it supersedes sets each down as its own face (`by: kukulu`, naming the new head), spends nothing for them, and the fresh begin at the new head proceeds under the same lei; CONTROL: a named tessera no longer pending is passed, and an unnamed stale half still refuses `rite-begun-stands`", async () => {
  const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
  const entries = new Map<string, string>();
  const wiki: HandStoreWikiPort = { read: async (t) => entries.get(t) ?? null, write: async (t, x) => { entries.set(t, x); }, writeNew: async (t, x) => (entries.has(t) ? false : (entries.set(t, x), true)),
    list: async (prefix) => [...entries.keys()].filter((t) => t.startsWith(prefix)) };
  const faces: { group: string; trust: HandStoreTrust; atom: Awaited<ReturnType<typeof keyed>>; lei: string }[] = [];
  for (const ordinal of [0, 1]) {
    const group = `face-group-${ordinal}`, hand = await keyed(50 + ordinal), atom = await keyed(60 + ordinal);
    const trust: HandStoreTrust = { hand: (k) => k === hand.key, vessel: (k) => k === atom.key };
    const lei = await signHandStoreAct({ act: "lei", group, rite: "kukulu", branch: "develop", after: null, reach: "wide", returns: 3 }, hand);
    await wiki.write(handStoreLeiRecordTitle("kukulu", "develop", handStoreActCid(lei)), JSON.stringify(lei));
    faces.push({ group, trust, atom, lei: handStoreActCid(lei) });
  }
  const A = "a".repeat(40), B = "b".repeat(40);
  const beginAt = async (head: string) => {
    refuseStandingBegin((await pendingBegins(wiki, "kukulu", "develop")).map((p) => ({ ...p, face: `h${faces.findIndex((f) => f.group === p.group)}` })));
    const at = { rite: "kukulu" as const, branch: "develop", head, tree: "1".repeat(40) };
    return beginLitFaces([0, 1], (o) => checkReturn(wiki, at, faces[o]!.trust, faces[o]!.group, faces[o]!.atom, { accepts: () => true }), (c) => beginChecked(wiki, c));
  };
  const claimed = () => faces.map((f) => [...entries.keys()].filter((t) => t.startsWith(handStoreLeiReturnedPrefix(f.lei))).length);
  const faceOf = new Map(faces.map((f, i) => [f.group, `h${i}`]));
  const faceAt = async (ordinal: number) => ({ trust: faces[ordinal]!.trust, group: faces[ordinal]!.group, vessel: faces[ordinal]!.atom });
  const stale = await beginAt(A);
  // CONTROL: unnamed, the stale halves still refuse the fresh begin by name, and nothing more spends.
  await expect(beginAt(B)).rejects.toMatchObject({ code: "rite-begun-stands" });
  expect(claimed()).toEqual([1, 1]);
  const named = [...stale.faces.map((f) => f.tessera), "9".repeat(64)];
  const down = await supersedeBegins(wiki, named, B, "develop", faceOf, faceAt);
  expect(down).toEqual(stale.faces.map((f) => ({ face: f.face, tessera: f.tessera, head: A })));
  expect(claimed()).toEqual([1, 1]);
  expect(await pendingBegins(wiki, "kukulu", "develop")).toEqual([]);
  expect((await conferre(wiki, faces[0]!.trust, faces[0]!.group)).abandoned.map((t) => t.tessera)).toEqual([stale.faces[0]!.tessera]);
  const fresh = await beginAt(B);
  expect(fresh.faces.map((f) => [f.lei, f.n])).toEqual(faces.map((f) => [f.lei, 2]));
  // A RETRY naming the same halves (a refill re-ran the begin) sets nothing down twice.
  expect(await supersedeBegins(wiki, named, B, "develop", faceOf, faceAt)).toEqual([]);
});

/**
 * THE SECOND READ (gate 2): the debt reads by raw entries, so a face shut or rehived since its begin still refuses a second begin;
 * the resting offer reads back as its vouches, each named by face, so the host reuses it only where it matches the pending
 * halves; and the pūlama's begin over one offer is idempotent, so a refused composition
 * and its retry spend one return.
 */
test("RED: a face rehived since its begin (its old half verifies under no trust it holds now) still refuses a second begin by its raw entry, naming the group and the hand's abandon that sets it down", async () => {
  const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
  const entries = new Map<string, string>();
  const wiki: HandStoreWikiPort = { read: async (t) => entries.get(t) ?? null, write: async (t, x) => { entries.set(t, x); }, writeNew: async (t, x) => (entries.has(t) ? false : (entries.set(t, x), true)),
    list: async (prefix) => [...entries.keys()].filter((t) => t.startsWith(prefix)) };
  const hand = await keyed(50), atom = await keyed(51);
  const trust: HandStoreTrust = { hand: (k) => k === hand.key, vessel: (k) => k === atom.key };
  const lei = await signHandStoreAct({ act: "lei", group: "old-group", rite: "kukulu", branch: "develop", after: null, reach: "wide", returns: 3 }, hand);
  await wiki.write(handStoreLeiRecordTitle("kukulu", "develop", handStoreActCid(lei)), JSON.stringify(lei));
  const at = { rite: "kukulu" as const, branch: "develop", head: "a".repeat(40), tree: "b".repeat(40) };
  const begun = await beginChecked(wiki, await checkReturn(wiki, at, trust, "old-group", atom, { accepts: () => true }));
  // The face rehived: its new group's trust reads nothing standing, and the raw debt still names the old half.
  const rehivedRed = async () => (await conferre(wiki, { hand: () => false, vessel: () => false }, "new-group")).red;
  expect(await standingKukuluBegins([0], rehivedRed, "develop")).toEqual([]);
  const debt = await pendingBegins(wiki, "kukulu", "develop");
  expect(() => refuseStandingBegin(debt)).toThrow(expect.objectContaining({ code: "rite-begun-stands", message: expect.stringMatching(new RegExp(`old-group tessera ${begun.tessera}[\\s\\S]*lares rite land abandon=true tessera=${begun.tessera}`)) }));
  // abandon-follow-ups (b): the half no lit face carries refuses rite-begun-absent under every trust held now, so its cure names
  // what runs there (unlock the face that carries its group, then set it down as that face), never a bare abandon.
  let said = "";
  try { refuseStandingBegin(debt); } catch (e) { said = (e as Error).message; }
  expect(said).toMatch(new RegExp(`group old-group[\\s\\S]*no lit face carries[\\s\\S]*lares wear[\\s\\S]*lares rite land abandon=true tessera=${begun.tessera} face=<that face>`));
  // CONTROL: a half a lit face carries names that face in its cure.
  let named = "";
  try { refuseStandingBegin(debt.map((p) => ({ ...p, face: "h2" }))); } catch (e) { named = (e as Error).message; }
  expect(named).toContain(`lares rite land abandon=true tessera=${begun.tessera} face=2`);
});

test("RED (land-names-its-face): a landing or an abandon acting as a face that does not carry the begun half names the face that does, and the --face cure; CONTROL: a half no lit face carries names its group and the unlock, and another refusal passes untouched", async () => {
  const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
  const entries = new Map<string, string>();
  const wiki: HandStoreWikiPort = { read: async (t) => entries.get(t) ?? null, write: async (t, x) => { entries.set(t, x); }, writeNew: async (t, x) => (entries.has(t) ? false : (entries.set(t, x), true)),
    list: async (prefix) => [...entries.keys()].filter((t) => t.startsWith(prefix)) };
  const hand = await keyed(60), atom = await keyed(61);
  const trust: HandStoreTrust = { hand: (k) => k === hand.key, vessel: (k) => k === atom.key };
  const lei = await signHandStoreAct({ act: "lei", group: "keep-group", rite: "keep", branch: "backup", after: null, reach: "wide", returns: 3 }, hand);
  await wiki.write(handStoreLeiRecordTitle("keep", "backup", handStoreActCid(lei)), JSON.stringify(lei));
  const begun = await beginChecked(wiki, await checkReturn(wiki, { rite: "keep", branch: "backup", head: "a".repeat(40), tree: "b".repeat(40) }, trust, "keep-group", atom, { accepts: () => true }));
  // The worn face (h1) carries another group: the half verifies as no record of its own.
  let refused: unknown;
  try { await landRite(wiki, { tessera: begun.tessera }, trust, "worn-group", atom); } catch (e) { refused = e; }
  expect(refused).toMatchObject({ code: "rite-begun-absent", message: expect.stringContaining("(group)") });
  const named = await tesseraFaceRefusal(refused, wiki, begun.tessera, new Map([["keep-group", "h0"], ["worn-group", "h1"]]), "land");
  expect(named).toMatchObject({ code: "rite-begun-absent", message: expect.stringContaining(`rests under h0`) });
  expect((named as Error).message).toContain(`lares rite land tessera=${begun.tessera} face=0`);
  const setDown = await tesseraFaceRefusal(refused, wiki, begun.tessera, new Map([["keep-group", "h0"]]), "abandon");
  expect((setDown as Error).message).toContain(`lares rite land abandon=true tessera=${begun.tessera} face=0`);
  // CONTROL: no lit face carries the half's group (shut or rehived): the group and the unlock, never a face it cannot name.
  const unlit = await tesseraFaceRefusal(refused, wiki, begun.tessera, new Map([["worn-group", "h1"]]), "land");
  expect((unlit as Error).message).toMatch(/group keep-group[\s\S]*no lit face carries[\s\S]*unlock/);
  // CONTROL: any other refusal, and an absent half, pass untouched.
  const other = new HandStoreRefused("rite-land-differs", "x");
  expect(await tesseraFaceRefusal(other, wiki, begun.tessera, new Map(), "land")).toBe(other);
  const absent = new HandStoreRefused("rite-begun-absent", `no begun half stands for tessera ${"d".repeat(64)} (absent)`);
  expect(await tesseraFaceRefusal(absent, wiki, "d".repeat(64), new Map([["keep-group", "h0"]]), "land")).toBe(absent);
});

test("RED: the resting offer reads back as its vouches, each named by the lit face whose group it carries; CONTROL: a vouch for a group no lit face carries stays unnamed, and a file that reads as no offer reads none", () => {
  const offer = JSON.stringify({ lei: [], unstrung: [], vouch: [
    { body: { group: "g0", branch: "main", head: "a".repeat(40), tree: "t", image: "sha256:" + "ab".repeat(32) }, sig: "x" },
    { body: { group: "gx", branch: "other", head: "a".repeat(40), tree: "t", image: "sha256:" + "ab".repeat(32) }, sig: "x" },
  ] });
  expect(offerVouchesOf(offer, new Map([["g0", "h0"]]))).toEqual([
    { face: "h0", group: "g0", branch: "main", head: "a".repeat(40), image: "sha256:" + "ab".repeat(32) },
    { group: "gx", branch: "other", head: "a".repeat(40), image: "sha256:" + "ab".repeat(32) },
  ]);
  expect(offerVouchesOf("not json", new Map())).toBeNull();
  expect(offerVouchesOf(null, new Map())).toBeNull();
});


test("RED: the pūlama's begin over one offer is idempotent: a composition refused after its claim, then the retry, rests one guest half and spends one return; CONTROL: once landed, the next kūkulu begins afresh", async () => {
  const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
  const entries = new Map<string, string>();
  const records: HandStoreWikiPort = { read: async (t) => entries.get(t) ?? null, write: async (t, x) => { entries.set(t, x); }, writeNew: async (t, x) => (entries.has(t) ? false : (entries.set(t, x), true)),
    list: async (prefix) => [...entries.keys()].filter((t) => t.startsWith(prefix)) };
  const hand = await keyed(60), pulama = await keyed(61);
  const lei = await signHandStoreAct({ act: "lei", group: "g0", rite: "kukulu", branch: "main", after: null, reach: "wide", returns: 3 }, hand);
  const at = { group: "g0", branch: "main", head: "a".repeat(40), tree: "b".repeat(40), hand: (k: string) => k === hand.key, by: pulama };
  const port = kukuluRiteOver(records);
  const first = await port.begin({ lei: [lei], unstrung: [] }, at);
  const retry = await port.begin({ lei: [lei], unstrung: [] }, at);
  expect(retry).toEqual(first);
  expect([...entries.keys()].filter((t) => t.startsWith(handStoreLeiReturnedPrefix(handStoreActCid(lei))))).toHaveLength(1);
  if (!first.ok) throw new Error("the first begin refused");
  await port.land(first.tessera, at);
  expect(await port.begin({ lei: [lei], unstrung: [] }, at)).toMatchObject({ ok: true, n: 2 });
});


test("RED: the pūlama's reuse binds the image: a retry over another image claims its own return and never takes the first image's half; CONTROL: the same image reuses", async () => {
  const keyed = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
  const entries = new Map<string, string>();
  const records: HandStoreWikiPort = { read: async (t) => entries.get(t) ?? null, write: async (t, x) => { entries.set(t, x); }, writeNew: async (t, x) => (entries.has(t) ? false : (entries.set(t, x), true)),
    list: async (prefix) => [...entries.keys()].filter((t) => t.startsWith(prefix)) };
  const hand = await keyed(80), pulama = await keyed(81);
  const lei = await signHandStoreAct({ act: "lei", group: "g0", rite: "kukulu", branch: "main", after: null, reach: "wide", returns: 3 }, hand);
  const at = (image: string) => ({ group: "g0", branch: "main", head: "a".repeat(40), tree: "b".repeat(40), image, hand: (k: string) => k === hand.key, by: pulama });
  const port = kukuluRiteOver(records);
  const a = await port.begin({ lei: [lei], unstrung: [] }, at("sha256:" + "aa".repeat(32)));
  const b = await port.begin({ lei: [lei], unstrung: [] }, at("sha256:" + "bb".repeat(32)));
  expect(a).toMatchObject({ ok: true, n: 1 });
  expect(b).toMatchObject({ ok: true, n: 2 });
  expect(await port.begin({ lei: [lei], unstrung: [] }, at("sha256:" + "aa".repeat(32)))).toEqual(a);
});





test("RED (the seventh read): a rite entry's refusal answers under its own code (`rite-begun-stands`, `rite-tree-unreadable`), so the CLI's JSON names it; CONTROL: a store with no daemon still answers under the entry's name, and another entry's refusal keeps the entry's name", () => {
  expect(entryRefusalName("rite-land", new HandStoreRefused("rite-begun-absent", "absent"))).toBe("rite-begun-absent");
  expect(entryRefusalName("rite-begin", new HandStoreRefused("rite-tree-unreadable", "unreadable"))).toBe("rite-tree-unreadable");
  expect(entryRefusalName("rite-begin", new HandStoreRefused("rite-begun-stands", "stands"))).toBe("rite-begun-stands");
  expect(entryRefusalName("rite-begin", new HandStoreRefused("hand-store-no-daemon", "no daemon"))).toBe("rite-begin-refused");
  expect(entryRefusalName("lei-show", new HandStoreRefused("lei-absent", "absent"))).toBe("lei-show-refused");
});
