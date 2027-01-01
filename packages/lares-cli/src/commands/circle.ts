/**
 * `lares circle {add [<nym>] to=<circle> | remove <nym> to=<circle> | list [to=<circle>]}` — who I follow, typed.
 *
 * Who I know rests in my face's own names book: one page for each person, tagged with the circles I put them in, and it travels to each device
 * of that face and to nobody else. The house writes it (`circle-add`, `circle-remove`, `circle-list`); this command carries the words.
 *
 *   add [<nym>] to=<circle> [petname=<word>] [card=<carriage>]
 *                        put them in a circle, made where none goes by that word. `card=` carries their signed card: a file, `@<file>`, `-` for
 *                        stdin, or a `#card=` token; with a card the nym may stay off the line.
 *   remove <nym> to=<circle>   take them out of it; their page, my word for them and my notes stay.
 *   list [to=<circle>]         each circle with its people: my word for them, and the public name they go by today.
 *
 * SOMEBODY WHOSE CARD HAS NOT COME still gets a page, and the line says no card has come yet. Their lasting id grows from their name's first
 * signed act, so a card that comes later proves itself against it or never counts.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/membership-doctrine#/the-two-stacks
 */

import { readFileSync } from "node:fs";
import type { HandleCard } from "@lararium/mesh/handle-card";
import { parseHandleCardCarriage } from "../handle-carriage.js";
import { runVerb } from "../verb-call.js";
import { summaryOutput } from "../verb-result.js";
import { vesselDid } from "../env.js";
import { emit, exitFor, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import { tableCovers } from "../verb-table.js";
import { CIRCLE_VERBS } from "../door-verbs.js";

class UsageError extends Error {}

/** The circle a follow lands in where the line names none. */
const DEFAULT_CIRCLE = "following";
const option = (args: ParsedArgs, name: string): string => typeof args.options[name] === "string" ? args.options[name].trim() : "";
const circleOf = (args: ParsedArgs): string => option(args, "to") || DEFAULT_CIRCLE;

function usage(args: ParsedArgs, typed?: string): number {
  return refuseUsage(args, "circle", helpLines("circle"), typed ? `unknown sub-verb "${typed}"` : undefined);
}

/** A carried card off `card=`: a `#card=` token on the line, `-` for stdin, or a file (`@` optional) that holds its JSON or its token. */
function carriedCard(raw: string): HandleCard {
  let text = raw;
  if (!raw.includes("#card=")) {
    try { text = readFileSync(raw === "-" ? 0 : raw.replace(/^@/, ""), "utf8"); }
    catch (err) { throw new UsageError(`cannot read card= "${raw}": ${err instanceof Error ? err.message : String(err)}`); }
  }
  let card: HandleCard | null = null;
  try { card = JSON.parse(text) as HandleCard; } catch { card = parseHandleCardCarriage(text); }
  if (card === null || typeof card !== "object" || typeof card.nym !== "string") throw new UsageError("card= carries no signed card that reads; ask them for it again");
  return card;
}

/** One ask of the house, and what it answered. A refusal keeps the house's own words. */
async function asked(verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const r = await runVerb(verb, args, await vesselDid());
  if (r.status === "error") throw new Error(r.errorMessage ?? `${verb} failed`);
  return summaryOutput(r) ?? {};
}

export async function cmdCircle(args: ParsedArgs): Promise<number> {
  const sub = args.positional[0];
  if (!sub) { usage(args); return 2; }
  try {
    const v = sub as (typeof CIRCLE_VERBS)[number];
    switch (v) {
      case "add":    return await circleAdd(args);
      case "remove": return await circleRemove(args);
      case "list":   return await circleList(args);
      default:
        console.error(`lares circle: unknown sub-verb "${tableCovers(v)}"`);
        return usage(args, sub);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const code = (err instanceof UsageError) ? "usage" : "error";
    emit(args, { ok: false, error: { code, message: msg }, human: () => console.error(`lares circle ${sub}: ${msg}`) });
    return exitFor(code);
  }
}

/** What a card's reading says to a person. */
const heardLine = (heard: unknown, word: unknown): string =>
  heard === "stands" ? `they go by "${String(word)}" in public today.`
    : heard === "burned" ? "they ended their public name."
      : heard === "unheard" ? "no card of theirs has come yet; their name shows here once one does."
        : "a card of theirs came, and nothing here proves it yet.";

async function circleAdd(args: ParsedArgs): Promise<number> {
  const carried = option(args, "card"), card = carried === "" ? undefined : carriedCard(carried);
  const nym = args.positional[1] ?? card?.nym, petname = option(args, "petname");
  if (!nym) throw new UsageError("add needs somebody: `lares circle add <nym> to=following`, or `card=<their card>`");
  const said = await asked("circle-add", { circle: circleOf(args), nym, ...(petname === "" ? {} : { petname }), ...(card ? { card } : {}) });
  emit(args, {
    ok: true,
    data: { nym, circle: said["circle"], added: said["added"], heard: said["heard"], word: said["word"] ?? null, petname: petname || null, federated: false },
    human: () => {
      const who = petname ? `"${petname}"` : said["word"] ? `"${String(said["word"])}"` : `${nym.slice(0, 16)}…`;
      console.log(said["added"] === false ? `${who} already stands in "${String(said["circle"])}"; nothing moved.` : `${who} stands in your circle "${String(said["circle"])}".`);
      console.log(`  ${heardLine(said["heard"], said["word"])}`);
      console.log("  only your own devices hold this.");
    },
  });
  return 0;
}

async function circleRemove(args: ParsedArgs): Promise<number> {
  const nym = args.positional[1];
  if (!nym) throw new UsageError("remove needs a nym (e.g. `lares circle remove <nym> to=following`)");
  const said = await asked("circle-remove", { circle: circleOf(args), nym }), stands = Array.isArray(said["stands"]) ? said["stands"] as string[] : [];
  emit(args, {
    ok: true,
    data: { nym, circle: said["circle"], removed: said["removed"], stands, federated: false },
    human: () => {
      console.log(said["removed"] === false ? `${nym.slice(0, 16)}… stood in no "${String(said["circle"])}"; nothing moved.` : `${nym.slice(0, 16)}… left your circle "${String(said["circle"])}".`);
      console.log(stands.length > 0 ? `  they stand in: ${stands.join(", ")}.` : "  they stand in none of your circles now; their page and your notes stay.");
    },
  });
  return 0;
}

interface ListedPerson { readonly nym: string; readonly petname?: string | null; readonly word?: string }
async function circleList(args: ParsedArgs): Promise<number> {
  const to = option(args, "to"), said = await asked("circle-list", to === "" ? {} : { circle: to });
  const circles = (to === "" ? said["circles"] ?? [] : [{ circle: to, people: said["people"] ?? [] }]) as { circle: string; people: ListedPerson[] }[];
  emit(args, {
    ok: true,
    data: { circles },
    human: () => {
      if (circles.every(({ people }) => people.length === 0)) { console.log("nobody in your circles yet; put somebody in with `lares circle add <nym> to=following`."); return; }
      for (const { circle, people } of circles) {
        if (people.length === 0) continue;
        console.log(`${circle} (${people.length}):`);
        for (const one of people) console.log(`  ${[one.petname, one.word ? `goes by "${one.word}"` : null, `${one.nym.slice(0, 16)}…`].filter(Boolean).join(" · ")}`);
      }
    },
  });
  return 0;
}
