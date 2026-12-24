/**
 * surface-check — THE POOL CHECK, ON ITS OWN SHELF. Every pool's pre-commit hook runs the bare `lares surface check`, so each pool the
 * house commits as it stops starts one: this module reads the disk, the local git config and the share file, and loads the
 * house's door shelf alone, never the package index that opens the sealed stores. The one entry hands the hook's own line here
 * (`jalan.ts`); `commands/surface.ts` calls the same check for every other spelling.
 */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import {
  poolGit, faceSegmentRefusal, FACES_PROJECTION_DIR, REALMS_PROJECTION_DIR, REALM_PLANES,
  larHouseRoot, larConfigHome, larWorkspacesHome, findRealmLabel, realmPlacement, realmRoot,
} from "@lararium/node/door";
import { parseShareFile, SHARE_CONFIG_FILE, type ShareEntry } from "@lararium/mesh/share-config";
import { WORKSPACE_NAME_RE } from "@lararium/mesh/workspace-name";
import { emit, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import { envValue, VESSEL_IMAGE_ENV, surfaceEnvPath } from "../surface-env.js";

/** What the check reads from the house, injectable for a scratch house. */
export interface CheckDoors {
  /** The house root the face and realm roots stand under (`faces/`, `realms/`). */
  projections(): string;
  /** The house's config home. */
  config(): string;
  /** Where the command runs (`check` reads the repo standing here). */
  cwd(): string;
  /** The directory a workspace name binds on this machine, or null where it binds none. */
  workspace(name: string): string | null;
}

/** A directory standing at `dir`, else null. */
export const dirOrNull = (dir: string): string | null => { try { return statSync(dir).isDirectory() ? dir : null; } catch { return null; } };

/** Where the house stands for this door: the root LAR_ROOT names, or the container house's host root. */
export type SurfaceHouse = { readonly kind: "root" } | { readonly kind: "host"; readonly house: string };

/**
 * THE HOUSE THIS DOOR READS. LAR_ROOT named (or the vessel's own marker standing): that root, as every house door reads it.
 * Neither, with LARES_HOUSE named (the environment first, else the env file the shim reads): the container house's host
 * root, an absolute path. None of those: a refusal by name.
 */
export function surfaceHouse(env: Readonly<Record<string, string | undefined>> = process.env): SurfaceHouse {
  if ((env["LAR_ROOT"] ?? "").trim() !== "" || (env[VESSEL_IMAGE_ENV] ?? "").trim() !== "") return { kind: "root" };
  const envFile = surfaceEnvPath(env);
  let text: string | null = null;
  try { text = envFile === null ? null : readFileSync(envFile, "utf8"); } catch { text = null; }
  const house = envValue("LARES_HOUSE", env, text);
  if (house.startsWith("/")) return { kind: "host", house: resolve(house) };
  throw new SurfaceRefused("surface-house-unnamed", `LAR_ROOT names no house root and no container house stands (${envFile ?? "~/.lares/lares-surface.env"} names no absolute LARES_HOUSE): set LAR_ROOT, or name LARES_HOUSE there`);
}

/**
 * THE WORKSPACES THE HOST BINDS: each `<name>=<dir>` pair LARES_WORKSPACES names (the environment first, else the env file the
 * shim reads), the very directories the shim binds at `/lar/workspaces/<name>`. A pair naming no absolute directory reads none.
 */
export function hostWorkspaces(env: Readonly<Record<string, string | undefined>>): ReadonlyMap<string, string> {
  const envFile = surfaceEnvPath(env);
  let text: string | null = null;
  try { text = envFile === null ? null : readFileSync(envFile, "utf8"); } catch { text = null; }
  const out = new Map<string, string>();
  for (const pair of envValue("LARES_WORKSPACES", env, text).split(";")) {
    const at = pair.indexOf("=");
    if (at <= 0) continue;
    const name = pair.slice(0, at).trim(), dir = pair.slice(at + 1).trim();
    if (WORKSPACE_NAME_RE.test(name) && dir.startsWith("/") && !out.has(name)) out.set(name, resolve(dir));
  }
  return out;
}

/** A refusal this door names by code. */
export class SurfaceRefused extends Error {
  override readonly name = "SurfaceRefused";
  constructor(readonly code: string, message: string) { super(`${code}: ${message}`); }
}

/**
 * Run git in `cwd` with an empty global config and no system config, every `GIT_*` name stripped: the pools' one walled git
 * (`poolGit`), so nothing this door writes or reads reaches past the pool.
 */
export const surfaceGit = poolGit;

/** One local config value, or null where the pool sets none. */
export function localConfig(root: string, key: string): string | null {
  const r = surfaceGit(root, ["config", "--local", "--get", key]);
  return r.code === 0 ? r.out.trim() : null;
}

/** One breach the pool check names. */
export interface SurfaceBreach { readonly code: string; readonly message: string }

export const real = (p: string): string => { try { return realpathSync(p); } catch { return resolve(p); } };

/** `inner` stands at or below `outer`. */
export const within = (inner: string, outer: string): boolean => { const r = relative(outer, inner); return r === "" || (!r.startsWith("..") && !r.startsWith(sep) && r !== ".."); };

/** The entity roots of one kind standing in this house: each folder under `<root>/<dir>/`. */
function houseRoots(projections: string, dir: string): string[] {
  const at = join(projections, dir);
  let names: string[];
  try { names = readdirSync(at); } catch { return []; }
  return names.filter((n) => faceSegmentRefusal(n) === null).map((n) => join(at, n)).filter((p) => { try { return statSync(p).isDirectory(); } catch { return false; } });
}

/** The face roots standing in this house: each folder under `faces/`. */
export const houseFaceRoots = (projections: string): string[] => houseRoots(projections, FACES_PROJECTION_DIR);

/** The realm roots standing in this house: each folder under `realms/`. */
export const houseRealmRoots = (projections: string): string[] => houseRoots(projections, REALMS_PROJECTION_DIR);

/** How deep below an entity root the check looks for a nested tree: a plane, a slug folder in it, and one more. */
const NESTED_DEPTH = 3;

/** Each folder below `root` (to `NESTED_DEPTH`, dot folders unread) holding its own `.git`. */
function nestedTrees(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string, depth: number): void => {
    if (depth > NESTED_DEPTH) return;
    let entries: import("node:fs").Dirent[];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (!e.isDirectory() || e.name.startsWith(".")) continue;
      const d = join(dir, e.name);
      if (existsSync(join(d, ".git"))) { out.push(d); continue; }
      walk(d, depth + 1);
    }
  };
  walk(root, 1);
  return out.sort();
}

