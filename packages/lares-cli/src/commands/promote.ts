import type { ParsedArgs } from "../parse-args.js";
import { helpLines } from "../command-help.js";
import { refuseUsage } from "../render.js";
import { storeVerb } from "../store-door.js";
import { KAPAE_VERBS, TRUST_VERBS } from "../door-verbs.js";
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";


export async function promotionDoor(args: ParsedArgs, command: "trust" | "kapae"): Promise<number> {
  const [act, second, third] = args.positional;
  const digest = act === "list" ? undefined : second;
  const address = act === "list" ? second : third;
  const acts: readonly string[] = command === "trust" ? TRUST_VERBS : KAPAE_VERBS;
  if (!act || !acts.includes(act)) return refuseUsage(args, command, helpLines(command), act ? `unknown sub-verb "${act}"` : "name a sub-verb");
  try {
    const payload: Record<string, unknown> = {};
    if (act !== "list") {
      if (!digest || !/^[0-9a-f]{64}$/.test(digest)) throw new Error("promote-digest-malformed: name a hex64 digest");
      payload.digest = digest;
    }
    if (address !== undefined) {
      const parsed = readQualifiedLar(address);
      const expected = command === "trust" ? `realm.offer.${act === "list" ? "reads" : act === "prepare" ? "prepares" : act === "commit" ? "commits" : act === "drop" ? "drops" : "orphans"}` : `realm.kapae.${act === "raise" ? "raises" : act === "lower" ? "lowers" : "flags"}`;
      if (!parsed.ok || parsed.lar.slug === null || parsed.lar.root !== expected) throw new Error(`act-address-mismatch: name lar://<wiki>/${expected}`);
      payload.recipe = parsed.lar.slug;
    }
    const why = args.options["why"];
    if ((act === "prepare" || act === "flag") && !why?.trim()) throw new Error("promote-why-missing: name why=");
    if (why !== undefined) payload.why = why;
    if (act === "orphan") {
      const keep = args.flags["keep"] === true, drop = args.flags["drop"] === true;
      if (keep === drop) throw new Error("promote-decision-malformed: name keep=true or drop=true");
      payload.decision = keep ? "keep" : "drop";
    }
    const { output } = await storeVerb(`${command === "trust" ? "promote" : command}-${act}` as Parameters<typeof storeVerb>[0], payload);
    console.log(JSON.stringify(output));
    return 0;
  } catch (err) {
    if (err instanceof Error) { console.error(`[lares ${command}] refused: ${err.message}`); return 1; }
    throw err;
  }
}
export const cmdPromote = (args: ParsedArgs) => promotionDoor(args, "trust");
