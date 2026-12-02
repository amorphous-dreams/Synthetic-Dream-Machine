/** Lane ownership, never the shared touch graph. Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage */
export function aftermathOwns(title: string, lane: string, fields: Readonly<Record<string, unknown>> = {}): boolean {
  if (!/^[a-z0-9][a-z0-9.-]{0,79}$/.test(lane)) return false;
  const root = "lar:///ha.ka.ba/kahua/memory/";
  if (["work", "touch", "residue"].some(n => title === `${root}${n}/${lane}` || title.startsWith(`${root}${n}/${lane}/`) || title.startsWith(`${root}${n}/${lane}#`))) return true;
  if (!title.startsWith(`${root}stream/`)) return false;
  const stream = String(fields["stream"] ?? "");
  const ownStream = new RegExp(`^${lane.replace(/\./g, "\\.")}#[1-9][0-9]*$`).test(stream);
  const about = String(fields["about"] ?? "");
  return ownStream || new RegExp(`^spirit/${lane.replace(/\./g, "\\.")}@[a-f0-9]{40,64}$`).test(about);
}
