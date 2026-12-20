/**
 * house-down-get — what a `get` answers while the house stands down (no vessel, or a door that answers nothing).
 *
 * Operator ruling, 2026-12-05: a read the house CAN answer without its engine answers with the bare file path of the
 * requested tiddler or meme: its plaintext projection under the house root (`<root>/faces/…`, `<root>/realms/…`, the host
 * shim binds `$LARES_HOUSE/faces` and `$LARES_HOUSE/realms`), where the mirrors already wrote it. A read that needs the engine (a filter, a render, an
 * aperture beyond the whole text, a slot) never raises a one-off wiki: it answers an AWAIT, naming the read and the exact
 * command that runs it once the house stands, for an AI to ingest later or a human to run. A title with no projection
 * answers the await too.
 *
 * ONE RESOLVER, TWO SURFACES: the CLI's `lares get` (the host bridge's refused door, and a daemon socket that holds none)
 * and the MCP `get` tool (which runs the CLI line when its own socket reaches no daemon) read the layout here.
 *
 * THE LAYOUT, READ AS THE MIRRORS WRITE IT: a record at `lar:///<w.w.w>/<path>` rests at
 * `<holding dir>/<w.w.w>/<path>.<ext>`, where the holding dir stands anywhere beneath the projections root (a face's
 * `faces/<face>/wikis/<slug>`, `faces/<face>/bags/<slug>`, a realm's `realms/<realm>/wikis/<slug>`, `bags/<slug>`) or
 * beneath the canon source (`LAR_BAGS`, one slug dir per bag) where the house names one. The resolver walks directories,
 * never listing a bag, and the first holding dir in name order wins.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { addressedParams } from "@lararium/mesh/address-fold";
import { islandBookOf } from "@lararium/mesh/island";
import { readQualifiedLar, titleOfLar } from "@lararium/mesh/realm-prefix";
import { splitCall, type CallLine } from "./parse-args.js";
/** The owner sub-roots the mirrors project into (`bag-paths.ts` `FACES_PROJECTION_DIR`, `REALMS_PROJECTION_DIR`), named here so this door
 *  loads no engine module. */
const FACES_PROJECTION_DIR = "faces", REALMS_PROJECTION_DIR = "realms";

/** The answer of a house that stands down. */
export type HouseDownAnswer =
  | { readonly kind: "path"; readonly title: string; readonly path: string }
  /** More than one holding holds the title: every path, each labeled by its holding. */
  | { readonly kind: "paths"; readonly title: string; readonly holdings: readonly { readonly holding: string; readonly path: string }[] }
  | { readonly kind: "await"; readonly read: string; readonly command: string; readonly why: string };

/** How deep beneath a root a holding dir may stand (`faces/<face>/wikis/<slug>` is three below the projections root). */
const HOLDING_DEPTH = 4;
/** The sidecar and tool suffixes that name no record body. */
const SIDECAR = /\.(meta|git)$/;

const URI = /^lar:\/\/\//;

/** The apertures whose answer IS the record's whole text: absent, or reaching arc and past. */
function readsWhole(raw: string | undefined): boolean {
  const text = (raw ?? "").trim().toLowerCase();
  if (text === "") return true;
  const [head = "", rank] = text.split("/");
  if (rank !== undefined) return rank === "arc" || rank === "theme";
  if (/^[0-9]+$/.test(head)) return Number(head) >= 13;
  return head === "arc" || head === "theme";
}

/** The params a plain file can answer: a title, an optional bag/form/json word, a whole-range aperture. */
const FILE_PARAMS: ReadonlySet<string> = new Set(["title", "bag", "form", "json", "aperture"]);