/** THE POOL CHECK over the repo whose top stands at `top`, in a house whose root is `projections` (the root the face and realm
 *  roots stand under) and whose settings rest in `config`. */
export function surfaceCheck(top: string, projections: string, config: string): SurfaceBreach[] {
  const breaches: SurfaceBreach[] = [];
  const at = real(top);
  for (const home of [projections, config]) {
    if (within(real(home), at)) breaches.push({ code: "surface-house-root", message: `the repo at ${at} holds the house's ${home}: no repo roots at the house root or config/ (one pool per face, under faces/<pet name>/)` });
  }
  // ONE TREE PER ENTITY: a face root or a realm root holds the one tree; a tree nested below it splits that root's history.
  const entityRoots = [...houseFaceRoots(projections), ...houseRealmRoots(projections)].map(real);
  for (const root of entityRoots) {
    if (root !== at && within(at, root)) breaches.push({ code: "surface-nested-tree", message: `the repo at ${at} nests inside the entity root ${root}: that root holds the one tree (its .git at ${root}), never a tree below it` });
  }
  if (entityRoots.includes(at)) {
    for (const nested of nestedTrees(at)) breaches.push({ code: "surface-nested-tree", message: `a tree stands nested at ${nested} inside the entity root ${at}: the root's one tree holds it (a realm root lifts it at the next re-stand, or by \`lares surface init realm=true\`)` });
  }
  for (const other of houseRealmRoots(projections).map(real)) {
    if (other !== at && within(other, at)) breaches.push({ code: "surface-other-realm", message: `the repo at ${at} holds the realm root ${other}: one tree per realm, at its own root` });
  }
  const roots = houseFaceRoots(projections).map((p) => ({ path: real(p), petname: p.slice(p.lastIndexOf(sep) + 1) }));
  for (const other of roots) {
    if (other.path !== at && within(other.path, at)) breaches.push({ code: "surface-other-face", message: `the repo at ${at} holds the face "${other.petname}"'s root ${other.path}: one pool per face` });
  }
  const signing = localConfig(at, "user.signingkey");
  for (const other of roots) {
    if (other.path === at || within(at, other.path) || within(other.path, at) || !existsSync(join(other.path, ".git"))) continue;
    const theirKey = localConfig(other.path, "user.signingkey");
    if (signing !== null && signing !== "" && theirKey === signing) breaches.push({ code: "surface-signing-key-shared", message: `the signing key also signs the face "${other.petname}"'s pool (${other.path}): each face signs with its own` });
  }
  return breaches;
}

