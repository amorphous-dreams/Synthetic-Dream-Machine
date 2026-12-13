/**
 * rite — the store holder runs a rite's entries against the daemon wiki: `begin`, `land`, `abandon`, `receipts`.
 *
 * A rite that takes the vessel down keeps a tessera (a kūkulu keeps one per lit face and begins every face or none, `beginLitFaces`): `begin` derives the head's tree (out of the checkout's object store, `gitTreeOf`, no git binary; a `keep` derives its bundle id from the staged bundle itself, `riteTreeOf`), returns the
 * rite's lei at that head (the count and the reach judged in the mesh core; the signed lei, with a `push` lei's ward co-sign, stands as the consent) and rests the guest half BEFORE the caller takes the vessel down; `land` rests the
 * host half once a vessel stands again; `receipts` lists every half and runs conferre over them (`rite=kukulu` reads each
 * lit face's begun half resting unlanded on the line instead, `standingKukuluBegins`, and a kūkulu begin refuses
 * `rite-begun-stands` over any such half, so a re-run resumes and never spends a second return); `offer` gathers what a
 * kūkulu carries to the pūlama (the line's lei and this vessel's vouch over the image the host built) and rests it in the
 * house's config home for the next vessel (`kukulu-offer`).
 *
 * THE LEI CARRIES THE GRANT. No spending entry here reads hand-only: the hand strung the lei under the ward, and any seat holding
 * the line may spend it.
 *
 * A KŪKULU SUPERSEDES A STALE BEGIN: a kukulu `begin` naming `supersedes` sets those halves down first (`supersedeBegins`), as the
 * faces that carry them, where the host read their landing as never started; it rides the begin, so no hand act stands between.
 *
 * A BEGUN RITE SETS DOWN BY THE HAND. `abandon` sets one stale begun half down (`abandonRite`, a kāpae over it): the mark rests
 * beside the half naming the hand, no return spends, no host half rests, and the line frees for a fresh begin. It stays the
 * hand's act: the socket's one hand gate refuses a seat `hand-act-only` (`STORE_DOOR_HAND_CODES`) before this entry runs, and the
 * CLI reads its own branch the same way (`lares rite land abandon=true`). So a stale half (a tag-moved one) never clears by a hand
 * landing that records par over an image the vessel never ran.
 *
 * THE VESSEL SIGNS AS THIS DEVICE'S ATOM IN THE FACE. A return and each tessera half rest as the vessel's
 * witness, and a swarm record stays device-local, so the trust names this device's own atom as the vessel and no other key.
 *
 * With no standing daemon wiki every entry refuses by name before a face loads.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import type { Repo } from "@automerge/automerge-repo";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { join, sep } from "node:path";
import { WORKSPACE_NAME_RE } from "@lararium/mesh/working-layer";
import { HandStoreRefused, checkReturn, handStoreTesseraTitle, type HandStoreSignerPort, type HandStoreTrust, type HandStoreWikiPort } from "@lararium/mesh/hand-store-tiddlers";
import {
  abandonRite,
  beginChecked,
  beginRite,
  conferre,
  landRite,
  pendingBegins,
  riteReceipts,
  type TesseraReading,
} from "@lararium/mesh/hand-store-tessera";
import { cosignPortWitness } from "@lararium/mesh/ward-cosign-gate";
import { isHandStoreLeiRite, type HandStoreLeiRite } from "@lararium/mesh/hand-store-lei-rite";
import { loadFaceFold, nodeWardCosignPortOf, IntentRefused, type FaceFold } from "./intent.js";
import { treeOfHead } from "../git-tree-reader.js";
import { openedCustody, unlockedFaceOrdinals } from "../custody-seat.js";
import { kukuluOfferBase, kukuluOfferPath, spendKukuluOffer, writeKukuluOffer, type KukuluOfferFace } from "../kukulu-offer.js";
import { larWorkspacesHome } from "../vessel-paths.js";
import { BundleVerifyRefused, unsafeRelPath, verifyBundle } from "../bundle-manifest.js";

export type RiteAction = "begin" | "land" | "abandon" | "receipts" | "offer";

/** Where the vessel looks for the checkout a rite's head belongs to: its own working directory, then the house's workspace mount. */
export const RITE_CHECKOUTS: readonly string[] = [process.cwd(), "/workspace"];

