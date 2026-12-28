/**
 * spirit-otakiage — THE LANE GOES HOME AT ITS LANDING (lar:///agathodaemon.the-rite-folds-at-landing). One receipt road: the landed
 * git head. Talos's landing (tools/talos-land.mjs `fold`, `landingHum`) folds an arm's stream and hums a lane no body hummed; that
 * hum, or the body's own, runs this final fold once the lane-head fact reads the lane landed. It lifts the lane's gems into their
 * homes, then burns every trace it marked through the delete door, under the base each read, naming the lane-head's head as the
 * receipt. Git holds the ashes (the face's projection git keeps every word a commit saw); no ash pin, tag or ledger lands.
 *
 * The hand's road (`lares spirit otakiage <pet>`, `./spirit/otakiage.ts`) burns one spirit's residue on the same doors.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/otakiage
 */
import { parseTitleList } from "@lararium/mesh/field-form";
import { STAGE_ROOT } from "@lararium/mesh/stage-roots";
import { ASH_READY } from "@lararium/tw5/msg-log";
import { findingsOf, foldedIds, isLaneTrace, laneFold, liftsOf, workFindingsOf, type FoldWorld, type Lift } from "@lararium/tw5/memory-close-fold";
import { stringifyDate } from "@lararium/mesh/field-form";
import { FLOOR_RECIPE, lastTitleOf } from "../floor-gate.js";
import { SpiritRefusal, fieldsAndHashOf, titlesOf } from "@lararium/mesh/spirit-shrine";

/** One door call, as the spirit door carries it. */
export type OtakiageDoor = (verb: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;

type Fields = Record<string, string>;
const stringy = (f: Record<string, unknown>): Fields => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : String(v)]));

/**
 * ONE RECORD LEAVES WHOLE: its slots (`<title>#…`) first, then the record, each under the base its read names, so a write since
 * the read refuses at the door and the record stays. Answers whether the record reads gone.
 */
export async function burnWhole(door: OtakiageDoor, recipe: string, title: string): Promise<boolean> {
  const slots = titlesOf(await door("wiki-filter", { recipe, filter: `[prefix[${title}#]]` }));
  for (const t of [...slots, title]) {
    const got = await door("tiddler-get", { recipe, title: t });
    if (!got["tiddler"]) continue;
    const base = fieldsAndHashOf(got).hash;
    const gone = await door("tiddler-delete", { recipe, title: t, ...(base === null ? {} : { base }) });
    if (!["removed", "absent"].includes(String(gone["decision"] ?? ""))) return false;
  }
  return true;
}

/** What a landing's burn moved: the records gone, the ones held and why, and the landed head that receipts it. */
export interface LandingBurn { readonly burned: string[]; readonly held: Array<{ title: string; why: string }>; readonly receipt: string }

/** The landed head a lane-head fact names (`about`, read `in-develop`), or null where the lane reads unlanded. Pure. */
export const landedHeadOf = (fact: Readonly<Record<string, unknown>> | undefined): string | null => {
  const about = String(fact?.["about"] ?? "");
  return fact?.["ancestry"] === "in-develop" && /@[0-9a-f]{7,64}$/.test(about) ? about : null;
};

export interface FinalHumAsk { readonly lane: string; readonly world: FoldWorld; readonly recipe: string }
export interface FinalHumAnswer {
  readonly lifts: Lift[]; readonly homes: string[];
  /** The burn under the landed head; null where the lane-head names none, so nothing burned. */
  readonly burn: LandingBurn | null; readonly refused: { readonly code: string; readonly message: string } | null;
  /** The lane's floor verdict (`herm/floor/last/<lane>`): `removed`, `absent`, or the door's other answer. */
  readonly floor: string;
}