/** One word as a shell quotes it where the word holds a space or a quote. */
const shellWord = (word: string): string => (/[\s'"`$\\]/.test(word) ? `'${word.replace(/'/g, "'\\''")}'` : word);

/** Every path beneath `root` (to `depth` below) whose holding dir carries `<first segment>/<rest>.<ext>`, in name order. */
function findAllBeneath(root: string, segments: readonly string[], depth: number, out: string[] = []): string[] {
  const first = segments[0]!;
  const last = segments[segments.length - 1]!;
  let entries: import("node:fs").Dirent[];
  try { entries = readdirSync(root, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)); }
  catch { return out; }
  if (entries.some((e) => e.isDirectory() && e.name === first)) {
    const dir = join(root, ...segments.slice(0, -1));
    let leaves: string[] = [];
    try { leaves = readdirSync(dir).sort(); } catch { leaves = []; }
    // The record's body: `<last>.<ext>` (a `.tid`, `.mem`, `.md`, …), never a `.meta` sidecar.
    const body = leaves.find((name) => name.startsWith(`${last}.`) && !SIDECAR.test(name) && name.slice(last.length + 1) !== "");
    if (body !== undefined) out.push(join(dir, body));
  }
  if (depth <= 0) return out;
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === ".git" || entry.name === first) continue;
    findAllBeneath(join(root, entry.name), segments, depth - 1, out);
  }
  return out;
}

/** One holding that carries a title: where it rests, labeled by its holding dir (relative to the root it stands under). */
export interface Holding { readonly holding: string; readonly path: string }

/** Every holding of a `lar:///` title: the house's face and realm pools first (name order), then the canon source (`LAR_BAGS`). */
export function projectionHoldings(house: string, title: string, canonBags: string | null): Holding[] {
  if (!URI.test(title)) return [];
  const segments = title.replace(URI, "").split("/");
  if (segments.some((seg) => seg === "" || seg === "." || seg === ".." || /[\\\0]/.test(seg))) return [];
  if (!/^[^/]+\.[^/]+\.[^/]+$/.test(segments[0]!)) return [];
  const out: Holding[] = [];
  const roots: Array<{ root: string; label: string }> = [{ root: join(house, FACES_PROJECTION_DIR), label: FACES_PROJECTION_DIR }, { root: join(house, REALMS_PROJECTION_DIR), label: REALMS_PROJECTION_DIR }];
  if (canonBags !== null && canonBags.trim() !== "") roots.push({ root: canonBags, label: "canon-bags" });
  for (const { root, label } of roots) {
    if (!existsSync(root)) continue;
    for (const path of findAllBeneath(root, segments, HOLDING_DEPTH)) {
      const rel = path.slice(root.length + 1).split("/");
      const holding = rel.slice(0, rel.length - segments.length).join("/");
      out.push({ holding: holding === "" ? label : `${label}/${holding}`, path });
    }
  }
  return out;
}

/**
 * THE HOLDINGS A STOOD-DOWN HOUSE NAMES: a single holding answers, and several answer together (every path labeled), never
 * one guessed. A house standing down wears no face, so no face rule narrows them (rulings/the-worn-face-is-the-default-reach).
 */
export function projectionFileFor(house: string, title: string, canonBags: string | null): Holding[] {
  return projectionHoldings(house, title, canonBags);
}

/**
 * The answer of a `get` line while the house stands down, or null where the line holds no `get` this door answers (another
 * verb, a bench read by `work=`). `argv` leads with the verb word; `house` names the house root on this disk.
 */
export function houseDownGet(argv: readonly string[], house: string | null, canonBags: string | null = null): HouseDownAnswer | null {
  if (argv[0] !== "get") return null;
  let line: CallLine;
  try { line = splitCall(argv); } catch { return null; }
  if (line.words.length !== 1 || line.params["work"] !== undefined) return null;
  const command = `lares ${argv.map(shellWord).join(" ")}`;
  const title = line.params["title"] ?? "";
  const asked = title !== "" ? `read ${title}${line.params["aperture"] !== undefined ? ` at aperture ${line.params["aperture"]}` : ""}` : `read ${argv.slice(1).join(" ") || "the record list"}`;
  const needsEngine = Object.keys(line.params).some((name) => !FILE_PARAMS.has(name)) || line.params["filter"] !== undefined
    || title === "" || !readsWhole(line.params["aperture"]);
  if (needsEngine) {
    return { kind: "await", read: asked, command, why: "the read needs the house's engine (a filter, a render, a slot, or an aperture past the whole text), and the house stands down" };
  }
  if (house === null || house.trim() === "") {
    return { kind: "await", read: asked, command, why: "no house root is named (the host names it as LARES_HOUSE, the vessel as LAR_ROOT), so no projection reads, and the house stands down; cure: name the house root, or run the command once the house stands" };
  }
  // An address rests on disk under its record's own title: the folder names the wiki, and every holding answers labeled.
  const read = readQualifiedLar(title);
  const resting = read.ok && read.lar.path !== "" && read.lar.who === null && read.lar.fragment === null ? titleOfLar({ ...read.lar, pin: null }) : title;
  const held = projectionFileFor(house, resting, canonBags);
  if (held.length === 0) {
    return { kind: "await", read: asked, command, why: `no projection under ${join(house, FACES_PROJECTION_DIR)} or ${join(house, REALMS_PROJECTION_DIR)} holds ${title}, and the house stands down` };
  }
  // A title that names a wiki answers labeled even from one holding, since the folder it rests in may belong to another wiki.
  if (held.length === 1 && resting === title) return { kind: "path", title, path: held[0]!.path };
  return { kind: "paths", title, holdings: held };
}

/** The lines an answer prints: the bare path alone, or the await's one sentence. */
export function houseDownLine(answer: HouseDownAnswer): string {
  if (answer.kind === "path") return answer.path;
  if (answer.kind === "paths") return answer.holdings.map((h) => `${h.holding}: ${h.path}`).join("\n");
  return `lares get: house-down await: ${answer.why}. Read owed: ${answer.read}. Once the house stands, run: ${answer.command}`;
}

/** The envelope data of an answer, for a caller that asks `json=true`. */
export function houseDownData(answer: HouseDownAnswer): Record<string, unknown> {
  if (answer.kind === "paths") return { "house-down": true, title: answer.title, holdings: answer.holdings };
  return answer.kind === "path"
    ? { "house-down": true, title: answer.title, path: answer.path }
    : { "house-down": true, await: { read: answer.read, command: answer.command, why: answer.why } };
}

/** The refusal a `get` line naming `recipe=` draws with no vessel to ask: the one the vessel speaks, over no island book, so the word rides as the wiki's own. */
function recipeUnspokenDown(argv: readonly string[]): string | null {
  let line: CallLine;
  try { line = splitCall(argv); } catch { return null; }
  const word = line.params["recipe"];
  if (line.words.length !== 1 || word === undefined) return null;
  const said = addressedParams(line.params, { book: islandBookOf({ labels: word === "" || word === "default" ? {} : { [word]: word } }) });
  return `recipe-unspoken: lares get takes no recipe; the address in title= names the wiki; cure: lares get ${Object.entries(said).map(([k, v]) => shellWord(`${k}=${String(v)}`)).join(" ")}`;
}

/**
 * Print the answer a stood-down house gives a `get` line and return its exit (0: a path and an await both answer; 2: the line named `recipe=`), or null
 * where the line holds no `get` this door answers. `json=true` on the line asks the envelope; any other asks the bare line.
 */
export function answerHouseDown(argv: readonly string[], house: string | null, canonBags: string | null = process.env["LAR_BAGS"] ?? null,
  write: (text: string) => void = (text) => { process.stdout.write(text); }): number | null {
  const json = argv.includes("json=true");
  const unspoken = argv[0] === "get" ? recipeUnspokenDown(argv) : null;
  if (unspoken !== null) {
    write(json ? `${JSON.stringify({ ok: false, error: { code: "recipe-unspoken", message: unspoken } })}\n` : `lares get: ${unspoken}\n`);
    return 2;
  }
  const answer = houseDownGet(argv, house, canonBags);
  if (answer === null) return null;
  write(json ? `${JSON.stringify({ ok: true, data: houseDownData(answer) })}\n` : `${houseDownLine(answer)}\n`);
  return 0;
}
