/** A vessel's side of the hive port for tests: one real hive per face, grown from that face's atom seed, served to one island. */
import { Hive, memoryRest } from "../src/hive.js";
import { serveHives, type PortHomes } from "../src/hive-port.js";
import { keptFaces } from "./kept-face.js";

const hex = (h: string): Uint8Array => Uint8Array.from(h.match(/../g)!.map((b) => parseInt(b, 16)));
/** A face by its atom and its circle; `archive` hands the hive the keys its founding left (the ceremony's archive, sealed), as a founded vessel's rest holds them. */
export interface FaceOfPort { readonly atom: { readonly seed: string; readonly key: string }; readonly group?: string; readonly archive?: Uint8Array; readonly holds?: (address: string) => boolean }
/** The port an island takes as `hivePort`, the hives behind it by face key, and the stop. A key no face here carries has no door. */
export async function faceHivePort(...faces: FaceOfPort[]): Promise<{ port: MessagePort; homes: PortHomes; hives: Map<string, Hive>; shut: () => void }> {
  const hives = new Map<string, Hive>();
  for (const face of faces) hives.set(face.atom.key, await Hive.open({ seed: async () => hex(face.atom.seed), rest: memoryRest(face.archive) }));
  const holds = new Map(faces.map((face) => [face.atom.key, face.holds ?? ((address: string) => /^[0-9a-f]{64}$/.test(address))]));
  // Each face's acts cross a keeper's own wire, as they do behind a standing vessel.
  const acts = new Map(await Promise.all(faces.map(async ({ atom, group = "unnamed" }) => [atom.key, (await keptFaces([{ group, seed: hex(atom.seed) }])).of(group)] as const)));
  const homeOf = (hive: Hive, key: string) => ({ hive, acts: acts.get(key)!, backend: { locks: async () => [], holds: async (address: string) => holds.get(key)!(address), news: async () => {}, handed: async () => {} } });
  const { port1, port2 } = new MessageChannel();
  const place = { ...homeOf([...hives.values()][0]!, faces[0]!.atom.key), acts: null };
  const homes = { place, face: (key: string) => { const hive = hives.get(key); return hive ? homeOf(hive, key) : null; }, begins: () => {}, onDark: () => () => {} } as unknown as PortHomes;
  const stop = serveHives(homes, port1 as unknown as MessagePort);
  return { port: port2 as unknown as MessagePort, homes, hives, shut: () => { stop(); port1.close(); (port2 as unknown as { close(): void }).close(); } };
}