/**
 * THE FINAL HUM LIFTS, THEN BURNS UNDER THE LANDED HEAD (operator design, 2026-12-03: "gem lifting … should come as part of the
 * final hum"). A lane's last hum, once its lane-head reads landed:
 *
 *   PROPOSE  the leaf (`liftsOf`) names each gem and its home: rulings, operator words and open findings to the lane's
 *            `finding/<lane>#/findings`, catmas to the catma store, lessons to the lane's lessons record; an id a home already
 *            holds lifts no line twice.
 *   LAND     each home takes its lines (a gem's continuation lines ride with it).
 *   MARK     each lifted entry takes `ash-ready`, folded into its home; every other trace of the lane, its work record among them,
 *            takes the mark too.
 *   BURN     every marked trace of the lane leaves whole (`burnWhole`) where the house's retain law lets it; the receipt names the
 *            lane-head's landed head, and git holds the ashes.
 *   FLOOR    the herm's `last/<lane>` leaves: its holder ends here, causally (never by age).
 */
export async function finalHum(door: OtakiageDoor, ask: FinalHumAsk): Promise<FinalHumAnswer> {
  const R = ask.recipe;
  const read = async (title: string): Promise<Fields | null> => {
    const got = await door("tiddler-get", { recipe: R, title });
    return got["tiddler"] ? stringy(fieldsAndHashOf(got).fields) : null;
  };
  // THE LANE'S FINAL FOLD: the landing stands proved (git or the hum); every trace the lane left, its work
  // record and lane-head among them, takes the mark once its findings (the answered ones, the work record's old slot) stand in
  // `finding/<lane>`, a home the burn never reaches.
  const stampNow = stringifyDate(new Date());
  const fold = laneFold(ask.world, ask.lane, { day: `${stampNow.slice(0, 4)}-${stampNow.slice(4, 6)}-${stampNow.slice(6, 8)}`, settled: new Set(), final: true });
  const homeNow = (await read(findingsOf(ask.lane)))?.["text"] ?? "";
  const heldIds = foldedIds(homeNow);
  const carried = [...(fold.findings?.fields["text"] ?? "").split("\n"), ...((await read(workFindingsOf(ask.lane)))?.["text"] ?? "").split("\n")]
    .filter((l) => l.startsWith("* ")).filter((l, i, all) => { const id = /^\* ([0-9a-f]{8}) ·/.exec(l)?.[1]; return (id === undefined || !heldIds.has(id)) && all.indexOf(l) === i && !homeNow.includes(l); });
  if (carried.length > 0) {
    const put = await door("tiddler-put", { recipe: R, title: findingsOf(ask.lane), text: `${homeNow.trimEnd() || "!! Findings"}\n${carried.join("\n")}\n`, fields: { "memory-kind": "working" } });
    if (!["put", "noop"].includes(String(put["decision"] ?? ""))) throw new SpiritRefusal("final-hum-lift-refused", `final-hum-lift-refused: ${findingsOf(ask.lane)} answered ${String(put["decision"] ?? "nothing")}, so the fold marks no entry and burns nothing; read it: \`lares get title=${findingsOf(ask.lane)}\`.`, 4);
  }
  const standing = new Map<string, string>();
  const homeText = (home: string): string => standing.get(home) ?? "";
  const lifts0 = liftsOf(ask.world, ask.lane);
  for (const home of new Set(lifts0.map((l) => l.home))) standing.set(home, (await read(home))?.["text"] ?? "");
  const lifts = liftsOf(ask.world, ask.lane, homeText);
  const putOk = async (title: string, args: Record<string, unknown>): Promise<void> => {
    const put = await door("tiddler-put", { recipe: R, title, ...args });
    if (!["put", "noop"].includes(String(put["decision"] ?? ""))) throw new SpiritRefusal("final-hum-lift-refused", `final-hum-lift-refused: ${title} answered ${String(put["decision"] ?? "nothing")}, so the fold marks no entry and burns nothing; read it: \`lares get title=${title}\``, 4);
  };
  // LAND: each home takes its fresh lines under the words it already holds.
  const homes = [...new Set(lifts.map((l) => l.home))];
  for (const home of homes) {
    const was = homeText(home).trimEnd();
    const lines = lifts.filter((l) => l.home === home).map((l) => l.line);
    await putOk(home, { text: `${was === "" ? `!! Lifted · ${ask.lane}` : was}\n${lines.join("\n")}\n`, ...(was === "" ? { fields: { "memory-kind": "working" } } : {}) });
  }
  // MARK: each lifted entry folds into its home.
  for (const l of lifts) await putOk(l.title, { fields: { folded: l.home }, tagsAdd: [ASH_READY] });
  // EVERYTHING ELSE SHEDS: the gems stand in their homes, so the rest of the lane (its work record and slots included) takes the mark.
  for (const title of fold.ashReady) if (!lifts.some((l) => l.title === title)) await putOk(title, { fields: { folded: findingsOf(ask.lane) }, tagsAdd: [ASH_READY] });
  // BURN: every marked trace of the lane, the lifted entries with it, under the lane-head's landed head.
  const receipt = landedHeadOf(ask.world.get(`${STAGE_ROOT}lane-head/${ask.lane}`));
  if (receipt === null) {
    const refused = { code: "final-hum-unreceipted", message: `final-hum-unreceipted: ${STAGE_ROOT}lane-head/${ask.lane} names no landed head, so the lifts landed and nothing burned; the landing writes the fact (tools/forge-reap.mjs \`landCrest\`), then hum again: \`lares spirit hum ${ask.lane}\`` };
    return { lifts, homes, burn: null, refused, floor: await shedFloorLast(door, ask.lane) };
  }
  const marked = new Set([...lifts.map((l) => l.title), ...fold.ashReady]);
  const titles = ask.world.titles("").filter((t) => marked.has(t) || (isLaneTrace(t, ask.world.get(t), ask.lane) && (parseTitleList(String(ask.world.get(t)?.["tags"] ?? "")) ?? []).includes(ASH_READY))).filter((t) => !t.includes("#"));
  const burn = await burnMarked(door, R, titles, receipt);
  return { lifts, homes, burn, refused: null, floor: await shedFloorLast(door, ask.lane) };
}