/**
 * THE VESSEL DERIVES THE HEAD'S TREE ITSELF. A return names the head's tree, and a lei pins a head the same way, so the tree never
 * comes from the caller. The vessel's image carries no git binary, so the vessel reads the checkout's object store directly
 * (`../git-tree-reader.ts`): the commit the head names, held to its own hash, and the tree that commit names. A head that
 * reads as no object name, a place with no checkout, or a head no store holds refuses `rite-tree-unreadable`: the rite begins
 * nothing rather than rest on a tree nobody derived.
 */
export const gitTreeOf = (head: string, checkouts: readonly string[] = RITE_CHECKOUTS): Promise<string> => treeOfHead(head, checkouts);

/**
 * THE STAGED BUNDLE A KEEP BEGINS OVER, read by this vessel: the keep cuts its bundle beside its dest inside the bound
 * workspace (`<workspaces>/<branch>/<staged>`), and the vessel reads every byte of it back against its manifest and derives the
 * bundle id over the file list (`verifyBundle`). A workspace name the grammar refuses, a staged path that escapes the
 * workspace, and a tree that reads as no whole bundle each refuse `rite-tree-unreadable`.
 */
export function keepStagedTree(branch: string, staged: string, home: string = larWorkspacesHome()): string {
  if (!WORKSPACE_NAME_RE.test(branch) || branch === "." || branch === "..") throw new HandStoreRefused("rite-tree-unreadable", `a keep's branch names its workspace, and ${JSON.stringify(branch.slice(0, 80))} names none`);
  const unsafe = unsafeRelPath(staged);
  if (staged === "" || unsafe !== null) throw new HandStoreRefused("rite-tree-unreadable", `a keep names its staged bundle by a plain path inside the workspace, and ${JSON.stringify(staged.slice(0, 80))} names ${unsafe ?? "none"}`);
  let ws: string, dir: string;
  try { ws = realpathSync(join(home, branch)); dir = realpathSync(join(ws, ...staged.split("/"))); }
  catch { throw new HandStoreRefused("rite-tree-unreadable", `no staged bundle stands at ${staged} in the workspace "${branch}"`); }
  if (!dir.startsWith(ws + sep) || !lstatSync(dir).isDirectory()) throw new HandStoreRefused("rite-tree-unreadable", `the staged path ${staged} resolves outside the workspace "${branch}" or to no directory`);
  try { return verifyBundle(dir).manifest.bundleId; }
  catch (e) { if (e instanceof BundleVerifyRefused) throw new HandStoreRefused("rite-tree-unreadable", `the staged bundle reads unwhole: ${e.message}`); throw e; }
}

/**
 * THE TREE A RITE'S RETURN RESTS ON. A rite over the checkout (`push`, `kukulu`) reads its tree off the head through git. A
 * `keep` runs over no checkout: its head names a house bundle by its id (the sha-256 over the bundle's sorted file list), and
 * a content name already names its tree. THE VESSEL DERIVES THAT ID ITSELF from the staged bundle (`keepTree`), so a keep
 * never rests on an id its spender chose: a head that spells no bundle id, or a keep that names no staged bundle, refuses
 * `rite-tree-unreadable`; a staged tree that derives another id than the head refuses `rite-tree-differs`. The return
 * then names the id this vessel derived.
 */
export async function riteTreeOf(rite: HandStoreLeiRite, head: string, gitTree: (head: string) => Promise<string> = gitTreeOf, keepTree?: () => string): Promise<string> {
  if (rite !== "keep") return gitTree(head);
  if (!/^[0-9a-f]{64}$/.test(head)) throw new HandStoreRefused("rite-tree-unreadable", `a keep's head names a house bundle by its id (64 hex), and ${JSON.stringify(head.slice(0, 80))} spells none`);
  if (keepTree === undefined) throw new HandStoreRefused("rite-tree-unreadable", "a keep names the bundle it staged (`staged`, a path inside its workspace), so the vessel derives the id itself");
  const derived = keepTree();
  if (derived !== head) throw new HandStoreRefused("rite-tree-differs", `the staged bundle derives ${derived}, and the keep names ${head}; the vessel begins no keep over an id the tree never derived`);
  return derived;
}

