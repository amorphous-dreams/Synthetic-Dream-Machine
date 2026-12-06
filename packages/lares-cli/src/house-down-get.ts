/**
 * house-down-get — what a `get` answers while the house stands down (no vessel, or a door that answers nothing).
 *
 * Operator ruling, 2026-12-05: a read the house CAN answer without its engine answers with the bare file path of the
 * requested tiddler or meme: its plaintext projection under the house root (`<root>/projections/…`, the host shim binds
 * `$LARES_HOUSE/projections`), where the mirrors already wrote it. A read that needs the engine (a filter, a render, an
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
import { splitCall, type CallLine } from "./parse-args.js";

/** The answer of a house that stands down. */
export type HouseDownAnswer =
  | { readonly kind: "path"; readonly title: string; readonly path: string }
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

/** The params a plain file can answer: a title, an optional recipe/bag/face/form/json word, a whole-range aperture. */
const FILE_PARAMS: ReadonlySet<string> = new Set(["title", "recipe", "bag", "face", "form", "json", "aperture", "ask-budget-ms"]);

/** One word as a shell quotes it where the word holds a space or a quote. */
const shellWord = (word: string): string => (/[\s'"`$\\]/.test(word) ? `'${word.replace(/'/g, "'\\''")}'` : word);

/** The first path beneath `root` (to `depth` below) whose holding dir carries `<first segment>/<rest>.<ext>`. */
function findBeneath(root: string, segments: readonly string[], depth: number): string | null {
  const first = segments[0]!;
  const last = segments[segments.length - 1]!;
  let entries: import("node:fs").Dirent[];
  try { entries = readdirSync(root, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)); }
  catch { return null; }
  if (entries.some((e) => e.isDirectory() && e.name === first)) {
    const dir = join(root, ...segments.slice(0, -1));
    let leaves: string[] = [];
    try { leaves = readdirSync(dir).sort(); } catch { leaves = []; }
    // The record's body: `<last>.<ext>` (a `.tid`, `.mem`, `.md`, …), never a `.meta` sidecar.
    const body = leaves.find((name) => name.startsWith(`${last}.`) && !SIDECAR.test(name) && name.slice(last.length + 1) !== "");
    if (body !== undefined) return join(dir, body);
  }
  if (depth <= 0) return null;
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === ".git" || entry.name === first) continue;
    const found = findBeneath(join(root, entry.name), segments, depth - 1);
    if (found !== null) return found;
  }
  return null;
}

/** The projection file of a `lar:///` title, or null where no mirror holds one. The canon source (`LAR_BAGS`) reads beside the house's own. */
export function projectionFileFor(house: string, title: string, canonBags: string | null): string | null {
  if (!URI.test(title)) return null;
  const segments = title.replace(URI, "").split("/");
  if (segments.some((seg) => seg === "" || seg === "." || seg === ".." || /[\\\0]/.test(seg))) return null;
  if (!/^[^/]+\.[^/]+\.[^/]+$/.test(segments[0]!)) return null;
  const roots = [join(house, "projections"), ...(canonBags !== null && canonBags.trim() !== "" ? [canonBags] : [])];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const found = findBeneath(root, segments, HOLDING_DEPTH);
    if (found !== null) return found;
  }
  return null;
}

/**
 * The answer of a `get` line while the house stands down, or null where the line holds no `get` this door answers (another
 * verb, a bench read by `work=`). `argv` leads with the verb word; `house` names the house root on this disk.
 */
export function houseDownGet(argv: readonly string[], house: string, canonBags: string | null = null): HouseDownAnswer | null {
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
  const file = projectionFileFor(house, title, canonBags);
  if (file === null) {
    return { kind: "await", read: asked, command, why: `no projection under ${join(house, "projections")} holds ${title}, and the house stands down` };
  }
  return { kind: "path", title, path: file };
}

/** The lines an answer prints: the bare path alone, or the await's one sentence. */
export function houseDownLine(answer: HouseDownAnswer): string {
  if (answer.kind === "path") return answer.path;
  return `lares get: house-down await: ${answer.why}. Read owed: ${answer.read}. Once the house stands, run: ${answer.command}`;
}

/** The envelope data of an answer, for a caller that asks `json=true`. */
export function houseDownData(answer: HouseDownAnswer): Record<string, unknown> {
  return answer.kind === "path"
    ? { "house-down": true, title: answer.title, path: answer.path }
    : { "house-down": true, await: { read: answer.read, command: answer.command, why: answer.why } };
}

/**
 * Print the answer a stood-down house gives a `get` line and return its exit (0: a path and an await both answer), or null
 * where the line holds no `get` this door answers. `json=true` on the line asks the envelope; any other asks the bare line.
 */
export function answerHouseDown(argv: readonly string[], house: string, canonBags: string | null = process.env["LAR_BAGS"] ?? null,
  write: (text: string) => void = (text) => { process.stdout.write(text); }): number | null {
  const answer = houseDownGet(argv, house, canonBags);
  if (answer === null) return null;
  const json = argv.includes("json=true");
  write(json ? `${JSON.stringify({ ok: true, data: houseDownData(answer) })}\n` : `${houseDownLine(answer)}\n`);
  return 0;
}