/** Take the holder's floor verdict from the herm, base-checked; a dark herm or a raced write answers its word and burns nothing. */
async function shedFloorLast(door: OtakiageDoor, holder: string): Promise<string> {
  const title = lastTitleOf(holder);
  try {
    const got = await door("tiddler-get", { recipe: FLOOR_RECIPE, title });
    if (!got["tiddler"]) return "absent";
    const base = fieldsAndHashOf(got).hash;
    const gone = await door("tiddler-delete", { recipe: FLOOR_RECIPE, title, ...(base === null ? {} : { base }) });
    return String(gone["decision"] ?? "unanswered");
  } catch (e) { return `unreached: ${e instanceof Error ? e.message : String(e)}`; }
}

/** The marked titles leave where the house's retain law lets them (RETAIN, or no verdict, holds); each leaves whole. */
async function burnMarked(door: OtakiageDoor, recipe: string, titles: readonly string[], receipt: string): Promise<LandingBurn> {
  const burned: string[] = [], held: Array<{ title: string; why: string }> = [];
  if (titles.length === 0) return { burned, held, receipt };
  const verdict = new Map<string, string>();
  for (const entry of titlesOf(await door("wiki-filter", { recipe, filter: `${titles.map((t) => `[[${t}]]`).join(" ")} +[lares.retain[]]` }))) {
    const m = /^(RETAIN|REVIEW) (.+?) · (.*)$/.exec(entry);
    if (m) verdict.set(m[2]!, `${m[1]} ${m[3]}`);
  }
  for (const title of titles) {
    const v = verdict.get(title);
    if (v === undefined) held.push({ title, why: "the retain law answered no verdict" });
    else if (v.startsWith("RETAIN ")) held.push({ title, why: v.slice(7) });
    else if (await burnWhole(door, recipe, title)) burned.push(title);
    else held.push({ title, why: "it moved since the read; the door kept it" });
  }
  return { burned, held, receipt };
}

/** The fields the lane's fold reads off each trace: the log graph's edges, its note and sender (`from`), its marks, its text. */
export const LANE_FIELDS = ["title", "stream", "caused-by", "to", "from", "note", "tags", "status", "text", "memory-kind", "memory-class", "memory-protection", "seat", "lane", "about", "ancestry", "aftermath-status", "asks", "ask-day"] as const;