/**
 * EVERY LIT FACE'S LINE RIDES THE OFFER. A kūkulu lights the next vessel for the faces this one serves, so the offer gathers one
 * face per lit ordinal, in the lit set's order, each named `h<ordinal>` and loaded through `face`. No lit face refuses
 * `lit-faces-empty`; a lit face whose log reads unloadable refuses `face-log-unreadable`, naming it, and the offer rests nothing.
 */
export async function litOfferFaces(lit: readonly number[], face: (ordinal: number) => Promise<KukuluOfferFace>): Promise<KukuluOfferFace[]> {
  if (lit.length === 0) throw new HandStoreRefused("lit-faces-empty", "the offer gathers the lit faces' lines, and this vessel serves no face");
  const out: KukuluOfferFace[] = [];
  for (const ordinal of lit) {
    let loaded: KukuluOfferFace;
    try { loaded = await face(ordinal); }
    catch (e) { if (e instanceof HandStoreRefused) throw e; throw new HandStoreRefused("face-log-unreadable", `the lit face h${ordinal} loads no log: ${e instanceof Error ? e.message : String(e)}`); }
    out.push({ ...loaded, name: `h${ordinal}` });
  }
  return out;
}

/** One begun face of a kūkulu: its name and ordinal beside what its rite's begin answered. */
export interface BegunFace { readonly face: string; readonly ordinal: number; readonly tessera: string; readonly lei: string; readonly n: number; readonly begun: string }

/**
 * ONE LEI PER LIT FACE, ALL OR NONE. A kūkulu lights the next vessel for every face this one serves, so it begins one rite per lit
 * ordinal, in the lit set's order, each spending that face's own lei under that face's own hand. It CHECKS every face first
 * (`check`: the lei stands with a return left) and claims nothing; only once every
 * face answers does it claim each face's return and rest its guest half (`begin`). A face whose lei is missing
 * (`swarm-lei-absent`, or `swarm-lei-group` where only other faces' leis rest on the line) waits by name, as at the offer
 * and the pūlama; with every face waiting the begin refuses
 * `swarm-lei-absent` naming them. Any other reading refuses the whole begin, naming that face, before any face's return is
 * claimed. No lit face refuses
 * `lit-faces-empty`.
 */
export async function beginLitFaces<C>(
  lit: readonly number[],
  check: (ordinal: number) => Promise<C>,
  begin: (checked: C) => Promise<{ readonly tessera: string; readonly lei: string; readonly n: number; readonly begun: string }>,
): Promise<{ readonly rite: "kukulu"; readonly faces: readonly BegunFace[]; readonly waits: readonly string[] }> {
  if (lit.length === 0) throw new HandStoreRefused("lit-faces-empty", "a kūkulu begins over the lit faces, and this vessel serves no face");
  const checked: { ordinal: number; checked: C }[] = [], waits: string[] = [];
  for (const ordinal of lit) {
    try { checked.push({ ordinal, checked: await check(ordinal) }); }
    catch (e) {
      if (!(e instanceof HandStoreRefused)) throw e;
      // ONE LINE, EVERY LIT FACE'S LEI: each face's kukulu lei rests under the branch's one line on the shared wiki, so a face
      // whose hand strung none there reads the other faces' entries as another group's. That face has no lei here, and waits.
      if (e.code === "swarm-lei-absent" || e.code === "swarm-lei-group") { waits.push(`h${ordinal}`); continue; }
      throw new HandStoreRefused(e.code, `the lit face h${ordinal} refuses, so no face's return is claimed: ${e.message}`);
    }
  }
  if (checked.length === 0) throw new HandStoreRefused("swarm-lei-absent", `no kukulu lei of its own hand stands for any lit face (${waits.join(", ")}), so this kūkulu begins nothing`);
  const faces: BegunFace[] = [];
  for (const { ordinal, checked: c } of checked) {
    const b = await begin(c);
    faces.push({ face: `h${ordinal}`, ordinal, tessera: b.tessera, lei: b.lei, n: b.n, begun: b.begun });
  }
  return { rite: "kukulu", faces, waits };
}

/** One kūkulu guest half that rests with no host half: the face, its ordinal, its tessera, and the line and head it began at. */
export interface StandingBegin { readonly face: string; readonly ordinal: number; readonly tessera: string; readonly branch: string; readonly head: string; readonly image?: string }

