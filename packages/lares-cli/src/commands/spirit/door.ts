// DAM: imports the door call; holds the command's owed span and answered face.
import type { HouseReading } from "../../house-reading.js";
import { runDoor, type DoorPlan } from "../door-call.js";
import { owedLine } from "../../house-reading.js";
import type { ParsedArgs } from "../../parse-args.js";
import { DoorUsage } from "../door-call.js";
import { SpiritRefusal } from "@lararium/mesh/spirit-shrine";

/**
 * The code of a breath that rests WHOLE with a locked home face: the house's store holds every word of it (`restLeave` answers only then) and
 * lands it when that face lights, so nobody sends it again. A breath that left only part of itself answers plain `owed`.
 */
export const LEFT_AT_HOME = "owed-at-home";
/** An owed answer from a locked home face, carrying the id the house queued the write under. */
export class OwedHome extends SpiritRefusal {
  constructor(readonly id: string) { super(LEFT_AT_HOME, `owed: the home face has the write queued under ${id}; it will cross when that face lights.`, 6); }
}

/** A face leave has its own receipt shape; preserve its id and never report an owed leave as lost. */
export function homeReceipt(output: Record<string, unknown>): Record<string, unknown> {
  if (output["status"] === "owed" && typeof output["id"] === "string") {
    throw new OwedHome(output["id"]);
  }
  if (output["status"] === "landed" && typeof output["id"] === "string" && output["decision"] === undefined) return { ...output, decision: "put" };
  return output;
}

/** Name the face only on default-wiki title calls; realm and forge addresses keep their own reach. */
export function homeArgs(args: ParsedArgs, verb: string, value: Record<string, unknown>): Record<string, unknown> {
  const home = args.options["home"];
  if (home === undefined || home.trim() === "") return value;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(home)) throw new DoorUsage("home= names a face by its pet name");
  if (value["recipe"] !== "default") return value;
  const title = value["title"];
  if (typeof title === "string" && title.startsWith("lar:///")) return { ...value, title: `${home}:${title}` };
  if (verb === "wiki-filter" && title === undefined) return { ...value, title: `${home}:lar:///` };
  return value;
}

/** A put's title as a caller speaks it, its wiki in the address; null where that wiki's space spells no one word there. */
function spokenTitle({ recipe, title }: Record<string, unknown>): string | null {
  if (recipe === "default") return String(title);
  return typeof recipe === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(recipe) && String(title).startsWith("lar:///") ? `lar://${recipe}/${String(title).slice("lar:///".length)}` : null;
}
/** The put card's own words for what a breath hands the reactor (`TIDDLER_CALL_SEATS` folds them back). */
const SPOKEN: Readonly<Record<string, string>> = { tagsAdd: "tag-add", tagsRemove: "tag-remove", cut: "cut-slot" };
/**
 * WORDS GO BY THE FRONT DOOR: `call` alone reads whose wiki an address names, leaves the words there (or owed, while that face stands
 * locked), and turns a private name in a link into the word others can open. A bare `tiddler-put` takes a face's address for a title
 * and rests a private name as typed, so it carries a breath's marks alone: fields and tags of a record on the worn face.
 */
export function homePlan(args: ParsedArgs, verb: string, value: Record<string, unknown>): DoorPlan {
  const homed = homeArgs(args, verb, value);
  const title = spokenTitle(homed);
  if (verb !== "tiddler-put" || title === null || (homed === value && typeof value["text"] !== "string")) return { verb, args: homed };
  const { recipe: _here, ...said } = homed;
  const params = Object.fromEntries(Object.entries({ ...said, title }).map(([name, held]) => [SPOKEN[name] ?? name, held]));
  return { verb: "call", args: { verb: "lar:///engine.record.puts", surface: "cli", params } };
}

/** One door call; a refusal the door already printed rides out as its exit. */
export async function door(args: ParsedArgs, label: string, verb: string, verbArgs: Record<string, unknown>): Promise<Record<string, unknown>> {
  const ran = await runDoor(args, `spirit ${label}`, homePlan(args, verb, verbArgs), { carryOwed: owedCarry !== null });
  if (!ran.ok) throw new Printed(ran.exit, ran.house);
  if (typeof ran.output["face"] === "number") answeredFace = ran.output["face"];
  const turned = (ran.output["turned"] as { words?: unknown } | undefined)?.words;
  if (typeof turned === "string") console.error(`spirit ${label}: ${turned}`);
  const owed = owedCarry !== null ? owedLine(ran.output) : null;
  if (owed !== null) owedCarry!.push(owed);
  return homeReceipt(ran.output);
}
/**
 * THE WAKE NEVER LOSES THE SHRINE TO ITS OWN BOOKKEEPING: while `om` stamps its key, lease and presence, an owed answer
 * rides here instead of refusing before the card, and the wake names each in its testimony (sealed-store#/owed). Null
 * outside that span: every other write refuses `owed` as any door does.
 */
let owedCarry: string[] | null = null;
/**
 * THE FACE THAT ANSWERED: the island names the face each door call answered from (the worn face), and the door keeps the
 * latest word for this command; the wake reports it as data and the burns read their pool from it. Null where no answer named a face.
 */
let answeredFace: number | null = null;
export class Printed extends Error { constructor(readonly exit: number, readonly house: HouseReading = "refused") { super("printed"); } }

export const faceAnswered = (): number | null => answeredFace;
export const forgetFace = (): void => { answeredFace = null; };
export const openOwed = (): void => { owedCarry = []; };
export const closeOwed = (): string[] => { const owed = owedCarry!; owedCarry = null; return owed; };

