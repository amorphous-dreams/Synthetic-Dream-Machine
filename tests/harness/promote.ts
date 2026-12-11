import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import type { LarInstance } from "./instance.js";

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
  const ld = await lar.cli(["lar:///carriage.bag.loads", `source-uri=${file}`, "to=lar:///ha.ka.ba/wikis/lares/working", "yes=true", "json=true"]);
  if (ld.json?.["ok"] !== true) throw new Error(`seed LOAD refused: ${JSON.stringify(ld.json)}`);
  const titles = (((ld.json["data"] as { titles?: string[] } | undefined)?.titles) ?? []);
  const roots = titles.filter((t) => !titles.some((c) => c !== t && (t.startsWith(`${c}#`) || t.startsWith(`${c}/`))));
  for (const title of roots) {
    const mv = await lar.cli(["lar:///carriage.bag.copies", `title=${title}`, "from=lar:///ha.ka.ba/wikis/lares/working", `to=${bag}`, "yes=true", "json=true"]);
    if (mv.json?.["ok"] !== true) throw new Error(`seed COPY refused ${title}: ${JSON.stringify(mv.json)}`);
  }
}

/**
 * A LIVE EDIT OF A FLOOR CARRIER (the-floor: a write equal to its floor record clears the overlay entry, so the floor answers
 * beneath and nothing reaches a mirror). The checkout's canon rides the floor, so a suite that wants the overlay to take, read
 * back and mirror a write feeds a copy whose first heading carries `mark`: that slot stands in the overlay, the rest of the
 * carrier falls through to the floor, and the mirror renders the carrier whole. Returns the copy's path (a scratch dir).
 */
export function liveEditOf(file: string, mark = "(live edit)"): string {
  const before = readFileSync(file, "utf8");
  const after = before.replace(/^(!\s+\S.*)$/m, `$1 ${mark}`);
  if (after === before) throw new Error(`liveEditOf: ${file} carries no heading to edit`);
  const out = join(mkdtempSync(join(tmpdir(), "lares-live-edit-")), basename(file));
  writeFileSync(out, after);
  return out;
}

/**
 * A CARRIER THE FLOOR NEVER HELD: a copy of `file` whose every address `from` turns to `to`, so its whole family lands live
 * in the bag it enters (no floor record beneath any member). Returns the copy's path (a scratch dir).
 */
export function freshCarrierOf(file: string, from: string, to: string): string {
  const after = readFileSync(file, "utf8").split(from).join(to);
  const out = join(mkdtempSync(join(tmpdir(), "lares-fresh-carrier-")), `${to}.mem`);
  writeFileSync(out, after);
  return out;
}
