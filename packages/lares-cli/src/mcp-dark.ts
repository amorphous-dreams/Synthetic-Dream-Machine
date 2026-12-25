/**
 * mcp-dark — what Iris's MCP seat answers off this disk while the house sleeps, and the shelf she greets a new session from.
 *
 * THE DOORS ANSWER AT ONCE (lar:///ha.ka.ba/memory/rulings/the-doors-answer-at-once). A `get` answers the record's words from
 * its disk projection or the checkout's canon (`house-down-get.ts`, the resolver `lares get` reads too), its has line naming the disk as the layer that answered; a
 * read that needs the engine answers `band/owed` with the command that runs it once the house stands. The words never pass as
 * the standing house's: every line says the house sleeps.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { execFile } from "node:child_process";
import { readShelf, type IrisShelf } from "@lararium/mesh/iris";
import { hermTakes } from "@lararium/mesh/wiki-recipe";
import { outboxDir } from "./outbox.js";

/** The most of one record a dark read hands over; the rest stands at the path its has line names. */
export const DARK_READ_MAX = 48_000;

const has = (name: string, params: string, role: string): string => `<<~ has name=\`${name}\` params=\`${params} ~ ${role.replace(/`/g, "'")}\`>>`;

/**
 * THE HERM ANSWERS FIRST (lar:///front.asks-the.herm-first): a house still waking serves its herm at the early door, and `lares get`
 * already knocks there, so the seat hands it the line. Null where no herm answered: the disk answers next.
 */
async function askHerm(argv: readonly string[], env: NodeJS.ProcessEnv): Promise<string | null> {
  const lares = join((await import("@lararium/mesh/node")).repoRoot, "packages/lares-cli/bin/lares.mjs");
  return new Promise((resolve) => {
    execFile(process.execPath, [lares, ...argv, "json=true"], { env, maxBuffer: 64 * 1024 * 1024 }, (_error, out) => {
      try {
        const { ok, data } = JSON.parse(out) as { ok?: boolean; data?: Record<string, unknown> };
        // A filter's page rides beside its has line, never inside it.
        const { human, titles, entries, total, next } = data ?? {};
        resolve(ok !== true || typeof human !== "string" ? null : total === undefined ? human : `${human}\n\n${JSON.stringify({ titles, entries, total, next })}`);
      }
      catch { resolve(null); }
    }).stdin?.end();
  });
}

/** The words a dark `get` hands over, or null where the call names no `get`. */
export async function darkRead(call: unknown, env: NodeJS.ProcessEnv, herm: typeof askHerm = askHerm): Promise<string | null> {
  const { name, arguments: raw } = (call ?? {}) as { name?: unknown; arguments?: unknown };
  if (name !== "get" || typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const { params, ...own } = raw as Record<string, unknown>;
  const fields = { ...(typeof params === "object" && params !== null && !Array.isArray(params) ? params : {}), ...own };
  const argv = ["get", ...Object.entries(fields).filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => `${k.replaceAll("_", "-")}=${typeof v === "object" ? JSON.stringify(v) : String(v)}`)];
  const early = hermTakes("get", fields) ? await herm(argv, env) : null;
  if (early !== null) return early;
  const { houseDownGet, houseDownLine } = await import("./house-down-get.js");
  const house = [env["LARES_HOUSE"], env["LAR_ROOT"]].find((v) => v?.trim().startsWith("/")) ?? null;
  // The canon never projects, so a dark read of it comes off the checkout's own bags.
  const bags = env["LAR_BAGS"] ?? join((await import("@lararium/mesh/node")).repoRoot, "bags");
  const answer = houseDownGet(argv, house, bags);
  if (answer === null) return null;
  if (answer.kind === "await") return has("get", "band/owed", `the house sleeps. ${houseDownLine(answer)}`);
  const holdings = answer.kind === "path" ? [{ holding: "disk", path: answer.path }] : answer.holdings;
  let texts: string[];
  try { texts = holdings.map((h) => readFileSync(h.path, "utf8")); } catch (error) { return has(answer.title, "band/owed", `the house sleeps, and its copy on disk would not open: ${String(error)}`); }
  // Copies that differ answer by path, each named: no copy gets guessed as the one meant.
  if (new Set(texts).size > 1) return `${has(answer.title, "layer/disk band/answered", "the house sleeps; these copies on disk differ, so read the one you mean")}\n\n${houseDownLine(answer)}`;
  const text = texts[0]!;
  const cut = text.length > DARK_READ_MAX ? `; the first ${DARK_READ_MAX} characters of ${text.length} follow` : "";
  return `${has(answer.title, "layer/disk band/answered", `the house sleeps; this copy rests at ${holdings.map((h) => h.path).join(" and ")}${cut}`)}\n\n${text.slice(0, DARK_READ_MAX)}`;
}

/** Where a seat keeps the shelf: beside its outbox, or null where this place names no house and no forge home. */
export function shelfPath(env: NodeJS.ProcessEnv): string | null {
  const dir = outboxDir(env);
  return dir === null ? null : join(dirname(dir), "iris-shelf.json");
}

/** The shelf the last seat here kept, else the one the CLI ships. */
export async function takeShelf(env: NodeJS.ProcessEnv): Promise<IrisShelf> {
  const path = shelfPath(env);
  try { const kept = path === null ? null : readShelf(JSON.parse(readFileSync(path, "utf8"))); if (kept !== null) return kept; } catch { /* none kept yet */ }
  return (await import("./iris-shelf-shipped.js")).SHIPPED_SHELF;
}

/** Keep the shelf whole: many seats share the file, so each writes beside it and renames. A disk that refuses costs the next session its quick hello alone. */
export function keepShelf(shelf: IrisShelf, env: NodeJS.ProcessEnv): void {
  const path = shelfPath(env);
  if (path === null) return;
  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(`${path}.${process.pid}`, JSON.stringify(shelf));
    renameSync(`${path}.${process.pid}`, path);
  } catch { /* the next session waits on its child, as a first one does */ }
}
