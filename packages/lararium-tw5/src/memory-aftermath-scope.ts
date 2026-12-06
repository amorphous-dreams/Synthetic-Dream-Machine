import { STAGE_READ_ROOTS, STAGE_ROOT } from "@lararium/mesh/stage-roots";
/** Lane ownership, never the shared touch graph. Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage */
export function aftermathOwns(title: string, lane: string, fields: Readonly<Record<string, unknown>> = {}, owns: readonly string[] = []): boolean {
  if (!/^[a-z0-9][a-z0-9.-]{0,79}$/.test(lane)) return false;
  // BOTH ROOTS own a lane: the new root and the prior era's.
  const root = STAGE_READ_ROOTS.find(r => title.startsWith(r)) ?? STAGE_ROOT;
  // The profile's OWNS prefixes: the lane segment after a prefix names the owner, and only that lane's segment.
  if (owns.some(prefix => title.startsWith(prefix) && title.slice(prefix.length).split(/[/#]/, 1)[0] === lane)) return true;
  if (["work", "forge", "touch", "residue"].some(n => title === `${root}${n}/${lane}` || title.startsWith(`${root}${n}/${lane}/`) || title.startsWith(`${root}${n}/${lane}#`))) return true;
  if (new RegExp(`^${root.replace(/\./g, "\\.")}spirit/${lane.replace(/\./g, "\\.")}-handback-[a-f0-9]{12}$`).test(title)) return true;
  if (!title.startsWith(`${root}stream/`)) return false;
  const stream = String(fields["stream"] ?? "");
  const owner = /^([a-z0-9]+(?:-[a-z0-9]+)*)#([a-z0-9]+)$/.exec(stream);
  if (!owner || !new RegExp(`^${root}stream/${owner[1]}-${owner[2]}(?:-[a-f0-9]{8}-[a-z0-9]+(?:-[a-z0-9]+)*)?$`).test(title)) return false;
  const ownStream = owner[1] === lane;
  const about = String(fields["about"] ?? "");
  return ownStream || !!String(fields["note"] ?? "").trim() && new RegExp(`^spirit/${lane.replace(/\./g, "\\.")}@[a-f0-9]{40,64}$`).test(about);
}