/** The share entries the house's config holds (`config/share.tid`); none where no file stands or it reads malformed. */
export function houseShareEntries(config: string): ShareEntry[] {
  try { return parseShareFile(readFileSync(join(config, SHARE_CONFIG_FILE), "utf8")); } catch { return []; }
}

/** One tree a realm's wikis rest in: the realm's own root (`kind: "realm"`, holding every wiki no workspace takes) or a workspace a
 *  share entry binds for one wiki (`kind: "workspace"`), with the wiki slugs it holds. */
export interface RealmPool { readonly kind: "realm" | "workspace"; readonly root: string; readonly slugs: readonly string[] }

/**
 * THE TREES A NAMED REALM'S WIKIS REST IN: the realm's root `<root>/realms/<realm pet name>/` for every wiki its label names
 * that no workspace takes, and the workspace each share entry names for its wiki (where that workspace binds here); `unlaid` names
 * each wiki of the realm's root whose folder stands nowhere yet. A pet name no label carries refuses by name; an entry naming a
 * workspace that binds nowhere refuses by name.
 */
export function realmPoolsOf(doors: CheckDoors, petName: string): { readonly petName: string; readonly pools: readonly RealmPool[]; readonly unlaid: readonly string[] } {
  const projections = doors.projections();
  const label = findRealmLabel(projections, petName);
  if (label === null) throw new SurfaceRefused("surface-realm-unnamed", `no realm on this house wears the pet name ${JSON.stringify(petName)}: \`lares realm list\` names them`);
  const entries = houseShareEntries(doors.config());
  const at = realmPlacement(projections);
  const inRoot: string[] = [], unlaid: string[] = [];
  const workspaces: RealmPool[] = [];
  for (const { slug } of label.realms) {
    const name = entries.find((r) => r.kind === "wiki" && r.slug === slug)?.workspace?.trim();
    if (name) {
      const dir = doors.workspace(name);
      if (dir === null) throw new SurfaceRefused("surface-realm-workspace-unbound", `the share entry for "${slug}" names the workspace "${name}", and it binds no directory here: bind it (\`workspace=${name}=<dir>\` at \`up\`, or LARES_WORKSPACES)`);
      workspaces.push({ kind: "workspace", root: dir, slugs: [slug] });
      continue;
    }
    inRoot.push(slug);
    if (dirOrNull(join(at.wikisBase(slug) ?? join(realmRoot(projections, label.petName), REALM_PLANES.wikis), slug)) === null) unlaid.push(slug);
  }
  return { petName: label.petName, pools: [{ kind: "realm", root: realmRoot(projections, label.petName), slugs: inRoot }, ...workspaces], unlaid };
}

/** The pool a repo top stands as: a realm root's pet name, or the wiki slug of a share entry's workspace whose top stands there;
 *  else null (a face pool, or no pool). */
