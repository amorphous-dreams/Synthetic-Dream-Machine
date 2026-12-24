import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import type { LarInstance } from "./instance.js";
import { readCarrierFiles } from "../../packages/lararium-tw5/src/carrier-files.js";
import { rootMetaFields } from "../../packages/lararium-tw5/src/root-meta.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
/** Each house-canon carrier's path by the title its frame declares, walked once per process. */
let CANON_PATHS: Map<string, string> | null = null;

/**
 * THE FILE THE HOUSE'S CANON HOLDS UNDER `title`: the corpus walk (`readCarrierFiles`, the walk the checkout floor cut reads)
 * finds every tracked carrier under `bags/`, and the one whose frame declares `title` answers with its absolute path. A suite
 * names canon by its house address, never by a file path. Throws by title where no carrier declares it.
 */
export function canonCarrierPath(title: string): string {
  if (!CANON_PATHS) {
    CANON_PATHS = new Map();
    for (const c of readCarrierFiles(REPO_ROOT)) {
      if (!c.path.startsWith("bags/")) continue;
      const declared = rootMetaFields(readFileSync(join(REPO_ROOT, c.path), "utf8"))["title"];
      if (typeof declared === "string" && declared) CANON_PATHS.set(declared, join(REPO_ROOT, c.path));
    }
  }
  const found = CANON_PATHS.get(title);
  if (found === undefined) throw new Error(`canonCarrierPath: no carrier under bags/ declares ${title}`);
  return found;
}

/** Move each landed carrier family from a wiki working slot into its canon bag. */
export async function promoteLoadedTitles(
  lar: LarInstance,
  answer: unknown,
  slug: string,
): Promise<void> {
  const data = answer && typeof answer === "object" && !Array.isArray(answer)
    ? (answer as { data?: unknown }).data
    : undefined;
  const titleAnswer = data && typeof data === "object"
    ? (data as { titles?: unknown }).titles
    : undefined;
  if (titleAnswer && typeof titleAnswer === "object" && !Array.isArray(titleAnswer) &&
      typeof (titleAnswer as { boundedArrayCount?: unknown }).boundedArrayCount === "number") {
    throw new Error("the answer bounds its titles; promote a smaller LOAD");
  }
  const titles = Array.isArray(answer)
    ? answer.filter((title): title is string => typeof title === "string")
    : Array.isArray(titleAnswer)
      ? titleAnswer.filter((title): title is string => typeof title === "string")
      : [];
  if (titles.length === 0) {
    throw new Error(`promotion refused: LOAD answer carries no landed titles: ${JSON.stringify(answer)}`);
  }
  const working = `lar:///ha.ka.ba/wikis/${slug}/working`;
  const canon = `lar:///ha.ka.ba/bags/${slug}`;
  const roots = titles.filter((title) =>
    !titles.some((candidate) => candidate !== title &&
      (title.startsWith(`${candidate}#`) || title.startsWith(`${candidate}/`))),
  );
  for (const title of roots) {
    const moved = await lar.cli([
      "lar:///carriage.bag.moves", `title=${title}`, `from=${working}`, `to=${canon}`, "yes=true", "json=true",
    ]);
    if (moved.json?.["ok"] !== true) {
      throw new Error(`promotion MOVE refused ${title}: ${JSON.stringify(moved.json ?? moved.stderr)}`);
    }
    const familySize = titles.filter((member) =>
      member === title || member.startsWith(`${title}#`) || member.startsWith(`${title}/`),
    ).length;
    const movedCount = Number((moved.json["data"] as { moved?: unknown } | undefined)?.moved ?? 0);
    if (movedCount < familySize) {
      throw new Error(`promotion MOVE ${title} carried ${movedCount} title(s), expected its ${familySize}-title family`);
    }
  }
}

/** Seed a user bag: load the carrier into the lares wiki's working layer, then COPY its root family into `bag`. A COPY from a slot rides the daemon's reach (a MOVE out of a slot would route into the wiki island, which reaches no deep bag). */
export async function seedUserBag(lar: { cli: (a: readonly string[]) => Promise<{ json: Record<string, unknown> | null; stdout: string; stderr: string }> }, file: string, bag: string): Promise<void> {
  const ld = await lar.cli(["lar:///carriage.bag.loads", `source-uri=${file}`, "to=lar:///ha.ka.ba/wikis/lararium/working", "yes=true", "json=true"]);
  if (ld.json?.["ok"] !== true) throw new Error(`seed LOAD refused: ${JSON.stringify(ld.json)}`);
  const titles = (((ld.json["data"] as { titles?: string[] } | undefined)?.titles) ?? []);
  const roots = titles.filter((t) => !titles.some((c) => c !== t && (t.startsWith(`${c}#`) || t.startsWith(`${c}/`))));
  for (const title of roots) {
    const mv = await lar.cli(["lar:///carriage.bag.copies", `title=${title}`, "from=lar:///ha.ka.ba/wikis/lararium/working", `to=${bag}`, "yes=true", "json=true"]);
    if (mv.json?.["ok"] !== true) throw new Error(`seed COPY refused ${title}: ${JSON.stringify(mv.json)}`);
  }
}

/**
 * A LIVE EDIT OF A FLOOR CARRIER (the-floor: a write equal to its floor record clears the overlay entry, so the floor answers
 * beneath and nothing reaches a mirror). The checkout's canon rides the floor, so a suite that wants the overlay to take, read
 * back and mirror a write feeds a copy of the carrier canon holds under `title`, its first heading carrying `mark`: that slot
 * stands in the overlay, the rest of the carrier falls through to the floor, and the mirror renders the carrier whole. Returns
 * the copy's path (a scratch dir).
 */
export function liveEditOf(title: string, mark = "(live edit)"): string {
  const file = canonCarrierPath(title);
  const before = readFileSync(file, "utf8");
  const after = before.replace(/^(!\s+\S.*)$/m, `$1 ${mark}`);
  if (after === before) throw new Error(`liveEditOf: ${file} carries no heading to edit`);
  const out = join(mkdtempSync(join(tmpdir(), "lares-live-edit-")), basename(file));
  writeFileSync(out, after);
  return out;
}

/**
 * A CARRIER THE FLOOR NEVER HELD: a copy of the carrier canon holds under `title`, every address `from` turned to `to`, so its
 * whole family lands live in the bag it enters (no floor record beneath any member). Returns the copy's path (a scratch dir).
 */
export function freshCarrierOf(title: string, from: string, to: string): string {
  const after = readFileSync(canonCarrierPath(title), "utf8").split(from).join(to);
  const out = join(mkdtempSync(join(tmpdir(), "lares-fresh-carrier-")), `${to}.mem`);
  writeFileSync(out, after);
  return out;
}
