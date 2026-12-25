/**
 * talos-side: A HEAD NAMES TEST FILES, AND TALOS ANSWERS ON ITS STREAM (lar:///ha.ka.ba/course/side-ci-runs-what-a-head-names). A
 * maker lays one ask in the forge wiki, in its own stream's slot (`<stream>#/cloud`: `head`, `files`); this pass gathers every
 * waiting ask into the ONE side run it holds (`SIDE`), and once the hand laid what GitHub said, answers each asker in its slot
 * and by one word through the tell hand (talos-ci.ts `WORD`). No landing reads any of it.
 *
 * ONE RUN STANDS OPEN. An ask that arrives meanwhile rests in its slot, and the next turn takes them all; a newer head on the same
 * stream overwrites its own waiting ask. The next turn starts when the last one reads heard: no clock.
 *
 * ONE WRITER A FIELD. The pass writes `turn`, `heads` and `heard`; the hand (tools/talos-side.mjs) writes `pushed` and `answer`, each naming
 * its turn, so a word late from an older turn reads as nothing. `aside`, a hand's own words, ends a run GitHub never listed.
 * On a slot the maker writes `head` and `files`, the pass `read` (the ask it answered) and `text`.
 */
import { SPIRIT_ROOT, type ForgeRepo } from "@lararium/mesh/config-defaults";
import { RUN, SIDE, TELL, WORD, byFile, diffNames, failuresOf, type CiWiki, type RunJob } from "./talos-ci.js";

type Fields = Readonly<Record<string, string>>;
export const SIDE_WORD = `${WORD}side-`;
const SLOT = /^lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]*)\/([a-z0-9][a-z0-9.-]*)#\/cloud$/;
export const isCloudSlot = (title: string): boolean => SLOT.test(title);

/** One head of a side run: its bench branch, the commit it tests at, and the files it named. */
export interface SideHead { readonly branch: string; readonly sha: string; readonly files: readonly string[] }
/** What the hand pushed: the commit, the heads it carries with how many landings each stands behind trunk, and what it refused, by branch. */
export interface SidePushed { readonly turn: string; readonly sha: string; readonly trunk: string; readonly heads: readonly (SideHead & { readonly behind: number })[]; readonly refused: Readonly<Record<string, string>> }
/** What GitHub said: the run, the jobs that failed or stopped short, and the names of those that ended green. */
export interface SideAnswer { readonly turn: string; readonly conclusion: string; readonly url: string; readonly jobs: readonly RunJob[]; readonly green: readonly string[] }

/** The name of a head's job (.github/workflows/side.yml, tools/side-cells.mjs `matrixOf`). Pure. */
export const sideJob = (h: SideHead): string => `Side ${h.branch.slice("bench/".length)}@${h.sha.slice(0, 10)}`;
/** Names develop's runs never carry, so nothing says whether trunk fails there too (tools/side-cells.mjs `runFiles`). */
export const UNNAMED = / > (node --test read it red|ran nowhere|ran no test|stands untracked|the suite exited)/;

const filesOf = (slot: Fields): string[] => [...new Set((slot["files"] ?? "").split(/\s+/).filter(Boolean))];
const keyOf = (slot: Fields): string => [slot["head"] ?? "", ...filesOf(slot)].join(" ");
const slotOf = (branch: string): string => `${SPIRIT_ROOT}${branch.slice("bench/".length)}#/cloud`;
const json = <T>(text: string | undefined, turn: string | undefined): T | undefined => { try { const v = JSON.parse(text ?? "") as T & { turn: string }; return v?.turn === turn ? v : undefined; } catch { return undefined; } };

/** The newest whole run of this seat's trunk the wiki heard: what every head reads against. */
function trunkRun(wiki: CiWiki, at: ForgeRepo): Fields | undefined {
  return wiki.titles(RUN).map((t) => wiki.get(t)).filter((f): f is Fields => f?.["event"] === "workflow_dispatch" && f["forge"] === at.forge && f["repo"] === at.repo)
    .sort((a, b) => Number(a["run"]) - Number(b["run"]) || Number(a["attempt"]) - Number(b["attempt"])).at(-1);
}

/** What one head's cell says, read against trunk's newest whole run. Pure. */
export function sideVerdict(head: SideHead & { behind: number }, answer: SideAnswer, trunk: Fields | undefined): string {
  const job = sideJob(head), count = `${head.files.length} file${head.files.length === 1 ? "" : "s"} ran`;
  if (answer.conclusion === "success" || answer.green.includes(job)) return `${count}, green`;
  const { failed, blind } = failuresOf(answer.jobs.filter((j) => j.job === job));
  if (failed.size === 0) return "unmeasured: the run ended before its cell read anything; ask again";
  let jobs: RunJob[] = [];
  try { jobs = JSON.parse(trunk?.["jobs"] || "[]") as RunJob[]; } catch { /* a run that reads no jobs gives nothing to read against */ }
  const was = failuresOf(jobs);
  const read = trunk && (trunk["conclusion"] === "success" || was.failed.size > 0);
  const now = [...failed.keys()], where = trunk ? `${trunk["target"]}@${(trunk["head"] ?? "").slice(0, 10)}` : "trunk";
  // Trunk's cells carry other names than a side cell, so one cut short leaves every name it lacks unsure.
  const d = diffNames({ now, before: read ? [...was.failed.keys()] : null, blind: was.blind.size > 0 ? now : now.filter((n) => UNNAMED.test(n)) });
  const fresh = d.new ?? [];
  return [count, ...(blind.size > 0 ? ["some of it cut short"] : []),
    ...(d.state !== "read" ? [`failing: ${byFile(d.now)}; no whole run of trunk names what stood red before it`] : [
      fresh.length ? `newly failing: ${byFile(fresh)}${head.behind > 0 ? ` (red here; trunk stands ${head.behind} landing${head.behind === 1 ? "" : "s"} ahead and may already carry the cure)` : ""}` : "nothing newly failing",
      ...(d.still!.length ? [`${d.still!.length} also failed on ${where}`] : []),
      ...(d.unsure!.length ? [`unsure, since ${where} names nothing to compare: ${byFile(d.unsure!)}`] : []),
    ])].join("; ");
}