export function realmAt(top: string, doors: CheckDoors): string | null {
  const at = real(top);
  const realms = real(join(doors.projections(), REALMS_PROJECTION_DIR));
  const parts = relative(realms, at).split(sep);
  if (within(at, realms) && parts.length === 1 && parts[0] !== "") return parts[0]!;
  for (const entry of houseShareEntries(doors.config())) {
    const name = entry.workspace?.trim();
    if (entry.kind !== "wiki" || !name) continue;
    let dir: string | null = null;
    try { dir = doors.workspace(name); } catch { dir = null; }
    if (dir !== null && real(dir) === at) return entry.slug;
  }
  return null;
}

/** What the realm check found: each breach, and each warning it names without refusing. */
export interface RealmCheck { readonly breaches: readonly SurfaceBreach[]; readonly warnings: readonly string[] }

/**
 * THE REALM CHECK over the realm pool `name` (a realm root, or a workspace) whose top stands at `top`. Beside the pool check's
 * house-wide entries (no repo at the house root or config/, no house face root inside, no tree nested below an entity root), it refuses a
 * `faces/` folder at the pool's top or at the top of a wiki or bag folder it holds: a face root rests in its own pool, never inside a
 * realm's. A pet name binds nothing: an author naming a face, an index file and a remote on a cabal of one's realm all pass, since a
 * realm pool commits unsigned under the realm's identity and carries no crypto identity a remote could join.
 */
export function surfaceCheckRealm(top: string, name: string, projections: string, config: string): RealmCheck {
  const at = real(top);
  const breaches: SurfaceBreach[] = surfaceCheck(top, projections, config).filter((b) => b.code !== "surface-signing-key-shared");
  const tops = [at, ...[REALM_PLANES.wikis, REALM_PLANES.bags].flatMap((plane) => {
    try { return readdirSync(join(at, plane), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(at, plane, e.name)); } catch { return []; }
  })];
  for (const t of tops) {
    if (existsSync(join(t, FACES_PROJECTION_DIR))) breaches.push({ code: "surface-realm-face-root", message: `${join(t, FACES_PROJECTION_DIR)} stands inside the realm pool "${name}": a face root rests in its own pool (faces/<pet name>/), never in a realm's` });
  }
  return { breaches, warnings: [] };
}

/** The realm `realm=<realm pet name>` names (null where absent), or why the line names none it can act on (`words`: a word past the verb strays). */
export function realmOption(args: ParsedArgs, words = false): { readonly realm: string | null } | { readonly stray: string } {
  if (words && args.positional.length > 1) return { stray: `unknown word "${args.positional[1]}"` };
  const named = args.options["realm"];
  if (named === undefined) return { realm: null };
  if (typeof named !== "string" || faceSegmentRefusal(named) !== null) return { stray: `realm= names a realm's pet name (one folder: no '/', '\\', ':' or leading dot), never ${JSON.stringify(named)}` };
  return { realm: named };
}

/** The repo top a check reads: the repo standing at the command's working directory. */
function checkTop(doors: CheckDoors): string {
  const r = surfaceGit(doors.cwd(), ["rev-parse", "--show-toplevel"]);
  if (r.code !== 0) throw new SurfaceRefused("surface-no-repo", `no git repository stands at ${doors.cwd()}`);
  return r.out.trim();
}

export async function cmdCheck(args: ParsedArgs, doors: CheckDoors): Promise<number> {
  const named = realmOption(args, true);
  if ("stray" in named) return refuseUsage(args, "surface check", helpLines("surface check"), named.stray);
  if (named.realm !== null) return cmdCheckRealm(args, doors, named.realm);
  const top = checkTop(doors);
  if (!existsSync(join(top, ".git"))) throw new SurfaceRefused("surface-no-repo", `no git repository stands at ${top}`);
  const realm = realmAt(top, doors);
  const { breaches, warnings } = realm !== null
    ? surfaceCheckRealm(top, realm, doors.projections(), doors.config())
    : { breaches: surfaceCheck(top, doors.projections(), doors.config()), warnings: [] as string[] };
  const scope = realm !== null ? { realm } : {};
  if (breaches.length === 0) {
    emit(args, {
      ok: true, data: { top, ...scope, breaches: [], warnings },
      human: () => {
        console.log(realm !== null ? `lares surface check: ${top} holds the realm "${realm}" alone, under its own identity` : `lares surface check: ${top} holds one face's planes alone`);
        for (const w of warnings) console.warn(`  warn ${w}`);
      },
    });
    return 0;
  }
  emit(args, {
    ok: false,
    error: { code: "surface-check-breach", message: breaches.map((b) => b.message).join("; ") },
    data: { top, ...scope, breaches, warnings },
    human: () => {
      console.error(`lares surface check: ${breaches.length} breach(es) in ${top}`);
      for (const b of breaches) console.error(`  ${b.code}: ${b.message}`);
      for (const w of warnings) console.warn(`  warn ${w}`);
    },
  });
  return 1;
}

