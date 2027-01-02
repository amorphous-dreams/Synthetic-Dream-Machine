/**
 * FRESH KEYS KEEP EVERY PAGE. A house founded again over its own files prints a new card, so every face wears a key nobody here has seen, and the
 * labels of the older keys rest beside the new ones. Ana and Ben keep the order they had. After each founding, and after a start with nothing
 * founded, each of them reads every page they could read before, and nobody reads more. A share names people by key, so a wiki shared by name
 * waits with its maker until they share it again, and the house says so; a wiki nobody narrowed opens to the household by itself.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { faceForFounding, type FaceCardAsk } from "@lararium/mesh/face-card";
import { faceRelationOfName } from "@lararium/mesh/face-relation";
import type { ShareEntry, ShareFace } from "@lararium/mesh/share-config";
import { seatFaceCard } from "../../dist/src/index.js";
import { landShares, layShareEntry, matchlessLine, shareFileText } from "../../../lares-cli/src/share-doors.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const [ANA, BEN] = [0, 1];
let two: TwoFaces;
/** The person a sheet's names come from, as their label on disk spells them. */
const relationOn = async (seed: Uint8Array, index: number, name: string): Promise<string> => faceRelationOfName((await faceForFounding(new Uint8Array(seed), { index, name }, [])).name);
/**
 * One sheet of paper per founding: the first face takes its first place, and each later one the place its first name gives. The ids a sheet
 * grows fall by chance before or after the older ones on disk, and a reader that takes the first or the last label of a name goes wrong
 * in one of the two. So each round picks a sheet whose ids all fall on the side asked for.
 */
const sheet = async (round: number, side: "before" | "after", older: ReadonlyMap<string, readonly string[]>): Promise<FaceCardAsk> => {
  for (let n = 0; ; n++) {
    const seed = new Uint8Array(createHash("sha256").update(`fresh-keys:${two.root}:${round}:${n}`).digest());
    const grown = await Promise.all([...older.keys()].map(async (name, index) => [name, await relationOn(seed, index, name)] as const));
    if (!grown.every(([name, id]) => older.get(name)!.every((old) => (side === "before" ? id < old : id > old)))) { if (n > 20_000) throw new Error(`no sheet falls ${side} the older ids`); continue; }
    return async ({ index, name, root }) => {
      const face = await faceForFounding(new Uint8Array(seed), { index, ...(name === undefined ? {} : { name }), ...(root === undefined ? {} : { root }) }, []);
      return { root: { ...face.root, seed: new Uint8Array(face.root.seed) }, recovery: face.recovery, circle: { seed: new Uint8Array(face.circle.seed) }, name: face.name };
    };
  }
};
const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
  const line = JSON.parse(await two.place(verb, args)) as { status: string; errorMessage?: string; results?: { summary?: { output?: Record<string, unknown> } } };
  if (line.status !== "done") throw new Error(line.errorMessage ?? JSON.stringify(line));
  return line.results?.summary?.output ?? {};
};
const inConfig = (...path: string[]): string => join(two.root, "config", ...path);
const doors = {
  projections: () => two.root, verb: ask,
  file: {
    read: () => (existsSync(inConfig("share.tid")) ? readFileSync(inConfig("share.tid"), "utf8") : null),
    write: (text: string) => { mkdirSync(inConfig(), { recursive: true }); writeFileSync(inConfig("share.tid"), text); },
  },
};
const labels = (): { relation: string; petname: string; handleIndex: number }[] => readdirSync(inConfig("face-labels")).map((file) => JSON.parse(readFileSync(inConfig("face-labels", file), "utf8")) as { relation: string; petname: string; handleIndex: number });
const faces = (): ShareFace[] => labels().map((label) => ({ handleIndex: label.handleIndex, petname: label.petname, key: label.relation })).filter((face) => face.handleIndex >= 0).sort((a, b) => a.handleIndex - b.handleIndex);
const put = async (face: number, title: string, text: string): Promise<void> => { await two.wear(face); expect(await two.call({ title, text }, "put")).toContain('"status":"done"'); };
const pour = async (face: number): Promise<void> => { await two.wear(face); await two.vessel.poolSettled(); };

