/**
 * residue-gauge — ONLY GEMS OUTLIVE THE CREST, MEASURED (lar:///ha.ka.ba/kahua/memory/work/residue-gauge).
 *
 * A lane's residue reads as the share of its writing that still stands after Aftermath. Two records carry it, both in the herm's
 * working layer (the place's own floor document, never a face stage):
 *
 *   TALLY  `<ROOT>/tally/<lane>`            written-bytes and writes, grown by every write a seated stream makes (msg, put, ah)
 *   RECORD `<ROOT>/<lane>/<crest>`      each burn's reading (whole or partial), or a final hum's where nothing burned:
 *                                           written, standing, ratio, the gems it lifted, and what the burn took
 *
 * The arithmetic stands once, in `@lararium/tw5/residue-math` (the wiki VM reads it as `lares.residue`); this file holds only the host
 * door: the child process that reaches the herm and the tally write.
 */
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { RESIDUE_RECIPE, tallyOf, tallyTitleOf, type Tally } from "@lararium/tw5/residue-math";

type Fields = Readonly<Record<string, string>>;

/** The house as the gauge reaches it: the herm's record door, or a fake in a test. */
export interface ResidueHouse {
  get(title: string): Promise<Fields | null | undefined>;
  put(title: string, fields: Record<string, string>, text?: string): Promise<boolean>;
}

/** Land one write on its lane's tally; false where no lane stamps or no door answers. */
export async function tallyWrite(house: ResidueHouse, tally: Tally | null): Promise<boolean> {
  if (tally === null) return false;
  const title = tallyTitleOf(tally.lane);
  const prev = await house.get(title);
  if (prev === undefined) return false;
  return await house.put(title, tallyOf(prev, tally.lane, tally.bytes));
}

/**
 * The live herm door: the record door reached through this CLI, from a neutral directory with no seat card named, so the
 * tally's own put stamps as nobody and touches no lane. One call per act.
 */
export function liveResidueHouse(bin: readonly string[] = [process.execPath, process.argv[1] ?? "lares"]): ResidueHouse {
  const call = (argv: readonly string[]): Promise<{ code: number; out: string }> => new Promise((res) => {
    const env = { ...process.env }; delete env["LARES_SEAT_CARD"]; delete env["LARES_SUMMONED"];
    const child = spawn(bin[0]!, [...bin.slice(1), ...argv, `recipe=${RESIDUE_RECIPE}`, "json=true"], { stdio: ["ignore", "pipe", "ignore"], cwd: tmpdir(), env });
    let out = "";
    child.stdout.on("data", (d: Buffer) => { out += d.toString(); });
    child.on("exit", (c) => res({ code: c ?? 1, out }));
    child.on("error", () => res({ code: 127, out: "" }));
  });
  const json = (out: string): { ok?: boolean; data?: Record<string, unknown> } | null => {
    try { return JSON.parse(out.trim().split("\n").filter(Boolean).pop() ?? "") as { ok?: boolean; data?: Record<string, unknown> }; } catch { return null; }
  };
  return {
    async get(title) {
      const j = json((await call(["get", `title=${title}`])).out);
      if (!j) return undefined;
      const t = j.data?.["tiddler"] as { fields?: Record<string, unknown> } | null | undefined;
      if (!t?.fields) return null;
      return Object.fromEntries(Object.entries(t.fields).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : String(v)]));
    },
    async put(title, fields, text) {
      return json((await call(["put", `title=${title}`, `fields=${JSON.stringify(fields)}`, ...(text === undefined ? [] : [`text=${text}`])])).out)?.ok === true;
    },
  };
}