/**
 * THE BEGIN THAT STANDS. A kūkulu whose raise never landed (a Ctrl+C at the census, the light or the admit; a restand that
 * stopped) leaves each lit face's guest half resting with no host half. Conferre reads it per lit face as a tessera red
 * `landed-absent`; this gathers every such kūkulu half on the branch's line (every line where none is named), each named by
 * its face. No lit face reads nothing standing, and the begin speaks its own refusal.
 */
export async function standingKukuluBegins(lit: readonly number[], red: (ordinal: number) => Promise<readonly TesseraReading[]>, branch?: string): Promise<StandingBegin[]> {
  const out: StandingBegin[] = [];
  for (const ordinal of lit) {
    for (const t of await red(ordinal)) {
      if (t.red !== "landed-absent" || t.rite !== "kukulu" || t.branch === undefined || t.head === undefined) continue;
      if (branch !== undefined && t.branch !== branch) continue;
      out.push({ face: `h${ordinal}`, ordinal, tessera: t.tessera, branch: t.branch, head: t.head, ...(t.image === undefined ? {} : { image: t.image }) });
    }
  }
  return out;
}

/**
 * ONE BEGIN PER RAISE. A kūkulu begun on this line and never landed already spent each face's return; a second begin would
 * spend another and mint new tesserae beside the first. So the begin refuses `rite-begun-stands` over the raw debt (a half whose
 * face stands shut or was rehived counts too), naming each half by its face or its group, and `lares rite kukulu` resumes it
 * (where it matches the run) or names the hand's abandon that sets it down (`lares rite land abandon=true`).
 */
export function refuseStandingBegin(standing: ReadonlyArray<{ readonly tessera: string; readonly branch: string; readonly head: string; readonly face?: string; readonly group?: string }>): void {
  if (standing.length === 0) return;
  const heads = [...new Set(standing.map((s) => s.head.slice(0, 12)))].join(", ");
  const branch = standing[0]!.branch;
  // EACH HALF'S CURE RUNS WHERE IT RESTS: a half a lit face carries sets down as that face; a half no lit face carries (shut or
  // rehived) refuses rite-begun-absent under every trust held now, so its cure unlocks the face that carries its group first.
  const setDown = standing.map((s) => /^h\d+$/.test(s.face ?? "")
    ? `\`lares rite land abandon=true tessera=${s.tessera} face=${s.face!.slice(1)}\``
    : `tessera ${s.tessera} rests under group ${s.group ?? "(unnamed)"}, which no lit face carries: \`lares wear\` the face that carries it, then \`lares rite land abandon=true tessera=${s.tessera} face=<that face>\``).join("; ");
  throw new HandStoreRefused("rite-begun-stands", `a kūkulu begun at ${heads} on "${branch}" stands unlanded (${standing.map((s) => `${s.face ?? s.group ?? "a face"} tessera ${s.tessera}`).join(", ")}); \`lares rite kukulu\` resumes it and spends no second return, land it by hand where the vessel stands (\`lares rite land tessera=<tessera>\`, which rests the head and image the half began at), or set a stale half down by hand (${setDown}; it spends nothing, records no par, and conferre reads it abandoned)`);
}

/**
 * A KŪKULU SUPERSEDES A STALE BEGIN (kukulu-supersedes-a-stale-begin). The host names the halves it read as never landed: begun
 * at an older head, with the vessel still standing on the image the begin left (its revision label and running digest name the
 * prior image, never the begin's), so the begin spent nothing a landing ever used. Each named half still pending on the line
 * sets down as the lit face that carries it (`abandonRite`, `by: "kukulu"`, naming the head that supersedes it); a named
 * tessera that reads pending nowhere (landed, or set down by a prior try of this begin) passes, and a half no lit face carries stays
 * as debt for `refuseStandingBegin` to name. Answers each half it set down, by face, tessera and the head it began at, and
 * `offerSpent` where setting it down spent the resting offer its vouch named (`setHalfDown`).
 */