/** Each page, its words, and who may read it. Ana shares her garden and keeps her diary shut; nobody says a word about Ben's shed, so the household reads it. The commons names no maker on its realm's label. */
const PAGES: [string, string, readonly number[]][] = [
  ["lar://garden/#Rose", "ana grows a rose", [ANA, BEN]], ["lar://garden/#Bean", "ben plants a bean", [ANA, BEN]], ["lar://diary/#Secret", "ana alone", [ANA]],
  ["lar://shed/#Tools", "ben keeps a spade", [ANA, BEN]], ["lar://commons/#Moss", "moss grows for everybody", [ANA, BEN]], ["lar:///ha.ka.ba/notes/ana", "a note at ana's home", [ANA]], ["lar:///ha.ka.ba/notes/ben", "a note at ben's home", [BEN]],
];
/** Every page that reads otherwise than it should, in a person's words. */
const amiss = async (when: string): Promise<string[]> => {
  const out: string[] = [];
  for (const [face, name] of [[ANA, "ana"], [BEN, "ben"]] as const) {
    await two.wear(face);
    for (const [title, words, who] of PAGES) {
      const got = await two.call({ title }), reads = got.includes(words);
      if (reads !== who.includes(face)) out.push(`${when}: ${name} ${reads ? "reads" : "misses"} ${title}${reads ? "" : ` (${/"(?:error|reason)":"([^"]{0,160})/.exec(got)?.[1] ?? got.slice(0, 200)})`}`);
    }
  }
  // A wiki answers by its id beside its word, so what stays shut stays shut by both.
  const ids = new Set<string>();
  for (const face of [ANA, BEN]) { await two.wear(face); for (const { slug } of ((await ask("list-wikis", {}))["wikis"] ?? []) as { slug: string }[]) if (slug.startsWith("id-")) ids.add(slug); }
  await two.wear(BEN);
  for (const id of ids) if ((await two.call({ title: `lar://${id}/#Secret` })).includes("ana alone")) out.push(`${when}: ben reads Secret by the wiki's id`);
  return out;
};

beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

test("a house founded twice over its own files, with a fresh card each time, gives every page back to whoever could read it", async () => {
  const wrong: string[] = [];
  await two.wear(ANA); for (const slug of ["garden", "diary", "commons"]) await ask("init-wiki", { slug });
  await two.wear(BEN); await ask("init-wiki", { slug: "shed" });
  for (const [title, words, who] of PAGES) if (title !== "lar://garden/#Bean") await put(title.endsWith("ben") || title.includes("shed") ? BEN : who[0]!, title, words);
  const before = faces(), [ana, ben] = before.map((face) => face.key!);
  const shares = (owner: string, guest: string): ShareEntry[] => [{ slug: "garden", kind: "wiki", owner, read: "", write: guest, handle: "garden" }, { slug: "diary", kind: "wiki", owner, read: "", write: "" }];
  const entries = shares(ana!, ben!);
  await two.wear(ANA);
  for (const entry of entries) await layShareEntry(doors, entry);
  doors.file.write(shareFileText(doors, entries, before));
  await landShares(doors, before);
  await put(BEN, "lar://garden/#Bean", "ben plants a bean");
  await two.vessel.poolSettled();
  wrong.push(...await amiss("before any second founding"));

  const commons = inConfig("realm-labels", "commons.json"), label = JSON.parse(readFileSync(commons, "utf8")) as { realms: { slug: string; owner?: string }[] };
  expect(label.realms.map((realm) => realm.slug)).toEqual(["commons"]);
  writeFileSync(commons, `${JSON.stringify({ ...label, realms: label.realms.map(({ owner: _, ...realm }) => realm) }, null, 2)}\n`);

  const worn = new Set([ana, ben]);
  for (const [round, side] of [[1, "before"], [2, "after"]] as const) {
    seatFaceCard(await sheet(round, side, new Map(["ana", "ben"].map((name) => [name, labels().filter((label) => label.petname === name).map((label) => label.relation)]))));
    await two.refound();
    for (const face of [ANA, BEN, ANA, BEN]) await pour(face);
    const now = faces();
    expect(now.map((face) => face.petname)).toEqual(["ana", "ben"]);
    for (const { key } of now) { expect(worn, "a fresh card gives a key nobody here has seen").not.toContain(key); worn.add(key!); }
    await two.wear(ANA); await landShares(doors, now);
    for (const face of [ANA, BEN]) await pour(face);
    const said = matchlessLine(doors, now) ?? "";
    for (const word of ["garden", "diary", "names an owner no face here matches", "lares wiki share <wiki> write=<names>"]) expect(said, "the house says which share waits, and how to give it again").toContain(word);
    const waiting = await amiss(`founding ${round} (ids ${side}), the share waiting`), kept = waiting.filter((line) => /ben misses lar:\/\/garden/.test(line));
    expect(kept, "no old key opens the garden").toHaveLength(2);
    wrong.push(...waiting.filter((line) => !kept.includes(line)));
    // Ana shares her garden again, as that line tells her, and says again that her diary stays shut.
    const [anaNow, benNow] = now.map((face) => face.key!), next = shares(anaNow!, benNow!);
    await two.wear(ANA);
    for (const entry of next) await layShareEntry(doors, entry);
    doors.file.write(shareFileText(doors, next, now));
    await landShares(doors, now);
    expect(matchlessLine(doors, now)).toBeNull();
    for (const face of [ANA, BEN]) await pour(face);
    wrong.push(...await amiss(`founding ${round} (ids ${side}), shared again`));
    await put(BEN, "lar://garden/#Bean", "ben plants a bean");
  }
  await two.restand(); for (const face of [ANA, BEN]) await pour(face);
  wrong.push(...await amiss("a plain start after"));
  console.log(`FRESH-KEYS labels: ${labels().map((label) => `h${label.handleIndex} ${label.petname}`).sort().join(", ")}`);
  for (const line of wrong) console.log(`FRESH-KEYS ${line}`);
  expect(wrong).toEqual([]);
});