/** Answer one asker: its slot reads answered, unless a newer ask already took it, and one word goes out. */
function tellAsker(wiki: CiWiki, turn: string, head: SideHead, said: string): void {
  const slot = slotOf(head.branch), [, pet, bearing] = SLOT.exec(slot)!, key = [head.sha, ...head.files].join(" ");
  const note = `Side run on ${bearing}@${head.sha.slice(0, 10)}: ${said}.`;
  const was = wiki.get(slot), word = `${SIDE_WORD}${turn}-${pet}-${bearing}`;
  if (was && keyOf(was) === key) wiki.put({ ...was, read: key, text: note });
  if (!wiki.get(word)) wiki.put({ title: word, breath: "ask", asked: turn, "msg-from": SIDE.slice(0, SIDE.lastIndexOf("/")), "msg-to": `${SPIRIT_ROOT}${pet}`, "caused-by": slot, listenable: "side-read", subscribable: TELL, place: "forge-node", note });
}

/** Answer the open run where the hand laid GitHub's reading, or a hand set it aside. */
function hearSide(wiki: CiWiki, at: ForgeRepo): void {
  const run = wiki.get(SIDE);
  if (!run || run["heard"] === "yes") return;
  const turn = run["turn"]!, pushed = json<SidePushed>(run["pushed"], turn), answer = json<SideAnswer>(run["answer"], turn);
  if (!run["aside"] && !(pushed && answer)) return;
  const trunk = trunkRun(wiki, at);
  for (const head of JSON.parse(run["heads"]!) as SideHead[]) {
    const ran = pushed?.heads.find((h) => h.branch === head.branch), refused = pushed?.refused[head.branch];
    const said = [...(refused ? [refused] : []), ...(run["aside"] ? [`unmeasured: set aside (${run["aside"]}); ask again`] : ran ? [sideVerdict(ran, answer!, trunk)] : [])];
    tellAsker(wiki, turn, head, `${said.join("; ")}${answer?.url ? `; run ${answer.url}` : ""}`);
  }
  wiki.put({ ...run, heard: "yes" });
}

/** Gather every waiting ask into the next turn, once the last one reads heard. */
function gather(wiki: CiWiki, at: ForgeRepo): void {
  const run = wiki.get(SIDE);
  if (run && run["heard"] !== "yes") return;
  const turn = String(Number(run?.["turn"] ?? 0) + 1), heads: SideHead[] = [];
  for (const title of wiki.titles(SPIRIT_ROOT).filter(isCloudSlot)) {
    const slot = wiki.get(title);
    if (!slot || slot["read"] === keyOf(slot)) continue;
    const [, pet, bearing] = SLOT.exec(title)!, files = filesOf(slot);
    if (!/^[0-9a-f]{40}$/.test(slot["head"] ?? "") || files.length === 0) {
      wiki.put({ ...slot, read: keyOf(slot), text: "Refused: an ask names `head` (the pushed commit, 40 hex) and `files` (test files by their tracked names, space between)." });
      continue;
    }
    heads.push({ branch: `bench/${pet}/${bearing}`, sha: slot["head"]!, files });
  }
  if (heads.length > 0) wiki.put({ title: SIDE, tags: "side-run", turn, heads: JSON.stringify(heads), forge: at.forge, repo: at.repo });
}

/** THEIR YIN: a word leaves once told; an answered slot leaves once its stream holds no bench slot and no word of it still waits. */
function burnAnswered(wiki: CiWiki): void {
  for (const title of wiki.titles(SIDE_WORD)) if (wiki.get(title)?.["breath"] === "told") wiki.remove(title);
  const waiting = new Set(wiki.titles(SIDE_WORD).map((t) => wiki.get(t)?.["caused-by"]));
  for (const title of wiki.titles(SPIRIT_ROOT).filter(isCloudSlot)) {
    const slot = wiki.get(title);
    if (slot && slot["read"] === keyOf(slot) && !waiting.has(title) && wiki.titles(`${title.slice(0, -"cloud".length)}bench/`).length === 0) wiki.remove(title);
  }
}

/** One pass: answer what came back, gather what waits, let go of what was told. A second pass writes nothing. `at` names the seat the house builds from. */
export function sidePass(wiki: CiWiki, at: ForgeRepo | null): void {
  if (at === null) return;
  hearSide(wiki, at);
  gather(wiki, at);
  burnAnswered(wiki);
}
