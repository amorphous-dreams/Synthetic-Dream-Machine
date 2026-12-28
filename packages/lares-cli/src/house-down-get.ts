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
 * THE LAYOUT, READ AS THE MIRRORS WRITE IT: a record at `lar:///<root>/<path>` rests at
 * `<holding dir>/<root>/<path>.<ext>`, where the holding dir stands three below the house root's owner dirs (a face's
 * `faces/<face>/wikis/<slug>`, `faces/<face>/bags/<slug>`, a realm's `realms/<realm>/wikis/<slug>`), five for a face's private
 * layer (`faces/<face>/<realm>/wikis/<slug>/personal`), or one below the canon source (`LAR_BAGS`, one slug dir per bag) where the
 * house names one. The resolver reads those holdings alone, so a root of any
 * count of terms answers and a folder inside a wiki never reads as a holding.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */

import { readdirSync } from "node:fs";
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

/** The directories exactly `depth` below `root`, relative to it, in name order. */
function dirsAt(root: string, depth: number): string[] {
  if (depth === 0) return [""];
  return dirsAt(root, depth - 1).flatMap((at) => {
    let entries: import("node:fs").Dirent[];
    try { entries = readdirSync(join(root, at), { withFileTypes: true }); } catch { return []; }
    return entries.filter((e) => e.isDirectory() && e.name !== ".git").map((e) => join(at, e.name)).sort();
  });
}

/** The record's body in one holding: `<path>.<ext>` (a `.tid`, `.mem`, `.md`, …), never a `.meta` sidecar and never a longer name. */
function bodyIn(holding: string, segments: readonly string[]): string | null {
  const dir = join(holding, ...segments.slice(0, -1)), lead = `${segments[segments.length - 1]!}.`;
  let leaves: string[];
  try { leaves = readdirSync(dir).sort(); } catch { return null; }
  const body = leaves.find((name) => name.startsWith(lead) && /^[^.]+$/.test(name.slice(lead.length)) && !SIDECAR.test(name));
  return body === undefined ? null : join(dir, body);
}

/** One holding that carries a title: where it rests, labeled by its holding dir (relative to the root it stands under). */
export interface Holding { readonly holding: string; readonly path: string }

/** Every holding of a `lar:///` title: the house's face and realm pools first (name order), then the canon source (`LAR_BAGS`). */
export function projectionHoldings(house: string, title: string, canonBags: string | null): Holding[] {
  if (!URI.test(title)) return [];
  const segments = title.replace(URI, "").split("/");
  if (segments.some((seg) => seg === "" || seg === "." || seg === ".." || /[\\\0]/.test(seg))) return [];
  const out: Holding[] = [];
  const roots: Array<{ root: string; label: string; depth: number }> = [{ root: join(house, FACES_PROJECTION_DIR), label: FACES_PROJECTION_DIR, depth: 3 }, { root: join(house, REALMS_PROJECTION_DIR), label: REALMS_PROJECTION_DIR, depth: 3 }];
  if (canonBags !== null && canonBags.trim() !== "") roots.push({ root: canonBags, label: "canon-bags", depth: 1 });
  for (const { root, label, depth } of roots) {
    for (const at of dirsAt(root, depth)) {
      const path = bodyIn(join(root, at), segments);
      if (path !== null) out.push({ holding: `${label}/${at}`, path });
    }
  }
  // A face's private layers rest deeper, under the realm that holds their wiki.
  const faces = join(house, FACES_PROJECTION_DIR);
  for (const at of dirsAt(faces, 5)) {
    const [, realm, shelf, , layer] = at.split("/");
    if (realm === "wikis" || realm === "bags" || shelf !== "wikis" || !["personal", "draft", "temp"].includes(layer!)) continue;
    const path = bodyIn(join(faces, at), segments);
    if (path !== null) out.push({ holding: `${FACES_PROJECTION_DIR}/${at}`, path });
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
  const resting = read.ok && read.lar.path !== "" && read.lar.grant === null && read.lar.fragment === null ? titleOfLar({ ...read.lar, pin: null }) : title;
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
 *
 * `form=text` ASKS FOR THE WORDS ALONE, so its stdout carries words or nothing: a path or an await there would land in a caller's file as the page's own
 * text. The same line goes to stderr, and the exit reads 6, the owed one.
 */
export function answerHouseDown(argv: readonly string[], house: string | null, canonBags: string | null = process.env["LAR_BAGS"] ?? null,
  write: (text: string) => void = (text) => { process.stdout.write(text); },
  aside: (text: string) => void = (text) => { process.stderr.write(text); }): number | null {
  const json = argv.includes("json=true");
  const unspoken = argv[0] === "get" ? recipeUnspokenDown(argv) : null;
  if (unspoken !== null) {
    write(json ? `${JSON.stringify({ ok: false, error: { code: "recipe-unspoken", message: unspoken } })}\n` : `lares get: ${unspoken}\n`);
    return 2;
  }
  const answer = houseDownGet(argv, house, canonBags);
  if (answer === null) return null;
  if (!json && argv.includes("form=text")) {
    aside(answer.kind === "await" ? `${houseDownLine(answer)}\n` : `lares get: owed: the house stands down, and form=text asks for the words. The page rests on disk at:\n${houseDownLine(answer)}\n`);
    return 6;
  }
  write(json ? `${JSON.stringify({ ok: true, data: houseDownData(answer) })}\n` : `${houseDownLine(answer)}\n`);
  return 0;
}