export async function supersedeBegins(
  wiki: HandStoreWikiPort, named: readonly string[], head: string, branch: string, faceOf: ReadonlyMap<string, string>,
  faceAt: (ordinal: number) => Promise<{ readonly trust: HandStoreTrust; readonly group: string; readonly vessel: HandStoreSignerPort }>,
  offerPath?: string,
): Promise<Array<{ face: string; tessera: string; head: string; offerSpent?: true }>> {
  if (named.length === 0) return [];
  const pending = await pendingBegins(wiki, "kukulu", branch);
  const out: Array<{ face: string; tessera: string; head: string; offerSpent?: true }> = [];
  for (const tessera of named) {
    const p = pending.find((x) => x.tessera === tessera);
    const face = p === undefined ? undefined : faceOf.get(p.group);
    if (p === undefined || face === undefined || !/^h\d+$/.test(face)) continue;
    const f = await faceAt(Number(face.slice(1)));
    const down = await setHalfDown(wiki, { tessera }, f.trust, f.group, f.vessel, offerPath, { kukulu: head });
    out.push({ face, tessera, head: p.head, ...(down.offerSpent ? { offerSpent: true as const } : {}) });
  }
  return out;
}

/**
 * ONE SET-DOWN, BOTH ROADS (restand-files-smooth): the hand's abandon and a kūkulu's supersede rest the kāpae mark
 * (`abandonRite`), then spend the resting offer whose vouch names that half (`spendKukuluOffer`), so no stale offer holds the
 * next vessel's door over an image that never runs. Answers the mark, with `offerSpent` where the offer went; with no
 * `offerPath` the offer stays as it rests.
 */
export async function setHalfDown(
  wiki: HandStoreWikiPort, at: { readonly tessera: string }, trust: HandStoreTrust, group: string, vessel: HandStoreSignerPort,
  offerPath: string | undefined, superseded?: { readonly kukulu: string },
): Promise<Awaited<ReturnType<typeof abandonRite>> & { offerSpent?: true }> {
  const down = await abandonRite(wiki, at, trust, group, vessel, superseded);
  const spent = offerPath !== undefined && down.rite === "kukulu" && spendKukuluOffer(offerPath, { group, branch: down.branch, head: down.head, ...(down.image === undefined ? {} : { image: down.image }) });
  return { ...down, ...(spent ? { offerSpent: true as const } : {}) };
}

/**
 * THE LANDING NAMES ITS FACE (course land-names-its-face). A landing or an abandon acts as one face, and a begun half another face
 * rested (a keep acts as the keep's face) verifies as no record under it: `rite-begun-absent … (group)`, with no cure. This reads the
 * raw guest entry's group and names the face that carries it with the `face=` cure, or, where no lit face carries it (shut or
 * rehived), its group and the wear that lights it. Any other refusal, or a half that stands nowhere, passes as it came.
 */
export async function tesseraFaceRefusal(e: unknown, wiki: HandStoreWikiPort, tessera: string, faceOf: ReadonlyMap<string, string>, act: "land" | "abandon"): Promise<unknown> {
  if (!(e instanceof HandStoreRefused) || e.code !== "rite-begun-absent" || !e.message.endsWith("(group)")) return e;
  let group: unknown;
  try { group = (JSON.parse((await wiki.read(handStoreTesseraTitle(tessera, "guest"))) ?? "null") as { body?: { group?: unknown } } | null)?.body?.group; } catch { return e; }
  if (typeof group !== "string") return e;
  const face = faceOf.get(group);
  const line = (at: string): string => `lares rite land${act === "abandon" ? " abandon=true" : ""} tessera=${tessera} face=${at}`;
  return face !== undefined && /^h\d+$/.test(face)
    ? new HandStoreRefused("rite-begun-absent", `${e.message}: the begun half rests under ${face}, and this call acts as another face; ${act} it as ${face}: ${line(face.slice(1))}`)
    : new HandStoreRefused("rite-begun-absent", `${e.message}: the begun half rests under group ${group}, which no lit face carries (shut or rehived); unlock that face (\`lares wear\`), then ${act} it as that face: ${line("<that face>")}`);
}

/** One vouch the resting offer carries: the face whose group it names (where a lit face carries it), and its line, head and image. */
export interface OfferVouch { readonly face?: string; readonly group: string; readonly branch: string; readonly head: string; readonly image: string }

/**
 * THE RESTING OFFER, READ BACK: each vouch in the offer file's text, named by the lit face whose group it carries, so the host
 * reuses the offer only where its vouches match the pending halves (group, line, head and image). A text that reads as no offer
 * (absent, or no JSON) reads null; a vouch that names no group, line, head and image is skipped.
 */
