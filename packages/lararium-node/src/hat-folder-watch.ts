/**
 * hat-folder-watch — A FACE BESIDE THE SEAT KEEPS ITS FOLDERS WATCHED WHERE ITS WORDS RUN: its daemon folders while that wiki's engine
 * stands, and its other wikis' folders while the face wears. An unlocked face nobody calls keeps neither, and its edits wait on the disk.
 *
 * The seated hat's pour watches its whole face root (`liveHat`). A face lit beside the seat keeps its own daemon wiki in its own island, so
 * its daemon pages, canon and private layers pour straight into that island as they settle. Each other wiki whose folder this face's own hand
 * fills pours into that face's own island of it, in the face's root and in the realms it founded. A folder the seat's island writes (a share
 * both stand in, a workspace, one beside a canon source) asks for the seat (`owes`), and the seat's own catch-up pours it by the same
 * synced bases, so it lands as an edit and never reads as stale. No word of one face meets another's island.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { DAEMON_SHELF_SLUG, isPrivateProjectionSlug, FACES_PROJECTION_DIR } from "./bag-paths.js";
import { islandBaseDoor, islandIngestSubmit, poolIngestPorts, standsAsMirrored, workspaceIngestPorts, type IngestSubmit } from "./ingest-scan.js";
import { islandAskRefusal } from "./engine-watch.js";
import { IslandVerbRefused } from "./island-verb-ask.js";
import { poolHeads, type BaseFromGit } from "./pool-head.js";
import { armCheckoutWatch, armFacePoolWatch, CHECKOUT_SEAM, pourBehindFloor, type FacePoolWatch, type SittingClose } from "./watch-core.js";
import { wikiAtPlace } from "./face-realm-folders.js";
import { idAtFolder } from "./folder-marks.js";
import { fillsFolder } from "./wiki-home.js";
import { bagLeavesOf, wikiLeavesOf, type WikiLeaf } from "./wiki-leaves.js";

/** Why the seat gets asked, in the words its log line carries. */
export const FOLDER_ASKS_SEAT = "an edit in one of its wikis' folders";

/** Each named wiki a face keeps in its own root. */
const ownLeaves = (houseRoot: string, folder: string): WikiLeaf[] =>
  wikiLeavesOf(houseRoot, folder).filter((leaf) => leaf.owner === "face" && leaf.malformed !== true && !isPrivateProjectionSlug(leaf.slug));
/** Each folder a face's own hand fills, in its root and in the realms it founded, and how it stands: every file's name, size and hour. */
export function namedFolders(houseRoot: string, folder: string): Map<string, string> {
  const founded = [...wikiLeavesOf(houseRoot, null), ...bagLeavesOf(houseRoot)].filter((leaf) => leaf.malformed !== true && fillsFolder(houseRoot, leaf.slug, { folder }));
  return new Map([...ownLeaves(houseRoot, folder), ...founded].map((leaf) => [leaf.dir, standsAs(leaf.dir)] as const));
}
const standsAs = (dir: string): string => {
  try {
    return readdirSync(dir, { recursive: true, encoding: "utf8" }).sort().flatMap((rel) => {
      try { const at = statSync(join(dir, rel)); return at.isFile() ? [`${rel}:${at.size}:${at.mtimeMs}`] : []; } catch { return []; }
    }).join("\n");
  } catch { return "gone"; }
};

