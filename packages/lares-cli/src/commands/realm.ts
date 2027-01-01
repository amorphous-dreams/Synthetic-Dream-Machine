/**
 * `lares realm list` — each realm on this house's disk: its pet name, its wikis' folders and the canon realm ids it holds, read from
 * the local labels (`config/realm-labels/<pet>.json`, `@lararium/node` `realm-labels.ts`) with no vessel needed.
 *
 * A realm gets made, renamed and filled by its address, at the doors every page takes: `lares put title=<realm>:lar:/// create=true`,
 * `lares rename title=<realm>:lar:/// to=<word>:lar:///`, `lares rename title=<realm>:lar://<wiki>/ to=<other>:lar://<wiki>/`.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm#/the-working-layer
 */
import { join } from "node:path";
import { readRealmLabels, realmPlacement, RealmRefused } from "@lararium/node";
import { emit, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import { LIVE_REALM_DOORS, type RealmDoors } from "./realm-doors.js";
import { tableCovers } from "../verb-table.js";
import { REALM_VERBS } from "../door-verbs.js";

export { LIVE_REALM_DOORS, type RealmDoors } from "./realm-doors.js";

async function cmdList(args: ParsedArgs, doors: RealmDoors): Promise<number> {
  if (args.positional.length > 1) return refuseUsage(args, "realm list", helpLines("realm list"), `unknown word "${args.positional[1]}"`);
  const projections = doors.projections();
  const labels = readRealmLabels(projections);
  const placement = realmPlacement(projections);
  // A LABEL WHOSE SLUG THE CATALOG HOLDS NO ENTRY FOR names a wiki no face lit here stands: the line says so. With no vessel
  // answering, nothing reads as absent.
  const catalog = labels.some((l) => l.realms.length > 0) ? await doors.wikis() : null;
  const standsLine = (r: { readonly slug: string }): string => (catalog !== null && !catalog.includes(r.slug) ? "  (no wiki stands here)" : "");
  emit(args, {
    ok: true,
    data: { realms: labels.map((l) => ({ petName: l.petName, realms: l.realms, bags: l.bags })) },
    human: () => {
      if (labels.length === 0) { doors.out("lares realm list: no realm labelled on this house yet (each wiki takes its own at its first mount)"); return; }
      for (const l of labels) {
        doors.out(`${l.petName}`);
        for (const r of l.realms) doors.out(`  wiki ${(r.word ?? r.slug).padEnd(16)} ${join(placement.wikisBase(r.slug) ?? "", r.slug)}${standsLine(r)}`);
        const loose = l.bags.filter((b) => !l.realms.some((r) => r.slug === b));
        for (const b of loose) doors.out(`  bag  ${b.padEnd(16)} ${join(placement.bagsBase(b) ?? "", b)}`);
      }
    },
  });
  return 0;
}

const SUB_DOORS = REALM_VERBS;

export async function cmdRealm(args: ParsedArgs, doors: RealmDoors = LIVE_REALM_DOORS): Promise<number> {
  const verb = args.positional[0];
  if (verb === undefined || !(SUB_DOORS as readonly string[]).includes(verb)) {
    return refuseUsage(args, "realm", helpLines("realm"), verb === undefined ? "name a sub-verb" : `unknown sub-verb "${verb}"`);
  }
  try {
    const v = verb as (typeof REALM_VERBS)[number];
    switch (v) {
      case "list": return await cmdList(args, doors);
      default: return refuseUsage(args, "realm", helpLines("realm"), `unknown sub-verb "${tableCovers(v)}"`);
    }
  } catch (err) {
    if (err instanceof RealmRefused) {
      emit(args, { ok: false, error: { code: err.code, message: err.message }, human: () => doors.err(`lares realm ${verb}: ${err.message}`) });
      return 1;
    }
    throw err;
  }
}
