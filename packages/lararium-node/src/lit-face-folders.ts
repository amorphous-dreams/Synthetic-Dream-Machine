/**
 * lit-face-folders — EVERY LIT FACE KEEPS ITS OWN FOLDERS, by one road. A face's folders pour while its own daemon wiki runs: its pages first, then
 * each wiki the disk declares (begun where none stands), then every folder its own hand fills, in its root, in the realms it founded and in the
 * workspaces bound to its wikis. Each wave lands in that face's own island of the wiki, and no word of one face meets another's.
 *
 * ONE ISLAND WRITES A FOLDER: the face that founded a wiki. A folder nobody founded yet names no face, so the face worn answers for it and
 * founds it. A wiki the place holds belongs to no face, and the house pours its folder (`placeFolders`).
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve as resolvePath, sep } from "node:path";
import { isPlaceWiki, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { bagUri } from "@lararium/mesh/lar-uris";
import { DAEMON_SHELF_SLUG, ENTITY_SHELVES, FACES_PROJECTION_DIR, REALMS_PROJECTION_DIR, isPrivateProjectionSlug, type WorkspaceFolder } from "./bag-paths.js";
import { armFacePoolWatch, armWorkspaceWatch, pourBehindFloor, type FacePoolWatch, type SeamReading, type SittingClose } from "./watch-core.js";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { larConfigHome } from "./vessel-paths.js";
import { houseWiki } from "@lararium/mesh/wiki-by-word";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { spellsId } from "@lararium/mesh/place-book";
import { SHARE_CONFIG_FILE } from "@lararium/mesh/share-config";
import { faceWho } from "@lararium/mesh/face-who";
import { folderWordOf, formerIdsAt, idAtFolder, idMarkedAt, markFolder, marksTorn } from "./folder-marks.js";
import { leafAnswers, leafPourOf, mintsAtPour, ownedElsewhere, pourSharesOf, realmLeafOutside, sharesFollowId, type LeafPour, type PourOutcome } from "./founding-pour.js";
import { islandAskRefusal } from "./engine-watch.js";
import { IslandVerbRefused } from "./island-verb-ask.js";
import { islandBaseDoor, islandIngestSubmit, openSyncedTree, poolIngestPorts, workspaceIngestPorts } from "./ingest-scan.js";
import { handedRoot, healOwnWikis, markWikiFounded, nameRealm, placeInRealm, readRealmLabels, realmPlacement, wikiOwnerOf } from "./realm-labels.js";
import { wikiAtPlace } from "./face-realm-folders.js";
import { watchNewLeaves, type NewLeafWatch } from "./new-leaves.js";
import { bagMarksForPour, dropFormerBagMarks } from "./made-bags.js";
import { bagLeavesOf, wikiLeavesOf, type WikiLeaf } from "./wiki-leaves.js";
import { fillsFolder, keepsItsOwn, runsUnder, settleHandedWiki, settleOwnWiki, wikiHomeOf } from "./wiki-home.js";
import { poolHeads } from "./pool-head.js";
import { readFaceLabel } from "./face-labels.js";
import type { SettledMark } from "./settled-mark.js";

export interface FaceFoldersOptions {
  readonly ordinal: number;
  /** The face's folder under `faces/`. */
  readonly folder: string;
  readonly relation: string | null;
  /** The face's actor: each wave lands under it. */
  readonly did: string;
  readonly houseRoot: string;
  readonly bags: { readonly wiki: string; readonly canon?: string };
  readonly petname: () => Promise<string | undefined>;
  /** Which face took each folder nobody founded, house-wide: the first one worn that reads it, and no later wear takes it back mid-pour. */
  readonly claims: Map<string, number>;
  /** The face worn now answers for a folder nobody founded. */
  readonly worn: () => boolean;
  /** The wikis whose canon rests in the checkout. */
  readonly sourced: ReadonlySet<string>;
  /** One verb in this face's own island of the wiki `slug` names. */
  readonly place: (slug: string, verb: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  /** One verb of the house, asked as this face. */
  readonly ask: (verb: string, args: Record<string, unknown>) => Promise<unknown>;
  /** Each shared wiki's folder, under the slug this face runs it by. */
  readonly workspaces: () => readonly WorkspaceFolder[];
  readonly realmAt: (slug: string) => string | null;
  /** The folders a mirror laid since the house stood, and the bound workspaces whose wiki nobody made yet. */
  readonly laid: Set<string>;
  readonly unmade: Set<string>;
  /** The share file moved under a folder's new id. */
  readonly sharesMoved: () => Promise<void>;
  /** A wiki begun under a name another one left starts with no agreement of that one's. */
  readonly bornClean: (id: string, dir: string) => Promise<void>;
  /** What the closing flush settled, for each commit seam. */
  readonly settled: () => readonly SettledMark[];
  /** The checkout floor's catch-up cut, where one stands. */
  readonly floor: Promise<unknown>;
}

export interface FaceFolders {
  /** The face's own pages poured: its wake answers nobody before. */
  readonly caughtUp: Promise<unknown>;
  /** Every folder this face fills took its watch. */
  readonly armed: Promise<unknown>;
  /** What the pour did, leaf by leaf. */
  outcome(): Promise<PourOutcome>;
  /** A mirror laid a folder, or this face came to be worn: whatever waited for that takes its watch. */
  look(): void;
  /** A wiki stands that an earlier reference found nowhere. */
  wikiStands(slug: string): void;
  /** A folder nobody founded waits here for this face's wear. */
  waits(): boolean;
  hush(): Promise<void>;
  seal(by: "down" | "leave", close: SittingClose): Promise<void>;
}

