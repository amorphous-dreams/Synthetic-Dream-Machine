// DAM: imports the door call, residue tally and summon reading; holds the command's owed span and answered face.
import { ahTallyOf } from "@lararium/tw5/residue-math";
import { liveResidueHouse, tallyWrite } from "../../residue-gauge.js";
import { summonedStream } from "../spirit-summon.js";
import { runDoor } from "../door-call.js";
import { owedLine } from "../../verb-result.js";
import type { ParsedArgs } from "../../parse-args.js";

/** One door call; a refusal the door already printed rides out as its exit. */
export async function door(args: ParsedArgs, label: string, verb: string, verbArgs: Record<string, unknown>): Promise<Record<string, unknown>> {
  const ran = await runDoor(args, `spirit ${label}`, { verb, args: verbArgs }, { carryOwed: owedCarry !== null });
  if (!ran.ok) throw new Printed(ran.exit);
  if (typeof ran.output["face"] === "number") answeredFace = ran.output["face"];
  // THE RESIDUE TALLY (work/residue-gauge act 1): an `ah` write by a summoned stream lands its bytes on its lane's tally; the
  // operator's own hand holds no summons and tallies none. A failed tally never refuses the write.
  if (label === "ah") {
    try {
      const tally = ahTallyOf(label, verb, verbArgs, summonedStream(process.env));
      if (tally !== null) await tallyWrite(liveResidueHouse(), tally);
    } catch { /* the gauge never refuses a write */ }
  }
  const owed = owedCarry !== null ? owedLine(ran.output) : null;
  if (owed !== null) owedCarry!.push(owed);
  return ran.output;
}
/**
 * THE WAKE NEVER LOSES THE SHRINE TO ITS OWN BOOKKEEPING: while `om` stamps its key, lease and presence, an owed answer
 * rides here instead of refusing before the card, and the wake names each in its testimony (sealed-store#/owed). Null
 * outside that span: every other write refuses `owed` as any door does.
 */
let owedCarry: string[] | null = null;
/**
 * THE FACE THAT ANSWERED: the island names the face each door call answered from (the mount's, or the face `face=N` named), and
 * the door keeps the latest word for this command. An echo records it; a slot write from an instance whose echo names another
 * face refuses `spirit-face-turned` (plan/companion-context #/4). Null where no answer named a face.
 */
let answeredFace: number | null = null;
export class Printed extends Error { constructor(readonly exit: number) { super("printed"); } }

export const faceAnswered = (): number | null => answeredFace;
export const forgetFace = (): void => { answeredFace = null; };
export const openOwed = (): void => { owedCarry = []; };
export const closeOwed = (): string[] => { const owed = owedCarry!; owedCarry = null; return owed; };