export function offerVouchesOf(text: string | null, faceOfGroup: ReadonlyMap<string, string>): OfferVouch[] | null {
  if (text === null) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return null; }
  const vouch = typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>)["vouch"] : undefined;
  if (!Array.isArray(vouch)) return null;
  const out: OfferVouch[] = [];
  for (const v of vouch) {
    const b = typeof v === "object" && v !== null ? (v as Record<string, unknown>)["body"] as Record<string, unknown> | undefined : undefined;
    if (!b || typeof b["group"] !== "string" || typeof b["branch"] !== "string" || typeof b["head"] !== "string" || typeof b["image"] !== "string") continue;
    const face = faceOfGroup.get(b["group"]);
    out.push({ ...(face === undefined ? {} : { face }), group: b["group"], branch: b["branch"], head: b["head"], image: b["image"] });
  }
  return out;
}

/** One lit face as a kūkulu entry reads it: the offer's parts beside the device atom that signs its rite's halves. */
type RiteFace = KukuluOfferFace & { readonly vessel: HandStoreSignerPort };

/**
 * One loaded face: its group, the trust its hand and this device's atom verify under, its ward witness, and that atom. Its group
 * reads `loadFaceFold().group` (the PersonaGroup id), the one owner the keeper vest's co-sign reads too (`runKeeperCosign`), so the
 * group a vouch signs and the group a co-sign carries never part (`ward-cosign-face-fold`).
 */
export async function riteFaceOf(repo: Repo, catalogUrl: string | undefined, ordinal: number): Promise<RiteFace> {
  let fold: FaceFold;
  try { fold = await loadFaceFold(repo, catalogUrl, { index: ordinal }); }
  catch (e) { if (e instanceof IntentRefused) throw new HandStoreRefused("face-log-unreadable", `h${ordinal}: ${e.message}`); throw e; }
  const vesselKey = fold.signer.key.toLowerCase();
  const trust: HandStoreTrust = { hand: (key) => fold.face.currentSigner(key), vessel: (key) => key === vesselKey };
  const vessel: HandStoreSignerPort = { key: fold.signer.key, sign: (bytes) => fold.signer.sign(bytes) };
  try { return { group: fold.group, trust, vessel, ward: cosignPortWitness(await nodeWardCosignPortOf(repo, fold)), devices: fold.projection.devices.length }; }
  catch (e) { if (e instanceof IntentRefused) throw new HandStoreRefused("face-log-unreadable", `h${ordinal}: ${e.message}`); throw e; }
}