/** CHECK A REALM: the realm check over each tree its wikis rest in that stands on disk; exit 1 names each breach with its pool. */
async function cmdCheckRealm(args: ParsedArgs, doors: CheckDoors, petName: string): Promise<number> {
  const { petName: realm, pools } = realmPoolsOf(doors, petName);
  const standing = pools.filter((p) => existsSync(join(p.root, ".git")));
  if (standing.length === 0) throw new SurfaceRefused("surface-no-pool", `no pool of the realm "${realm}" stands yet: run \`lares surface init realm=${realm}\``);
  const read = standing.map((p) => ({ ...p, ...surfaceCheckRealm(p.root, p.kind === "realm" ? realm : p.slugs[0]!, doors.projections(), doors.config()) }));
  const breaches = read.flatMap((r) => r.breaches.map((b) => ({ ...b, pool: r.root })));
  const warnings = read.flatMap((r) => r.warnings);
  emit(args, {
    ok: breaches.length === 0,
    ...(breaches.length === 0 ? {} : { error: { code: "surface-check-breach", message: breaches.map((b) => b.message).join("; ") } }),
    data: { realm, pools: read.map((r) => r.root), breaches, warnings },
    human: () => {
      if (breaches.length === 0) console.log(`lares surface check: the realm "${realm}" holds ${read.length} pool(s), each under its own identity`);
      else { console.error(`lares surface check: ${breaches.length} breach(es) in the realm "${realm}"`); for (const b of breaches) console.error(`  ${b.code}: ${b.message}`); }
      for (const w of warnings) console.warn(`  warn ${w}`);
    },
  });
  return breaches.length === 0 ? 0 : 1;
}

/** The check's doors over the house LAR_ROOT names. */
export const ROOT_CHECK_DOORS: CheckDoors = {
  projections: () => larHouseRoot(),
  config: () => larConfigHome(),
  cwd: () => process.cwd(),
  workspace: (name) => dirOrNull(join(larWorkspacesHome(), name)),
};

/** The check's doors over the container house's host root. */
export function hostCheckDoors(house: string, env: Readonly<Record<string, string | undefined>> = process.env): CheckDoors {
  const workspaces = hostWorkspaces(env);
  return {
    projections: () => house,
    config: () => join(house, "config"),
    cwd: ROOT_CHECK_DOORS.cwd,
    workspace: (name) => { const dir = workspaces.get(name); return dir === undefined ? null : dirOrNull(dir); },
  };
}

/** Run one `surface` verb, its refusal named in the door's grammar. */
export async function surfaceVerb(args: ParsedArgs, verb: string, run: () => Promise<number>): Promise<number> {
  try { return await run(); }
  catch (err) {
    if (!(err instanceof SurfaceRefused)) throw err;
    emit(args, { ok: false, error: { code: err.code, message: err.message }, human: () => console.error(`lares surface ${verb}: ${err.message}`) });
    return 1;
  }
}

/** THE HOOK'S OWN LINE, the bare `lares surface check`: the pool standing at the working directory, in the house this process reads. */
export function runCheckLine(args: ParsedArgs): Promise<number> {
  return surfaceVerb(args, "check", async () => {
    const house = surfaceHouse();
    return await cmdCheck(args, house.kind === "root" ? ROOT_CHECK_DOORS : hostCheckDoors(house.house));
  });
}
