/**
 * e2e/two-faces-of-one-card-share-nothing — one person takes two faces to the same other person's Nexus. What there could join them?
 *
 * Mara keeps a book. Kai's vessel wears two faces grown from one card. Each face accepts her Nexus, takes her admit, asks for the pen
 * and writes in her book. A guest from another house does the same beside them: what all three hold in common belongs to the Nexus.
 *
 *   · his own house: the face she has not admitted reads nothing of the book the other one holds open, and each later word goes out under
 *     the face that wears then
 *   · her gate: what each face proves and asks there, past each seal it opens, shares no value with the other's
 *   · its first call: how much each says it holds already. This still joins them, and the test stands as a known failure
 *   · her people: every document of the Nexus, as whoever reads there holds it, shares no value and no writer between the two
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { automergeSave } from "../../packages/lararium-mesh/src/automerge.js";
import { nexusBoardUrls } from "../../packages/lararium-mesh/src/deterministic-doc.js";
import { realmDocUrl } from "../../packages/lararium-mesh/src/realm-bag.js";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { awaitRendezvous, foundStagedHearth, openStaged, readStagedAtRest, type CliResult, type LarInstance } from "../harness/instance.js";
import { seedUserBag } from "../harness/promote.js";

/** The book's address, as its making answers it: the word "ford" stays in its maker's own names, so another person's house reads the address. */
let BAG = "";
const LISTENER = join(import.meta.dirname, "..", "harness", "gate-listener.mjs");
type Data = Record<string, any>;
/** Automerge as mesh resolves it; it reads a document through the bytes mesh saves. */
const { decodeChange, getAllChanges, load } = createRequire(join(import.meta.dirname, "../../packages/lararium-mesh/package.json"))("@automerge/automerge") as typeof import("../../packages/lararium-mesh/node_modules/@automerge/automerge/dist/index.js");
interface Guest { readonly who: string; readonly lar: LarInstance; readonly face: number; nym: string; readonly words: string }
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`, ok = (r: CliResult): boolean => r.json?.["ok"] === true;
const did = async (lar: LarInstance, args: readonly string[]): Promise<Data> => {
  const r = await lar.cli([...args, "json=true"]);
  if (!ok(r)) throw new Error(`${args.slice(0, 3).join(" ")} refused: ${said(r).slice(-1200)}\n${lar.bootLog().split("\n").slice(-60).join("\n")}`);
  return (r.json?.["data"] ?? {}) as Data;
};
const stood: LarInstance[] = [];
const logs = (): string => stood.map((lar) => `== ${lar.root}\n${lar.bootLog().split("\n").filter((l) => /\[realm\]|nexus-join|abroad|lar-gate|fault|hive|refus|seats/.test(l) && !l.includes("still awaits")).slice(-40).join("\n")}`).join("\n");
const until = async (what: string, act: () => Promise<CliResult>, holds: (r: CliResult) => boolean): Promise<CliResult> => {
  const deadline = performance.now() + 90_000;
  for (;;) {
    const r = await act();
    if (holds(r)) return r;
    if (performance.now() > deadline) throw new Error(`${what} never came: ${said(r).slice(-900)}\n${logs()}`);
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
};

/** Every run of 16 mixed bytes in the values these JSON words hold, each value also read through the hex and base64 it spells. */
function runsOf(words: Iterable<Uint8Array>): Set<string> {
  const out = new Set<string>();
  const take = (bytes: Buffer): void => { for (let at = 0; at + 16 <= bytes.length; at++) { const run = bytes.subarray(at, at + 16); if (new Set(run).size >= 13) out.add(run.toString("latin1")); } };
  const walk = (value: unknown): void => {
    if (typeof value === "string") {
      if (value.startsWith("{")) { walk(JSON.parse(value)); return; }
      take(Buffer.from(value, "utf8"));
      for (const [hex] of value.matchAll(/[0-9a-f]{32,}/gi)) take(Buffer.from(hex, "hex"));
      for (const [b64] of value.matchAll(/[\w+/-]{24,}={0,2}/g)) take(Buffer.from(b64, "base64"));
    } else if (value !== null && typeof value === "object") for (const inner of Object.values(value)) walk(inner);
  };
  for (const word of words) walk(JSON.parse(Buffer.from(word).toString("utf8")));
  return out;
}
/** The runs two sets share and a third leaves out, joined where they overlap, so a match reads as the whole value. */
function shared(one: ReadonlySet<string>, two: ReadonlySet<string>, common: ReadonlySet<string>): string[] {
  const left = [...one].filter((run) => two.has(run) && !common.has(run)), out: string[] = [];
  for (const run of left) { const last = out.at(-1); if (last?.endsWith(run.slice(0, 15))) out[out.length - 1] = last + run[15]!; else out.push(run); }
  return out.map((run) => /^[\x20-\x7e]*$/.test(run) ? run : `0x${Buffer.from(run, "latin1").toString("hex")}`);
}

describe.skipIf(process.env["LAR_TARGET"] === "live")("two faces of one card at one other person's Nexus", () => {
  let mara: LarInstance, kaiHouse: LarInstance, guests: Guest[] = [], heardAt = "", nexus = "", book = "";
  let door: { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
  const step = (word: string): void => { console.error(`two-faces-of-one-card: ${word}`); };
  const stands = async (tag: string, name: string, daemonEnv: Record<string, string> = {}, faces: readonly string[] = []): Promise<LarInstance> => {
    const lar = await openStaged({ tag, daemonEnv, found: async (cli, root) => { await foundStagedHearth(cli, root, name, faces); } });
    stood.push(lar);
    if (!(await awaitRendezvous(lar))) throw new Error(`no rendezvous:\n${lar.bootLog().slice(-900)}`);
    return lar;
  };
  /** The house wears `face`, its other face still lit. */
  const wears = async (lar: LarInstance, face: number): Promise<void> => {
    const said = await door.unlockTestCustody(lar.root, "unlock", face);
    if (said?.["held"] === false || said?.["switchRefused"] !== undefined) throw new Error(`h${face} did not stand: ${JSON.stringify(said)}`);
  };
  /** What one guest's own wiki answers of a page another guest wrote in Mara's book. */
  const reads = (lar: LarInstance, who: string, of: Guest): Promise<CliResult> => lar.cli(["get", `title=${wikiTitle(`${who}-shore`, `lar:///t.guest.writes/${of.who}`)}`, `bag=${BAG}`, "json=true"]);
  /** A guest writes a page in Mara's book, and she reads it. */
  const writes = async ({ who, lar }: Guest, name: string, words: string): Promise<void> => {
    await until(`${who} writes ${name}`, () => lar.cli(["put", `title=${wikiTitle(`${who}-shore`, `lar:///t.guest.writes/${name}`)}`, `bag=${BAG}`, "because=realm-book", "create=true", `text=${words}`, "json=true"]), ok);
    await until(`Mara reads ${name}`, () => mara.cli(["get", `title=${wikiTitle("ford-shore", `lar:///t.guest.writes/${name}`)}`, "json=true"]), (r) => said(r).includes(words));
  };
  /** What the second face's wiki answered of the first one's page, before Mara admitted it. */
  let beforeAdmit = "";
  /** One face's whole way: accept, admit, the pen, a page in Mara's book. */
  const goes = async (guest: Guest): Promise<void> => {
    const { who, face, words } = guest;
    const lar = guest.lar;
    if (face > 0) await wears(lar, face);
    await did(lar, ["put", `title=${who}-shore:lar:///`, "create=true"]); await did(lar, ["wiki", "add-bag", `${who}-shore`, BAG]);
    // The other face wrote in this book a moment ago, and the house's engine still holds it open. This one stands outside her Nexus.
    if (face > 0) beforeAdmit = said(await reads(lar, who, guests[0]!));
    const accepted = await did(lar, ["nexus", "accept-carriage", `index=${face}`, `nexus=${nexus}`]);
    guest.nym = String(accepted["nym"]).toLowerCase();
    const contract = await did(mara, ["nexus", "contract", guest.nym, `sig=${String(accepted["contractSig"])}`, `sync-url=ws://127.0.0.1:${mara.port}/ws`]);
    const bundle = join(lar.root, `bundle-${face}.json`);
    writeFileSync(bundle, JSON.stringify(contract["bundle"]));
    await did(lar, ["nexus", "admit-take", bundle]); step(`${who} took the admit`);
    const bag = ["nexus", "realm-bag", BAG, `realm=${nexus}`, "json=true"];
    await until(`${who} asks for the pen`, () => lar.cli([...bag, "join=true"]), ok);
    // EVERY HAND THAT KEEPS THE BOOK SAYS YES to one more: Mara, and each guest who holds the pen by now.
    const agrees = (whose: string, house: LarInstance): Promise<unknown> => until(`${whose} agrees`, () => house.cli([...bag, "cosign=true", `with=${guest.nym}`]), ok);
    await agrees("Mara", mara);
    for (const keeper of guests.slice(0, guests.indexOf(guest))) {
      if (keeper.lar === kaiHouse) await wears(kaiHouse, keeper.face);
      await agrees(keeper.who, keeper.lar);
    }
    if (lar === kaiHouse) await wears(lar, face);
    step(`${who} holds the pen`);
    await writes(guest, who, words); step(`Mara reads ${who}`);
  };

  beforeAll(async () => {
    door = await import(join(import.meta.dirname, "..", "..", "tools", "unlock-test-custody.mjs")) as typeof door;
    heardAt = join(process.env["LAR_E2E_RUN_DIR"]!, "gate-listener.ndjson");
    mara = await stands("card-mara", "ford-keeper", { LAR_GATE_LISTENER: heardAt, NODE_OPTIONS: `--import=${pathToFileURL(LISTENER).href} ${process.env["NODE_OPTIONS"] ?? ""}` });
    const kai = await stands("card-kai", "steward", {}, ["engineer"]), ash = await stands("card-ash", "highland"); kaiHouse = kai;
    await did(kai, ["persona", "new", "1", "name=engineer"]); step("three houses stand, and Kai's keeps two faces");
    BAG = String((await did(mara, ["lar:///carriage.bag.creates", "bag=lar:///ha.ka.ba/bags/ford", "yes=true"]))["bag"]);
    await did(mara, ["put", "title=ford-shore:lar:///", "create=true"]); await did(mara, ["wiki", "add-bag", "ford-shore", BAG]);
    const first = join(mara.root, "first.mem");
    writeFileSync(first, "<<^ code=`&#x0001;` from=`?` to=`lar:///t.mara.writes/first`>>\n<<^ code=`&#x0002;`>>\n\n```toml meta\nuri-path = \"t.mara.writes/first\"\n```\n\n<<~ ahu slot=`#/count`>>\n\n! count\n\n<<~/ahu>>\n\n<<^ code=`&#x0003;`>>\n\n<<^ code=`&#x0004;` to=`?`>>\n");
    await seedUserBag(mara, first, BAG);
    book = String((await did(mara, ["nexus", "realm-bag", BAG]))["doc"]);
    const charter = (await mara.cli(["nexus", "seal", "export", "json=false"])).stdout;
    for (const lar of [kai, ash]) { const at = join(lar.root, "charter.mem"); writeFileSync(at, charter); nexus = String((await did(lar, ["nexus", "seal", "import", `carry=${at}`]))["aid"]); }
    guests = [{ who: "steward", lar: kai, face: 0, nym: "", words: "salt from the steward" }, { who: "engineer", lar: kai, face: 1, nym: "", words: "rope from the engineer" }, { who: "highland", lar: ash, face: 0, nym: "", words: "wool from the highland" }];
    for (const guest of guests) await goes(guest);
  });
  afterAll(async () => { for (const lar of stood.reverse()) await lar.stop(); });

  test("the book one face holds open shows nothing to the other until Mara admits it, and everything after", async () => {
    const [steward, engineer] = guests as [Guest, Guest, Guest];
    expect(beforeAdmit, "the second face asked").not.toBe("");
    expect(beforeAdmit).not.toContain(steward.words);
    await wears(kaiHouse, engineer.face);
    await until("the engineer reads the steward's page", () => reads(kaiHouse, engineer.who, steward), (r) => ok(r) && said(r).includes(steward.words));
  });

  test("the wear turns twice with the book open, and each word reaches Mara", async () => {
    const [steward, engineer] = guests as [Guest, Guest, Guest];
    await wears(kaiHouse, steward.face); await writes(steward, "steward-again", "oats from the steward");
    await wears(kaiHouse, engineer.face); await writes(engineer, "engineer-again", "nails from the engineer");
    await until("the engineer reads the steward's later word", () => kaiHouse.cli(["get", `title=${wikiTitle("engineer-shore", "lar:///t.guest.writes/steward-again")}`, `bag=${BAG}`, "json=true"]), (r) => said(r).includes("oats from the steward"));
  });

  /** What the gate heard of each guest, by kind, in the order it came. */
  const heardOf = (): Map<string, Uint8Array[]>[] => {
    expect(existsSync(heardAt), "the listener heard nobody").toBe(true);
    const heard = new Map<string, Map<string, Uint8Array[]>>();
    for (const line of readFileSync(heardAt, "utf8").split("\n").filter(Boolean)) {
      const { face, kind, word } = JSON.parse(line) as { face: string; kind: string; word: any }, kinds = heard.get(face) ?? new Map<string, Uint8Array[]>();
      heard.set(face, kinds); kinds.set(kind, [...kinds.get(kind) ?? [], typeof word?.bytes === "string" ? Buffer.from(word.bytes, "base64") : Buffer.from(JSON.stringify(word))]);
    }
    expect(guests.map(({ nym }) => heard.has(nym)), `the gate heard ${[...heard.keys()].join(" ")}`).toEqual([true, true, true]);
    return guests.map(({ nym }) => heard.get(nym)!);
  };

  test("her gate reads no key, seal, card or session word of one face that it reads of the other", () => {
    const shown = ["presented", "stands", "session", "link"], all = heardOf();
    for (const kind of shown) expect(all.map((kinds) => (kinds.get(kind)?.length ?? 0) > 0), `each one's "${kind}"`).toEqual([true, true, true]);
    const [one, two, common] = all.map((kinds) => runsOf(shown.flatMap((kind) => kinds.get(kind)!)));
    expect([...runsOf([Buffer.from(JSON.stringify(nexus))])].every((run) => one!.has(run) && two!.has(run)), "CONTROL: both name the Nexus itself").toBe(true);
    expect(shared(one!, two!, common!)).toEqual([]);
  });

  // Each face keeps its own copy of what rests at this Nexus, so the second one arrives with nothing the first one fetched.
  test("a face's first call says no more of what it holds than a newcomer's does", () => {
    const first = heardOf().map((kinds) => {
      const counts: Record<string, number> = {};
      for (const message of kinds.get("said")!) {
        const body = Buffer.from(message).subarray(1), talk = JSON.parse(body.subarray(4, 4 + body.readUInt32BE(0)).toString("utf8")) as { t: string; store: string; count?: number };
        if (talk.t === "sum") counts[talk.store] ??= talk.count!;
      }
      return counts;
    });
    console.error(`two-faces-of-one-card: first sums ${JSON.stringify(first)}`);
    expect(first[1]).toEqual(first[2]);
  });

  test("nobody who reads there finds one value, or one writer, behind both", async () => {
    const found = await readStagedAtRest(mara, async (repo) => {
      const out: string[] = [], seen: number[][] = [];
      const urls = [realmDocUrl(nexus), book, ...nexusBoardUrls(nexus)];
      for (const url of urls) {
        const doc = (await repo.find<Data>(url as never)).doc(); if (!doc) continue;
        const by = guests.map(() => ({ actors: new Set<string>(), values: new Set<string>() }));
        for (const bytes of getAllChanges(load(automergeSave(doc as never)))) {
          const change = decodeChange(bytes), ops = JSON.stringify(change.ops);
          guests.forEach(({ nym, words, who }, i) => {
            if (!ops.includes(nym) && !ops.includes(`t.guest.writes/${who}`) && !ops.includes(words)) return;
            if (guests.some((other, j) => j !== i && ops.includes(other.nym))) return;   // a co-sign or a fold names several, by another's hand
            by[i]!.actors.add(change.actor);
            for (const [value] of ops.matchAll(/[\w:/+=.-]{20,}/g)) by[i]!.values.add(value);
          });
        }
        seen.push(by.map(({ actors }) => actors.size));
        for (const actor of by[0]!.actors) if (by[1]!.actors.has(actor) && !by[2]!.actors.has(actor)) out.push(`${url} writer ${actor}`);
        for (const value of by[0]!.values) if (by[1]!.values.has(value) && !by[2]!.values.has(value)) out.push(`${url} value ${value}`);
      }
      return { out, seen };
    }, 0);
    console.error(`two-faces-of-one-card: writers per document ${JSON.stringify(found.seen)}\n${found.out.slice(0, 40).join("\n")}`);
    expect(found.seen.filter((each) => each.every((count) => count > 0)).length, "the register and the book both name every guest").toBeGreaterThanOrEqual(2);
    expect(found.out).toEqual([]);
  });
});