export async function runRiteVerb(opts: {
  repo: Repo; catalogUrl?: string; face?: number; action: RiteAction;
  args: Readonly<Record<string, unknown>>; wiki?: HandStoreWikiPort;
  /** The head's tree, as this vessel derives it; `gitTreeOf` where the caller seats none. */
  treeOf?: (head: string) => Promise<string>;
  /** Where an `offer` rests; the house's config home where the caller seats none. */
  offerPath?: string;
  /** Where a keep's workspaces stand; the house's workspaces home where the caller seats none. */
  workspacesHome?: string;
  /** The faces this vessel serves, by ordinal; the custody seat's unlocked faces where the caller seats none. */
  litOrdinals?: () => Promise<readonly number[]>;
}): Promise<Record<string, unknown>> {
  if (!opts.wiki) throw new HandStoreRefused("swarm-no-daemon", "no standing daemon: a rite's records need the founded wiki");
  const str = (key: string): string => (typeof opts.args[key] === "string" ? opts.args[key] as string : "");
  if (opts.action === "offer") {
    // THE OFFER A KŪKULU CARRIES TO THE PŪLAMA: this vessel, still standing, gathers every lit face's line and signs one vouch
    // per face over the image the host named, then rests them where the next vessel reads them (`kukulu-offer`). It loads each
    // lit face itself, so no one face loads first.
    if (!str("branch") || !str("head") || !str("image")) throw new HandStoreRefused("rite-offer-malformed", "an offer names its branch, its head and the image the host built");
    const offerTree = await (opts.treeOf ?? gitTreeOf)(str("head"));
    const faces = await litOfferFaces(await (opts.litOrdinals ?? unlockedFaceOrdinals)(), (ordinal) => riteFaceOf(opts.repo, opts.catalogUrl, ordinal));
    // THE KEEPER MOVE rides the vouches where the host names one (`keeperTo`, `keeperNext`): the pūlama vests only inside it.
    const keeperTo = str("keeperTo"), keeperNext = str("keeperNext");
    if ((keeperTo === "") !== (keeperNext === "") || (keeperTo !== "" && (!/^[0-9a-f]{64}$/.test(keeperTo) || !/^sha256:[0-9a-f]{64}$/.test(keeperNext)))) {
      throw new HandStoreRefused("rite-offer-malformed", "a keeper move names the successor's key (64 hex) and the committed closure (sha256:<64 hex>) together");
    }
    return { ...await writeKukuluOffer({
      wiki: opts.wiki, faces, branch: str("branch"), head: str("head"), tree: offerTree, image: str("image"),
      holder: await openedCustody(), path: opts.offerPath ?? kukuluOfferPath(),
      ...(keeperTo !== "" ? { keeper: { to: keeperTo, next: keeperNext } } : {}),
      // THE BASE the host last read of the resting offer (`offerBase` off `rite receipts rite=kukulu`); none where it read none.
      base: str("base") === "" ? null : str("base"),
    }) };
  }
  const wiki = opts.wiki;
  /** Each lit face's tesserae conferre reads red, under that face's own trust. */
  const redOf = async (ordinal: number): Promise<readonly TesseraReading[]> => {
    const face = await riteFaceOf(opts.repo, opts.catalogUrl, ordinal);
    return (await conferre(wiki, face.trust, face.group)).red;
  };
  /** Each lit face's group, named by its face, so a raw entry (a pending half, a vouch) names the face that carries it. */
  const facesOfGroups = async (lit: readonly number[]): Promise<Map<string, string>> => {
    const out = new Map<string, string>();
    for (const ordinal of lit) out.set((await riteFaceOf(opts.repo, opts.catalogUrl, ordinal)).group, `h${ordinal}`);
    return out;
  };
  const branchOrAll = str("branch") || undefined;
  if (opts.action === "receipts" && opts.args["rite"] === "kukulu") {
    // THE KŪKULU'S STANDING READ: the raw debt (every half resting unlanded on the line, whatever face still verifies it), the
    // halves a lit face lands, and the resting offer's vouches, so the host resumes only what matches, and never re-begins.
    const lit = await (opts.litOrdinals ?? unlockedFaceOrdinals)();
    const faceOf = await facesOfGroups(lit);
    const pending = (await pendingBegins(wiki, "kukulu", branchOrAll)).map((p) => ({ ...p, ...(faceOf.has(p.group) ? { face: faceOf.get(p.group)! } : {}) }));
    let offerText: string | null = null;
    try { offerText = readFileSync(opts.offerPath ?? kukuluOfferPath(), "utf8"); } catch { offerText = null; }
    // THE BASE an overwrite names: the hash of the resting file's bytes, null where none rests.
    return { rite: "kukulu", standing: await standingKukuluBegins(lit, redOf, branchOrAll), pending, offer: offerVouchesOf(offerText, faceOf), offerBase: kukuluOfferBase(opts.offerPath ?? kukuluOfferPath()) };
  }
  if (opts.action === "begin" && opts.args["rite"] === "kukulu") {
    // A KŪKULU BEGINS FOR EVERY LIT FACE OR FOR NONE: every face's return checks first, then each claims and rests its guest half.
    if (!str("branch") || !str("head")) throw new HandStoreRefused("rite-malformed", "a rite names its rite, its branch and the head it runs at");
    const at = { rite: "kukulu" as const, branch: str("branch"), head: str("head"), tree: await (opts.treeOf ?? gitTreeOf)(str("head")), ...(str("image") === "" ? {} : { image: str("image") }) };
    const lit = await (opts.litOrdinals ?? unlockedFaceOrdinals)();
    // A BEGIN ALREADY STANDING ON THE LINE spends nothing more: it refuses by name over the raw debt before any face's return is
    // checked, a shut or rehived face's half included.
    const faceOf = await facesOfGroups(lit).catch(() => new Map<string, string>());
    // THE HALVES THIS KŪKULU SUPERSEDES (`supersedes`, comma-joined tesserae the host read as never landed) set down first, as
    // their own faces, so the begin below reads only the debt that still stands.
    const named = str("supersedes").split(",").map((t) => t.trim()).filter((t) => /^[0-9a-f]{64}$/.test(t));
    const superseded = await supersedeBegins(wiki, named, at.head, at.branch, faceOf, (ordinal) => riteFaceOf(opts.repo, opts.catalogUrl, ordinal), opts.offerPath ?? kukuluOfferPath());
    refuseStandingBegin((await pendingBegins(wiki, "kukulu", at.branch)).map((p) => ({ ...p, ...(faceOf.has(p.group) ? { face: faceOf.get(p.group)! } : {}) })));
    return { ...await beginLitFaces(lit, async (ordinal) => {
      let face: RiteFace;
      try { face = await riteFaceOf(opts.repo, opts.catalogUrl, ordinal); }
      catch (e) { if (e instanceof HandStoreRefused) throw e; throw new HandStoreRefused("face-log-unreadable", `the lit face h${ordinal} loads no log: ${e instanceof Error ? e.message : String(e)}`); }
      return checkReturn(wiki, at, face.trust, face.group, face.vessel, face.ward, { orphan: true });
    }, (checked) => beginChecked(wiki, checked)), ...(superseded.length > 0 ? { superseded } : {}) };
  }
  let loaded: FaceFold;
  try { loaded = await loadFaceFold(opts.repo, opts.catalogUrl, { index: opts.face }); }
  catch (e) { if (e instanceof IntentRefused) throw new HandStoreRefused("face-log-unreadable", e.message); throw e; }
  const { group, face, signer } = loaded;
  const vesselKey = signer.key.toLowerCase();
  const vessel: HandStoreSignerPort = { key: signer.key, sign: (bytes) => signer.sign(bytes) };
  const trust: HandStoreTrust = { hand: (key) => face.currentSigner(key), vessel: (key) => key === vesselKey };
  if (opts.action === "receipts") return { receipts: await riteReceipts(opts.wiki, trust, group), conferre: await conferre(opts.wiki, trust, group) };
  if (opts.action === "land") {
    // THE BEGUN HALF NAMES WHAT LANDS: a head or image the caller names must match it (`rite-land-differs`), and may be left out.
    if (!/^[0-9a-f]{64}$/.test(str("tessera"))) throw new HandStoreRefused("rite-malformed", "a landing names its tessera: lares rite land tessera=<64 hex>");
    try { return { ...await landRite(opts.wiki, { tessera: str("tessera"), ...(str("head") === "" ? {} : { head: str("head") }), ...(str("image") === "" ? {} : { image: str("image") }) }, trust, group, vessel) }; }
    catch (e) { throw await tesseraFaceRefusal(e, opts.wiki, str("tessera"), await facesOfGroups(await (opts.litOrdinals ?? unlockedFaceOrdinals)()).catch(() => new Map<string, string>()), "land"); }
  }
  if (opts.action === "abandon") {
    // THE HAND SETS A BEGUN HALF DOWN: the socket's hand gate admitted the act; the vessel witnesses the mark and spends nothing.
    if (!/^[0-9a-f]{64}$/.test(str("tessera"))) throw new HandStoreRefused("rite-malformed", "an abandon names the tessera it sets down");
    try { return { ...await setHalfDown(opts.wiki, { tessera: str("tessera") }, trust, group, vessel, opts.offerPath ?? kukuluOfferPath()) }; }
    catch (e) { throw await tesseraFaceRefusal(e, opts.wiki, str("tessera"), await facesOfGroups(await (opts.litOrdinals ?? unlockedFaceOrdinals)()).catch(() => new Map<string, string>()), "abandon"); }
  }
  const rite = opts.args["rite"];
  if (!isHandStoreLeiRite(rite) || !str("branch") || !str("head")) throw new HandStoreRefused("rite-malformed", "a rite names its rite, its branch and the head it runs at");
  // The caller names the head; this vessel derives the tree, so a return never rests on a tree its spender chose.
  const keepTree = str("staged") === "" ? undefined : (): string => keepStagedTree(str("branch"), str("staged"), opts.workspacesHome);
  const tree = await riteTreeOf(rite, str("head"), opts.treeOf ?? gitTreeOf, keepTree);
  let ward;
  try { ward = cosignPortWitness(await nodeWardCosignPortOf(opts.repo, loaded)); }
  catch (e) { if (e instanceof IntentRefused) throw new HandStoreRefused("face-log-unreadable", e.message); throw e; }
  return { ...await beginRite(opts.wiki, { rite, branch: str("branch"), head: str("head"), tree }, trust, group, vessel, ward) };
}