export interface HatFolderOptions {
  /** `daemon`: the face's own daemon folders, watched while that wiki's engine stands. `named`: its other wikis' folders, watched while the
   *  face wears. */
  readonly part: "daemon" | "named";
  readonly houseRoot: string;
  /** The face's folder under `faces/`. */
  readonly folder: string;
  readonly bags: { readonly wiki: string; readonly canon?: string };
  /** The face's actor: each wave lands under it. */
  readonly did: string;
  /** One verb in this hat's own island of the wiki `slug` names. */
  readonly place: (slug: string, verb: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  /** Whether this face founded the wiki a realm folder holds. */
  readonly founds: (slug: string) => boolean;
  /** Whether a wiki's folder stays with the seat's island whichever face founded it. */
  readonly stays: (slug: string) => boolean;
  /** Whether this hat's own island of the wiki, awake, writes the folder `dir`. */
  readonly pours: (slug: string, dir: string) => Promise<boolean>;
  /** An edit waits in the folder `dir`, which the seat's island alone writes; `still` reads whether it waits yet. */
  readonly owes: (dir: string, still: () => boolean) => void;
  /** How each named folder stood when this face last left the seat (`namedFolders`): the seat weighed those files already, so a file it
   *  could not land asks for no second turn. */
  readonly weighed: ReadonlyMap<string, string>;
  /** The checkout floor's catch-up cut, where one stands. */
  readonly floor: Promise<unknown>;
  readonly log: (line: string) => void;
}

export interface HatFolderWatch {
  /** Settles once both arms ran their catch-up. */
  readonly armed: Promise<unknown>;
  /** A mirror laid a folder: a wiki this face founded since the arm takes its watch. */
  look(): void;
  hush(): Promise<void>;
  down(close: SittingClose): Promise<void>;
  leave(close: SittingClose): Promise<void>;
}

export function armHatFolders(o: HatFolderOptions): HatFolderWatch {
  const pool = join(o.houseRoot, FACES_PROJECTION_DIR, o.folder), wikis = join(pool, "wikis"), heads = poolHeads(pool);
  const island = (slug: string) => {
    const place = (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
      const gated = islandAskRefusal(verb, args);
      return gated !== null ? Promise.reject(new IslandVerbRefused(verb, gated.message, gated.refusal)) : o.place(slug, verb, args);
    };
    return {
      submit: islandIngestSubmit(place),
      sense: (uris?: readonly string[]): Promise<unknown> => place("shore", { op: "sense", ...(uris !== undefined ? { uris: [...uris] } : {}) }),
      base: (tree: Parameters<typeof islandBaseDoor>[1]) => islandBaseDoor(() => [(args) => place("shore", args)], tree),
    };
  };
  /** The name a folder's wiki runs under: each leaf below speaks its folder's word, and every island, bag and grant this one. */
  const runs = (word: string): string => idAtFolder(o.houseRoot, { folder: o.folder }, word) ?? word;
  const own = island(DAEMON_SHELF_SLUG);
  // WHAT A MIRROR WROTE IS NO EDIT: the seat's island writes a shared wiki's folder at every save there, and none of that asks for the seat.
  const owes = (dir: string): void => {
    const still = (): boolean => o.weighed.get(dir) !== standsAs(dir) && !standsAsMirrored(dir);
    if (still()) o.owes(dir, still);
  };
  // A WAVE ONLY THE SEAT CAN CARRY lands nothing here: its files rest whole on the disk with their bases unmoved.
  const waits = (dir: string): IngestSubmit => async (wave) => { owes(dir); return { status: "error", requestId: wave.toBag, errorMessage: "it lands once the face takes the seat" }; };
  const armDaemon = (): FacePoolWatch => armFacePoolWatch({
    pool, owner: o.folder, log: o.log,
    ports: pourBehindFloor(poolIngestPorts({ pool, bags: o.bags, ...own, did: o.did, heads, wikiAt: (place) => wikiAtPlace(o.houseRoot, place, o.folder), personal: (slug) => isPrivateProjectionSlug(slug) ? own : !o.stays(slug) ? island(slug) : { submit: waits(join(wikis, slug)), sense: async () => {} }, log: o.log }), o.floor),
  });
  /** One folder's pour: into this hat's own island where that island writes it, and an ask for the seat where it does not. */
  const portsAt = (word: string, dir: string, bag: string | undefined, tree: BaseFromGit = heads): ReturnType<typeof workspaceIngestPorts> => {
    const slug = runs(word), at = { workspace: dir, slug, did: o.did, heads: tree, ...(bag === undefined ? {} : { bag }) };
    if (o.stays(slug)) return workspaceIngestPorts({ ...at, submit: waits(dir), sense: async () => { owes(dir); }, log: () => {} });
    const mine = island(slug);
    return workspaceIngestPorts({
      ...at, base: mine.base, log: o.log,
      submit: async (wave) => await o.pours(slug, dir) ? mine.submit(wave) : waits(dir)(wave),
      sense: async (uris) => { if (await o.pours(slug, dir)) await mine.sense(uris); else owes(dir); },
    });
  };
  const ports = new Map<string, ReturnType<typeof workspaceIngestPorts>>();
  const portsOf = (slug: string) => {
    const held = ports.get(slug) ?? portsAt(slug, join(wikis, slug), undefined);
    ports.set(slug, held);
    return held;
  };
  // A FOLDER THIS FACE FOUNDED IN A REALM takes its own watch: under another face's seat no other hand weighs it.
  const realmLeaves = (): ReadonlyArray<readonly [WikiLeaf, string | undefined]> => [
    ...wikiLeavesOf(o.houseRoot, null).map((leaf) => [leaf, undefined] as const), ...bagLeavesOf(o.houseRoot).map((leaf) => [leaf, wikiBagUri(runs(leaf.slug))] as const),
  ].filter(([leaf]) => leaf.malformed !== true && !o.stays(runs(leaf.slug)) && o.founds(leaf.slug));
  const realms: FacePoolWatch[] = [], watched = new Set<string>();
  let hushed = false;
  const look = (): void => { for (const [leaf, bag] of hushed ? [] : realmLeaves()) if (!watched.has(leaf.dir)) { watched.add(leaf.dir); realms.push(watchRealm(leaf, bag)); } };
  const watchRealm = (leaf: WikiLeaf, bag: string | undefined): FacePoolWatch => {
    const at = portsAt(leaf.slug, leaf.dir, bag, poolHeads(dirname(dirname(leaf.dir))));
    return armCheckoutWatch({ bags: leaf.dir, log: () => {}, ports: pourBehindFloor({ ...at, commit: async () => CHECKOUT_SEAM }, o.floor) });
  };
  mkdirSync(wikis, { recursive: true });
  if (o.part === "named") look();
  const watch = o.part === "daemon" ? armDaemon() : armCheckoutWatch({
    bags: wikis, log: () => {},
    ports: pourBehindFloor({
      catchUp: async () => { for (const { slug } of ownLeaves(o.houseRoot, o.folder)) await portsOf(slug).catchUp(); },
      wave: async (files) => {
        const by = new Map<string, string[]>();
        for (const file of files) { const slug = relative(wikis, file).split(sep)[0]!; if (!isPrivateProjectionSlug(slug)) by.set(slug, [...(by.get(slug) ?? []), file]); }
        for (const [slug, list] of by) await portsOf(slug).wave(list);
      },
      commit: async () => CHECKOUT_SEAM,
    }, o.floor),
  });
  return {
    armed: Promise.all([watch.caughtUp, ...realms.map((r) => r.caughtUp)]),
    look: () => { if (o.part === "named") look(); },
    hush: async () => { hushed = true; await Promise.all([watch.hush(), ...realms.map((r) => r.hush())]); },
    leave: async (close) => { await Promise.all([watch.leave(close), ...realms.map((r) => r.leave(close))]); },
    down: async (close) => { await Promise.all([watch.down(close), ...realms.map((r) => r.down(close))]); },
  };
}