type PlaceOnIsland = (verb: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;

/** The three ports a folder's pour asks of the island that holds its wiki. */
const islandDoor = (place: PlaceOnIsland) => {
  const gate: PlaceOnIsland = (verb, args) => {
    const gated = islandAskRefusal(verb, args);   // a fallen engine or an overweight wave places nothing
    return gated !== null ? Promise.reject(new IslandVerbRefused(verb, gated.message, gated.refusal)) : place(verb, args);
  };
  return {
    submit: islandIngestSubmit(gate),
    sense: (uris?: readonly string[]): Promise<unknown> => gate("shore", { op: "sense", ...(uris !== undefined ? { uris: [...uris] } : {}) }),
    base: (tree: ReturnType<typeof openSyncedTree>) => islandBaseDoor(() => [(args) => gate("shore", args)], tree),
  };
};

interface IslandFolder {
  readonly slug: string;
  readonly dir: string;
  readonly name: string;
  /** The git tree whose history keeps the folder. */
  readonly tree: string;
  readonly did: string;
  readonly place: PlaceOnIsland;
  readonly settled: () => readonly SettledMark[];
  readonly behind: Promise<unknown>;
  readonly bag?: string;
  /** A tree the house never commits into says so here. */
  readonly commit?: () => Promise<SeamReading>;
}

/** One folder's watch, pouring into the island that holds its wiki. */
export function armIslandFolder(f: IslandFolder): FacePoolWatch {
  const log = (line: string): void => console.log(`[workspaces] ${line}`);
  const ports = pourBehindFloor(workspaceIngestPorts({ workspace: f.dir, slug: f.slug, ...islandDoor(f.place), did: f.did, heads: poolHeads(f.tree), log, ...(f.bag !== undefined ? { bag: f.bag } : {}) }), f.behind);
  return armWorkspaceWatch({ settled: f.settled, workspace: f.dir, tree: f.tree, name: f.name, log, ports: f.commit ? { ...ports, commit: f.commit } : ports });
}

export function standFaceFolders(o: FaceFoldersOptions): FaceFolders {
  const { houseRoot, folder: poolFolder, did: requestedBy } = o, pool = join(houseRoot, FACES_PROJECTION_DIR, poolFolder), heads = poolHeads(pool);
  const log = (line: string): void => console.log(`[faces] ${faceWho(o.ordinal)}: ${line}`);
  const leafOf = (dir: string): string => relative(houseRoot, dir).split(sep).join("/");
  /** Whether this face's own island writes the folder of the wiki it runs under `slug`. */
  const writesAt = (slug: string): boolean => fillsFolder(houseRoot, slug, { folder: poolFolder })
    || (!isPlaceWiki(slug) && !isPrivateProjectionSlug(slug) && wikiOwnerOf(houseRoot, slug) === undefined && claims(slug));
  const claims = (slug: string): boolean => {
    if (!o.claims.has(slug) && o.worn()) o.claims.set(slug, o.ordinal);
    return o.claims.get(slug) === o.ordinal;
  };
  const island = (slug: string) => islandDoor((verb, args) => o.place(slug, verb, args));
  let unfounded = false;
  const own = island(DAEMON_SHELF_SLUG), watches = new Set<FacePoolWatch>();
  const watch = armFacePoolWatch({
    pool, owner: poolFolder, log, settled: o.settled,
    ports: pourBehindFloor(poolIngestPorts({ pool, bags: o.bags, ...own, did: requestedBy, heads, log, wikiAt: (place) => wikiAtPlace(houseRoot, place, poolFolder, o.realmAt), personal: (slug) => isPrivateProjectionSlug(slug) ? own : island(slug) }), o.floor),
  });
  /** One shared folder's pour, into this face's own island of its wiki. */
  const armWorkspace = (slug: string, dir: string, name: string, tree: string, layer: { readonly bag?: string; readonly behind?: Promise<unknown> } = {}): FacePoolWatch => {
    const behind = layer.behind === undefined ? o.floor : Promise.all([o.floor, layer.behind.catch(() => undefined)]);
    const armed = armIslandFolder({ slug, dir, name, tree, did: requestedBy, place: (verb, args) => o.place(slug, verb, args), settled: o.settled, behind, ...(layer.bag !== undefined ? { bag: layer.bag } : {}) });
    watches.add(armed);
    return armed;
  };
  // EVERY WIKI LEAF POURS (reorg §0, "Sub-roots own many"): the disk names the leaves, never a label a fresh house has yet to
  // write. A realm leaf no label holds takes its place in the realm whose folder holds it (the folder's pet name, named now
  // where no label wears it), so its working layer lays where it stands and no quiet point moves it; the workspace folders
  // then read it as they read every labelled realm wiki. A face leaf beside the daemon wiki takes its own watch over the face
  // root's one tree. A leaf no road reaches (another realm holds its slug, its slug's working layer rests elsewhere, its folder
  // names no slug) names itself in the pour's outcome and takes no watch.
  const leaves = wikiLeavesOf(houseRoot, poolFolder);
  // EVERY REALM BAG LEAF POURS TOO (`realms/<pet>/bags/<slug>/`): a wiki's canon as its realm holds it on disk, into the wiki's
  // canon bag, before that wiki's working layer pours (a working copy forks its override base off the canon beneath it).
  const bagLeaves = bagLeavesOf(houseRoot);
  /** The wikis whose text the house ships: a checkout beside the house holds some of them, and a house with none names them all the same. */
  const ofHouse = (slug: string): boolean => o.sourced.has(slug) || isHouseCanonBag(slug);
  const named: LeafPour[] = [];
  // A realm bag leaf with no wiki leaf beside it declares its wiki too: its realm takes it as it takes a wiki leaf.
  const bagOnly = bagLeaves.filter((b) => b.malformed !== true && !leaves.some((l) => l.slug === b.slug));
  /** A realm leaf no label holds takes its place in the realm whose folder holds it; a name that names no wiki gets said. */
  const placeLeaf = (leaf: WikiLeaf): void => {
    if (leaf.malformed === true) { named.push({ leaf: leafOf(leaf.dir), slug: leaf.slug, failed: `its folder name "${leaf.slug}" names no wiki slug (lower-case letters, digits, '.', '_' and '-'), so no wiki mints for it` }); return; }
    if (leaf.owner !== "realm" || ofHouse(leaf.slug) || isPrivateProjectionSlug(leaf.slug) || realmPlacement(houseRoot).petNameOf(leaf.slug) !== null) return;
    // A wiki somebody handed over rests by its id in no realm, so its folder names none.
    if (leaf.pet === leaf.slug && handedRoot(houseRoot, leaf.slug)) return;
    try {
      if (nameRealm(houseRoot, leaf.pet).did === "named") console.log(`[realms] ${leaf.pet}: the realm takes the pet name its folder carries (realms/${leaf.pet}/)`);
      placeInRealm(houseRoot, leaf.pet, { slug: leaf.slug });
      console.log(`[realms] ${leaf.slug}: placed in the realm ${leaf.pet}, whose folder holds it`);
    } catch (e) { named.push({ leaf: leafOf(leaf.dir), slug: leaf.slug, failed: `its realm took no placement (${e instanceof Error ? e.message : String(e)})` }); }
  };
  for (const leaf of [...leaves, ...bagOnly]) { placeLeaf(leaf); writesAt(leaf.slug); }
  const pouring: Array<{ readonly leaf: string; readonly slug?: string; readonly watch: FacePoolWatch }> = [{ leaf: `${leafOf(pool)}/`, watch }];
  const wikiStands = (slug: string): void => {
    for (const word of new Set([folderWordOf(houseRoot, slug), slug])) watch.wikiStands(word);
    for (const p of pouring) if (p.slug === slug) void p.watch.caughtUp.then((at) => leafPourOf(p.leaf, slug, at).unheld === undefined ? undefined : p.watch.pourAgain());
  };
  const isNamed = (leaf: WikiLeaf): boolean => named.some((n) => n.leaf === leafOf(leaf.dir));
  // HOUSEHOLD SCOPE BY DEFAULT (operator ruling 2026-12-09): every face of the one human seats in every household realm, so a
  // realm leaf pours under each face; a share entry stands only as an exception that narrows it (`realmLeafOutside`). The PLACE holds
  // the herm's and the crossroads' working layers under every face (`isPlaceWiki`), so each leaf pours under each, entry or none.
  const askDaemon = o.ask;
  let downed = false;
  // THE DOWN AWAITS THE MINTS IT CUTS: the producer runs beside the boot, and the teardown flags it and waits its answer, so no
  // mint outlives the composition that asked it.
  let minting: Promise<void> = Promise.resolve();
  let newLeaves: NewLeafWatch | null = null;
  let endPour = (): void => {};
  const pourEnds = new Promise<void>((resolve) => { endPour = resolve; });
  let folderLaid = (): void => {};
  minting = (async () => {
    try {
      // THE FACE'S OWN PAGES COME FIRST: its book of names rests among them, and a word read before the book came back would begin its wiki twice.
      await Promise.race([watch.caughtUp, pourEnds]);
      if (downed) return;
      // THE DISK DECLARES (operator ruling 2026-12-09, by the disk-as-replica ruling): a leaf whose slug names no wiki this
      // house holds (no catalog entry the worn face reads, no working layer the ledger binds) mints here by the one road
      // `init-wiki` walks, the island's own under the worn face, before its watch arms. A realm leaf's label then
      // records the realm id the mint bound. A mint the island refuses names the leaf torn by the island's own words.
      const catalogued = await askDaemon("list-wikis", {}).then(
        (a) => { const w = (a as { wikis?: unknown } | null)?.wikis; return Array.isArray(w) ? w.filter((x): x is { slug: string; called?: unknown; kind?: unknown; handed?: unknown; word?: unknown; maker?: unknown; handle?: unknown } => typeof (x as { slug?: unknown })?.slug === "string") : []; },
        (e: unknown) => { console.warn(`[faces] the catalog read before the mints answered no list (${e instanceof Error ? e.message : String(e)}); each leaf's mint reads its own answer`); return []; });
      const listed = new Set<string>(catalogued.map((w) => w.slug));
      // THE EXCEPTIONS the share config's file names (`$LAR_ROOT/config/share.tid`, the file wins at each boot): only an entry narrows.
      // A word a person typed there reads as the worn face's key where this face wears it (`keyedShareEntry`).
      const handleIndex = o.ordinal;
      const petname = (await o.petname()) ?? poolFolder;
      const wornFace = { handleIndex, petname, key: o.relation };
      const markFace = { folder: poolFolder, petname, relation: wornFace.key };
      const ownHere = (slug: string): boolean => keepsItsOwn(houseRoot, slug, poolFolder);
      const sharesHere = (text: string | null): ReturnType<typeof pourSharesOf> =>
        pourSharesOf({ text, worn: wornFace, label: (key) => readFaceLabel(key, houseRoot), founderOf: (slug) => wikiOwnerOf(houseRoot, folderWordOf(houseRoot, slug)), ownHere, folderOf: (id) => { const word = folderWordOf(houseRoot, id); return word === id ? null : word; }, markedAt: (word) => idMarkedAt(houseRoot, word) });
      const { entries: exceptions, entryOf, ownerOf, unsettled: mayNarrow } = (() => {
        const path = join(larConfigHome(), SHARE_CONFIG_FILE);
        try { return sharesHere(existsSync(path) ? readFileSync(path, "utf8") : null); }
        catch (err) { console.warn(`[workspaces] the share file reads as none: ${String(err)}`); return sharesHere(null); }
      })();
      // A wiki the house names runs under its word, so its folder needs no mark to settle it.
      const unsettled = (word: string): readonly string[] => isPlaceWiki(word) || listed.has(word) ? [] : mayNarrow(word);
      for (const w of catalogued) {
        // A handed wiki names its maker first, so no mint below takes its folder for a wiki nobody made.
        if (typeof w.maker === "string") {
          try { settleHandedWiki(houseRoot, { slug: w.slug, maker: w.maker, ...(typeof w.handle === "string" ? { handle: w.handle } : {}) }); }
          catch (e) { console.warn(`[realms] ${w.word ?? w.slug}: a handed wiki's place on disk waits (${e instanceof Error ? e.message : String(e)})`); }
        }
        if (w.kind !== "user" || w.handed === true || ofHouse(w.slug)) continue;
        try { if (typeof w.called === "string") markFolder(houseRoot, markFace, { id: w.slug, word: w.called }); settleOwnWiki(houseRoot, w.slug, markFace); }
        catch (e) { console.warn(`[realms] ${w.slug}: its place on disk waits (${e instanceof Error ? e.message : String(e)})`); }
      }
      // THE SLUG THIS FACE RUNS A LEAF'S WIKI UNDER: a realm folder another face made pours into the wiki that face handed over.
      const runsAs = (leaf: Pick<WikiLeaf, "owner" | "slug">): string => leaf.owner === "realm" ? runsUnder(houseRoot, leaf.slug, wikiOwnerOf(houseRoot, leaf.slug), poolFolder) : idAtFolder(houseRoot, markFace, leaf.slug) ?? leaf.slug;
      /** TORN MARKS BEGIN NOTHING: with no mark to read, a word might found a second wiki beside the one its folder holds. */
      const tornMarks = (word: string): string | null => wornFace.key !== null && marksTorn(houseRoot, wornFace.key)
        ? `the marks that say which wiki each folder holds read torn (config/folder-marks/${wornFace.key}.json), so "${word}" names none yet; its files rest whole` : null;
      /** What the pour says of the realm whose folder holds a wiki. The house's own realms take no wiki a person makes, so their folders say nothing. */
      const realmAtPour = (pet: string | null): { readonly realm?: string; readonly "realm-or-none"?: string } => pet === null || houseWiki(pet) ? {} : { realm: pet, "realm-or-none": "yes" };
      // EACH BAG THIS FACE MADE COMES BACK BEFORE ANY WIKI THAT READS IT (`made-bags`): made again under the id its mark holds, then poured.
      const bagMarks = wornFace.key === null ? { bags: [], reads: {}, former: [] } : bagMarksForPour(houseRoot, { ...markFace, relation: wornFace.key });
      if (bagMarks === null) {
        const why = `the marks that say which bag each folder holds read torn (config/bag-marks/), so no made bag comes back from its folder; its files rest whole`;
        named.push({ leaf: `${leafOf(pool)}/bags/`, failed: why }); console.warn(`[faces] ${why}`);
      }
      const readsAtPour = (word: string): { readonly reads?: readonly string[] } => {
        const ids = [idAtFolder(houseRoot, markFace, word) ?? word, ...formerIdsAt(houseRoot, markFace, word)], reads = ids.flatMap((id) => bagMarks?.reads[id] ?? []);
        return reads.length === 0 ? {} : { reads: [...new Set(reads)] };
      };
      for (const { id, word } of bagMarks?.bags ?? []) {
        if (downed) return;
        const bag = bagUri(id), dir = join(pool, ENTITY_SHELVES.bags, word), at = leafOf(dir);
        try {
          await askDaemon("CREATE", { "bag-uri": bag, bag, yes: true });
          const stands = await Promise.race([o.place(DAEMON_SHELF_SLUG, "shore", { op: "bag-opens", bag, word }), pourEnds.then(() => null)]) as { stands?: unknown } | null;
          if (downed || stands === null) return;
          if (stands.stands !== true) throw new Error("the bag did not open here");
          pouring.push({ leaf: at, watch: armWorkspace(DAEMON_SHELF_SLUG, dir, at, pool, { bag }) });
        } catch (e) {
          const why = `the bag "${word}" did not come back (${e instanceof Error ? e.message : String(e)}); its files rest whole, and each wiki that reads it stands without it`;
          named.push({ leaf: at, failed: why }); console.warn(`[faces] ${at}: ${why}`);
        }
      }
      if (downed) return;
      /** Begin the wiki a folder's word names, under the id this face's mark holds or its book answers; the folder takes the mark. */
      const beginWiki = async (word: string, inRealm: string | null = null): Promise<{ slug?: unknown; status?: unknown; follows?: unknown } | null> => {
        const torn = tornMarks(word);
        if (torn !== null) throw new Error(torn);
        const begun = await askDaemon("init-wiki", { slug: idAtFolder(houseRoot, markFace, word) ?? word, word, ...readsAtPour(word), ...realmAtPour(inRealm) }) as { slug?: unknown; status?: unknown; follows?: unknown; standsIn?: readonly string[]; realmUnmet?: string } | null;
        if (begun?.realmUnmet !== undefined) console.warn(`[realms] realms/${inRealm}/wikis/${word}: its pages pour, and its wiki stands in no realm yet (${begun.realmUnmet})`);
        const says = begun?.standsIn ?? [];
        if (inRealm !== null && says.length > 1) console.warn(`[realms] ${word}: its folder rests in the realm ${inRealm}, and two moves made apart left its page in ${says.join(" and ")}. Nothing moved; \`lares rename title=lar://${begun?.slug ?? word}/ to=<realm>:lar://${word}/\` settles it`);
        if (typeof begun?.slug !== "string" || begun.slug === word) return begun;
        // A NEW CARD TAKES A FOLDER ITS PERSON'S FORMER CARD MARKED: each share entry follows the folder to its new wiki, and a start cut
        // short here finds the former mark standing and turns the entry then.
        const id = begun.slug, was = formerIdsAt(houseRoot, markFace, word).filter((one) => one !== id), path = join(larConfigHome(), SHARE_CONFIG_FILE);
        const followed = was.length === 0 || !existsSync(path) ? null : sharesFollowId(readFileSync(path, "utf8"), new Map(was.map((one) => [one, id])));
        if (followed !== null) { atomicWriteFileSync(path, followed); await o.sharesMoved(); }
        markFolder(houseRoot, markFace, { id, word });
        return begun;
      };
      const mintLeaf = async (leaf: WikiLeaf, arrives = false): Promise<void> => {
        if (isNamed(leaf) || ofHouse(leaf.slug) || isPrivateProjectionSlug(leaf.slug)) return;
        const label = readRealmLabels(houseRoot).flatMap((l) => l.realms.filter((r) => r.slug === leaf.slug).map(() => ({ petName: l.petName })))[0] ?? null;
        const own = idAtFolder(houseRoot, markFace, leaf.slug) ?? leaf.slug, elsewhere = ownedElsewhere(ownerOf(leaf.slug), petname);
        // A folder named by an id waits for the share that hands its wiki over: a start reads its pages and begins none.
        if (leaf.owner === "realm" && spellsId(leaf.slug)) {
          const why = `somebody outside this house made this wiki, and no share hands it to this face. Its files rest whole, and they pour once one does`;
          if (!listed.has(leaf.slug)) { named.push({ leaf: leafOf(leaf.dir), slug: leaf.slug, outside: why }); console.log(`[workspaces] ${leafOf(leaf.dir)}: ${why}`); }
          return;
        }
        // Another maker's folder runs here under a handed name, and its own maker's wear begins it.
        if (leaf.owner === "realm" && elsewhere && runsAs(leaf) !== leaf.slug) return;
        if (!mintsAtPour({ owner: leaf.owner, pet: leaf.pet, slug: leaf.slug, listed: listed.has(own), label, ownedElsewhere: elsewhere })) return;
        if (leaf.owner === "realm" && unsettled(leaf.slug).length > 0) return;
        if (leaf.owner === "realm" && !writesAt(own)) { if (!isPlaceWiki(own) && wikiOwnerOf(houseRoot, own) === undefined) unfounded = true; return; }
        const why = tornMarks(leaf.slug);
        if (why !== null) {
          named.push({ leaf: leafOf(leaf.dir), slug: leaf.slug, failed: why });
          console.warn(`[faces] ${leafOf(leaf.dir)}: ${why}`);
          return;
        }
        try {
          // The realm's folder pours into this mint, so its label names this face, whomever a former house wrote there.
          if (leaf.owner === "realm") markWikiFounded(houseRoot, leaf.slug, markFace);
          // A folder that arrives while the house stands begins its wiki.
          if (arrives) { await o.bornClean(own, leaf.dir); if (downed) return; }
          const minted = await beginWiki(leaf.slug, leaf.owner === "realm" ? leaf.pet : null);
          // A START THAT MAKES A RETIRED WIKI AGAIN clears as well, before the folder pours: that wiki's island went down with the last house.
          if (!arrives && typeof minted?.follows === "string") openSyncedTree().leavePaths(leaf.dir);
          console.log(`[faces] ${leafOf(leaf.dir)}: the disk declares "${leaf.slug}", and the pour minted it (${String(minted?.status ?? "minted")})`);
        } catch (e) {
          const why = e instanceof Error ? e.message : String(e);
          named.push({ leaf: leafOf(leaf.dir), slug: leaf.slug, failed: `the disk declares "${leaf.slug}" and its mint refused (${why})` });
          console.warn(`[faces] ${leafOf(leaf.dir)}: the mint refused (${why})`);
        }
      };
      for (const leaf of [...leaves, ...bagOnly]) { if (downed) return; await mintLeaf(leaf); }
      // An earlier card's marks leave once all they say stands under this card; anything that failed keeps them for the next start.
      if (!downed && bagMarks !== null && !named.some((one) => one.failed !== undefined)) dropFormerBagMarks(houseRoot, bagMarks.former);
      if (downed) return;
      // A REALM ALWAYS HOLDS A WIKI OF ITS OWN NAME: each label whose own-named wiki stands missing mints it by the same `init-wiki`, under the worn face.
      // The worn face's list names only what it reaches; a label that already names its own wiki founds no second one (`healOwnWikis`).
      try {
        // A word another face's label founds stands as that face's wiki, whatever slug this one runs it under.
        const now = new Set<string>(await askDaemon("list-wikis", {}).then((a) => { const w = (a as { wikis?: unknown } | null)?.wikis; return Array.isArray(w) ? w.flatMap((x) => (typeof (x as { slug?: unknown })?.slug === "string" ? [folderWordOf(houseRoot, (x as { slug: string }).slug)] : [])) : []; }));
        for (const slug of [...exceptions.map((e) => e.slug), ...readRealmLabels(houseRoot).flatMap((l) => l.realms.map((r) => r.slug))]) if (ownedElsewhere(ownerOf(slug), petname) || unsettled(folderWordOf(houseRoot, slug)).length > 0) now.add(folderWordOf(houseRoot, slug));
        for (const slug of readRealmLabels(houseRoot).flatMap((l) => l.realms.map((r) => r.slug))) if (!writesAt(idAtFolder(houseRoot, markFace, slug) ?? slug)) now.add(folderWordOf(houseRoot, slug));
        const healed = await healOwnWikis(houseRoot, now, async (slug) => { await beginWiki(slug, slug); });
        for (const line of healed.lines) console.log(`[realms] ${line}`);
      } catch (e) { console.warn(`[realms] the own-named wikis wait (${e instanceof Error ? e.message : String(e)})`); }
      if (downed) return;
      const standing = await askDaemon("list-wikis", {}).then((a) => ((a as { wikis?: unknown } | null)?.wikis ?? []) as Array<{ slug?: unknown }>, () => []);
      const folders = o.workspaces().filter((f) => writesAt(f.slug));
      const covered = new Map(folders.map((f) => [resolvePath(f.dir), f.slug] as const));
      const outsideOf = (leaf: WikiLeaf): LeafPour | null => leaf.owner !== "realm" ? null
        : isPlaceWiki(leaf.slug) ? { leaf: leafOf(leaf.dir), slug: leaf.slug, outside: "the place holds that wiki, and the house pours its folder" }
        : !writesAt(runsAs(leaf)) ? { leaf: leafOf(leaf.dir), slug: leaf.slug, outside: `"${leaf.slug}" belongs to ${wikiOwnerOf(houseRoot, leaf.slug) ?? "nobody yet"}, whose own engine pours this folder` }
        : runsAs(leaf) !== leaf.slug && listed.has(runsAs(leaf)) ? null
        : ownHere(leaf.slug) ? { leaf: leafOf(leaf.dir), slug: leaf.slug, outside: `this folder holds another maker's "${leaf.slug}"; this face keeps its own at ${FACES_PROJECTION_DIR}/${poolFolder}/wikis/${leaf.slug}` }
        : !listed.has(leaf.slug) && ownedElsewhere(ownerOf(leaf.slug), petname) ? { leaf: leafOf(leaf.dir), slug: leaf.slug, outside: `"${leaf.slug}" waits for its owner ${ownerOf(leaf.slug)} to be worn; that wear founds the wiki and pours this folder` }
        : unsettled(leaf.slug).length > 0 ? { leaf: leafOf(leaf.dir), slug: leaf.slug, nobody: true, outside: `"${leaf.slug}" may hold what ${unsettled(leaf.slug).map((word) => `"${word}"`).join(" or ")} narrows in config/share.tid, and no mark says which folder that share meant. It opens to nobody until a person says: \`lares wiki share ${leaf.slug} owner=<whose>\` says whose it is, and \`lares wiki share <old word> remove=true\` drops the old share` }
        : realmLeafOutside(leafOf(leaf.dir), leaf.slug, entryOf(leaf.slug), wornFace,
          // The worn face's own catalog says whether it holds the wiki (`list-wikis`): a face that does pours its own leaf.
          listed.has(runsAs(leaf)));
      // EACH REALM BAG LEAF POURS where the vessel grants its realm's `bags/` shelf the slug's canon mirror (the realm label
      // that holds the slug, `wikiHomeOf`); a leaf no grant reaches names itself and takes no watch.
      const canonPoured = new Map<string, Promise<unknown>>();
      for (const leaf of bagLeaves) {
        const at = leafOf(leaf.dir);
        if (leaf.malformed === true) { named.push({ leaf: at, slug: leaf.slug, failed: `its folder name "${leaf.slug}" names no wiki slug (lower-case letters, digits, '.', '_' and '-'), so no canon pours from it` }); continue; }
        const apart = ownHere(leaf.slug) ? outsideOf(leaf) : null;
        if (apart !== null) { named.push(apart); console.log(`[workspaces] ${at}: ${apart.outside}`); continue; }
        const home = wikiHomeOf(houseRoot, runsAs(leaf), poolFolder), granted = home?.shelf("bags") ?? null;
        const elsewhere = ofHouse(leaf.slug) ? "its canon rests in the checkout, which the floor carries"
          : isPrivateProjectionSlug(leaf.slug) ? "that slug holds one face's memory, which rests in the face's own root"
          : home?.holder === "face" ? "a face leaf declares that wiki, so its canon rests on that face's own shelf"
          : granted === null || resolvePath(granted) !== resolvePath(dirname(leaf.dir)) ? `the realm ${realmPlacement(houseRoot).petNameOf(leaf.slug) ?? "(none)"} holds that slug's canon, not ${leaf.pet}` : null;
        if (elsewhere !== null) { named.push({ leaf: at, slug: leaf.slug, failed: `no road pours it: ${elsewhere}` }); console.warn(`[workspaces] ${at}: no road pours it: ${elsewhere}`); continue; }
        const outside = outsideOf(leaf);
        if (outside !== null) { named.push(outside); console.log(`[workspaces] ${at}: ${outside.outside}`); continue; }
        const runs = runsAs(leaf), canonWatch = armWorkspace(runs, leaf.dir, at, join(houseRoot, REALMS_PROJECTION_DIR, leaf.pet), { bag: wikiBagUri(runs) });
        canonPoured.set(runs, canonWatch.caughtUp);
        pouring.push({ leaf: at, slug: runs, watch: canonWatch });
      }
      for (const { slug, dir, name, tree } of folders) {
        const leaf = leaves.find((l) => l.dir === resolvePath(dir));
        if (leaf !== undefined && isNamed(leaf)) continue;
        const outside = leaf !== undefined ? outsideOf(leaf) : null;
        if (outside !== null) { named.push(outside); console.log(`[workspaces] ${outside.leaf}: ${outside.outside}`); continue; }
        // A SHARE MAY NAME A FOLDER BEFORE ITS WIKI STANDS: the word leads to no bag yet, so the folder waits for the wiki and takes its watch then.
        if (leaf === undefined && standing.length > 0 && !isPlaceWiki(slug) && !standing.some((w) => w.slug === slug)) {
          o.unmade.add(resolvePath(dir));
          console.log(`[workspaces] ${name}: this face holds no wiki "${slug}" yet, so the folder waits for one`);
          continue;
        }
        const canon = canonPoured.get(slug);
        pouring.push({ leaf: leafOf(dir), slug, watch: armWorkspace(slug, dir, name, tree, canon !== undefined ? { behind: canon } : {}) });
      }
      const slugsCovered = new Set(folders.map((f) => f.slug));
      for (const leaf of leaves) {
        if (covered.has(leaf.dir) || isNamed(leaf)) continue;
        const at = leafOf(leaf.dir);
        const apart = ownHere(leaf.slug) ? outsideOf(leaf) : null;
        if (apart !== null) { named.push(apart); console.log(`[workspaces] ${at}: ${apart.outside}`); continue; }
        // A house wiki's folder in the face's own root holds that face's layer of it, and pours there; a realm's folder of that word holds nobody's.
        const elsewhere = leaf.owner === "realm" && ofHouse(leaf.slug) ? "its working layer rests beside its canon source in the checkout"
          : isPrivateProjectionSlug(leaf.slug) ? "that slug holds one face's memory, which rests in the face's own root"
          : slugsCovered.has(runsAs(leaf)) ? `its working layer rests at ${leafOf(folders.find((f) => f.slug === runsAs(leaf))!.dir)}, so a second folder would split it`
          : leaf.owner === "realm" && realmPlacement(houseRoot).petNameOf(leaf.slug) !== leaf.pet ? `the realm ${realmPlacement(houseRoot).petNameOf(leaf.slug) ?? "(none)"} holds that slug, not ${leaf.pet}` : null;
        if (elsewhere !== null) { named.push({ leaf: at, slug: leaf.slug, failed: `no road pours it: ${elsewhere}` }); console.warn(`[workspaces] ${at}: no road pours it: ${elsewhere}`); continue; }
        const outside = outsideOf(leaf);
        if (outside !== null) { named.push(outside); console.log(`[workspaces] ${at}: ${outside.outside}`); continue; }
        const runs = runsAs(leaf), canon = canonPoured.get(runs);
        pouring.push({ leaf: at, slug: runs, watch: armWorkspace(runs, leaf.dir, at, leaf.owner === "realm" ? join(houseRoot, REALMS_PROJECTION_DIR, leaf.pet) : pool, canon !== undefined ? { behind: canon } : {}) });
      }
      const watched = new Set([...folders.map((f) => resolvePath(f.dir)), ...leaves.map((l) => l.dir)].filter((dir) => !o.unmade.has(dir)));
      folderLaid = (): void => {
        if (downed) return;
        for (const { slug, dir, name, tree } of o.workspaces().filter((f) => writesAt(f.slug))) {
          const at = resolvePath(dir);
          if (!o.laid.has(at) || watched.has(at)) continue;
          watched.add(at);
          pouring.push({ leaf: leafOf(dir), slug, watch: armWorkspace(slug, dir, name, tree) });
        }
        // A wiki this face made since the arm, kept in the face's own root.
        for (const leaf of wikiLeavesOf(houseRoot, poolFolder)) {
          if (leaf.owner !== "face" || leaf.malformed === true || !o.laid.has(leaf.dir) || watched.has(leaf.dir)) continue;
          watched.add(leaf.dir);
          const runs = runsAs(leaf);   // the id its mark holds, as at the arm: a bag answers to no folder's word
          pouring.push({ leaf: leafOf(leaf.dir), slug: runs, watch: armWorkspace(runs, leaf.dir, leafOf(leaf.dir), pool) });
        }
      };
      folderLaid();
      // A FOLDER A PERSON LAYS WHILE THE HOUSE STANDS takes the steps the boot took for each it found: its place, its mint, its watch. The
      // island's own list answers first, so a wiki an act just made gets a watch and no second mint.
      const takeLeaf = async (leaf: WikiLeaf): Promise<void> => {
        if (downed || watched.has(leaf.dir)) return;
        const at = leafOf(leaf.dir), says = (l: LeafPour, why: string): void => { named.push(l); console.warn(`[workspaces] ${at}: ${why}`); };
        placeLeaf(leaf);
        if (isNamed(leaf)) { console.warn(`[workspaces] ${at}: ${named.find((n) => n.leaf === at)!.failed ?? "no wiki stands for it"}`); return; }
        const list = await askDaemon("list-wikis", {}) as { wikis?: ReadonlyArray<{ slug?: unknown }> } | null;
        // The list as it reads now: a wiki retired since the last look has left it, and its name stands free.
        if (Array.isArray(list?.wikis)) { listed.clear(); for (const w of list.wikis) if (typeof w.slug === "string") listed.add(w.slug); }
        await mintLeaf(leaf, true);
        if (downed || isNamed(leaf)) return;
        const outside = outsideOf(leaf);
        if (outside !== null) { says(outside, outside.outside!); return; }
        o.laid.add(leaf.dir);
        folderLaid();
        if (!watched.has(leaf.dir)) { const why = "another folder holds that wiki's words, so no road pours this one"; says({ leaf: at, slug: leaf.slug, failed: why }, why); }
      };
      newLeaves = watchNewLeaves({
        houseRoot, face: poolFolder, log: (line) => console.warn(`[workspaces] ${line}`),
        known: (leaf) => watched.has(leaf.dir) || o.laid.has(leaf.dir),
        left: (dir) => {
          // The watch follows the folder that left, so it hushes, and the name takes a fresh one where a folder stands there again.
          watched.delete(dir);
          o.laid.delete(dir);
          for (let i = named.length; i-- > 0;) if (named[i]!.leaf === leafOf(dir)) named.splice(i, 1);
          for (let i = pouring.length; i-- > 1;) if (pouring[i]!.leaf === leafOf(dir)) void pouring.splice(i, 1)[0]!.watch.hush();
        },
        arrived: (leaf) => { minting = minting.then(() => takeLeaf(leaf)).catch((e: unknown) => { console.warn(`[workspaces] ${leafOf(leaf.dir)}: its wiki waits for the next start (${e instanceof Error ? e.message : String(e)})`); }); },
      });
    } catch (e) {
      named.push({ leaf: `${leafOf(pool)}/`, failed: `the leaves took no arm (${e instanceof Error ? e.message : String(e)})` });
      console.warn(`[faces] the wiki leaves took no arm: ${e instanceof Error ? e.message : String(e)}`);
    }
  })();
  // A LEAF THE ARM COULD NOT POUR POURS AGAIN AT THE SETTLE: a wiki minted on this worn face after the arm, or a seat a share
  // landing granted since (the wear lands the household shares, then asks the settle again), reads as it stands at the ask,
  // never as the arm found it (`leafAnswers`).
  let askedBefore = false;
  const outcome = async (): Promise<PourOutcome> => { const again = askedBefore; askedBefore = true; newLeaves?.look(); await minting; return {
    leaves: [...named, ...await Promise.all(pouring.map(async (p) => {
      const first = leafPourOf(p.leaf, p.slug, await p.watch.caughtUp);
      return leafAnswers(first, again, async () => leafPourOf(p.leaf, p.slug, await p.watch.pourAgain()));
    }))],
  }; };
  return {
    caughtUp: watch.caughtUp, armed: minting.then(() => Promise.all([watch.armed, ...[...watches].map((one) => one.armed)])),
    outcome, look: () => { folderLaid(); }, wikiStands, waits: () => unfounded,
    hush: async () => { downed = true; newLeaves?.close(); endPour(); await minting; await Promise.all([watch, ...watches].map((one) => one.hush())); },
    seal: async (by, close) => { await Promise.all([watch, ...watches].map((one) => one[by](close))); },
  };
}
