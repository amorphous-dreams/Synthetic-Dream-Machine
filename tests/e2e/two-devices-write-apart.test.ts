/**
 * e2e/two-devices-write-apart — two devices of one face write while only one of them stands, then meet, and every word still reads.
 *
 * A round stops both devices in turn, so neither hears the other before it writes: the first writes alone and stops, the second wakes
 * alone, writes and stays up, and the first wakes again to the meeting.
 *
 *   C1  a new page each, and a different line each of one old page: both pages read, and the old page holds both edits
 *   C2  the same line of one page: one side reads as the page, the other as a draft (`draft.of`), alike on both devices
 *   C3  the same new title each: one side reads as the page, the other as a draft, alike on both devices, in one document
 *   C4  a page one deletes while the other edits it: the delete stands, and the edited words read as a draft
 *   C5  a person closes that draft on one device: it stays closed on both, after both wake again
 *
 * TWO LENGTHS. Every run walks the SHORT one: round r2 (B parts first) through C1, C4 and C5. B holds no name for its face, so nothing
 * mirrors its pages to a folder, and it wakes into a delete it never heard: the wake that once lost the words. The WHOLE one adds round
 * r1, C2, C3 and the reading of both stores at rest; `LAR_E2E_WHOLE_WALK=1` opens it, and the held-out workflow's `two-devices` cell
 * sets that. The unit files hold C2, C3 and the draft rules: mesh `parallel-drafts.test.ts`, tw5 `lost-words-come-back-once.test.ts`.
 *
 * Every case walks the face's private daemon layer and a named wiki. No clock picks the side that reads as the page, so each case
 * asserts what stands and never whose words won.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { join } from "node:path";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { documentIdAt } from "../../packages/lararium-mesh/src/automerge-repo.js";
import { restedAddresses } from "../../tools/opened-store.mjs";
import { awaitRendezvous, openStaged, openStagedJoinee, readStagedAtRest, stagedTarget, type CliResult, type LarInstance, type StagedJoinee } from "../harness/instance.js";
import { crossingOpens } from "../harness/crossing.js";

type Side = "A" | "B";
const SLUG = "garden", MEET_MS = 120_000;
const LAYERS = [
  { layer: "the private daemon layer", wiki: "lar:///", at: (word: string) => `lar:///${word}` },
  { layer: "a named wiki", wiki: `lar://${SLUG}/`, at: (word: string) => wikiTitle(SLUG, `lar:///${word}`) },
] as const;
const WHOLE = process.env["LAR_E2E_WHOLE_WALK"] === "1";
const ROUNDS: ReadonlyArray<{ round: string; first: Side; second: Side }> = [...(WHOLE ? [{ round: "r1", first: "A", second: "B" } as const] : []), { round: "r2", first: "B", second: "A" }];
/** Run one step in both layers at once: they rest in two documents, so neither step waits on the other. */
const eachLayer = <T,>(step: (layer: (typeof LAYERS)[number]) => Promise<T>): Promise<T[]> => Promise.all(LAYERS.map(step));

const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();
const data = (r: CliResult): Record<string, unknown> => (r.json?.["data"] ?? {}) as Record<string, unknown>;

describe.skipIf(!stagedTarget)("two devices of one face write apart, then meet", () => {
  let pair: StagedJoinee | null = null;
  const up: Partial<Record<Side, LarInstance>> = {};
  const seats = {} as Record<Side, { readonly root: string; readonly port: number }>;
  const house = (side: Side): LarInstance => { const lar = up[side]; if (!lar) throw new Error(`${side} stands down`); return lar; };
  const stop = async (side: Side): Promise<void> => { await house(side).stopDaemonOnly(); delete up[side]; };
  const wake = async (side: Side): Promise<void> => {
    up[side] = await openStaged({ ...seats[side], tag: `apart-${side}`, found: async () => {} });
    if (!(await awaitRendezvous(house(side)))) throw new Error(`${side} woke and served no door:\n${house(side).bootLog().slice(-2000)}`);
  };

  /** One ask through a device's own CLI. An ask no answer meets by the deadline fails by name, never a silent wait. */
  const ask = async (side: Side, ...args: string[]): Promise<CliResult> => {
    let timer: NodeJS.Timeout | undefined;
    const unanswered = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${side} never answered: ${args.join(" ").slice(0, 200)}`)), MEET_MS); });
    try { return await Promise.race([house(side).cli([...args, "json=true"]), unanswered]); } finally { clearTimeout(timer); }
  };
  /** An ask that must succeed. */
  const act = async (side: Side, ...args: string[]): Promise<CliResult> => {
    const r = await ask(side, ...args);
    expect(r.code, `${side} ${args.join(" ").slice(0, 160)}: ${said(r).slice(-900)}`).toBe(0);
    return r;
  };
  const write = (side: Side, title: string, text: string, create = false): Promise<CliResult> =>
    act(side, "put", `title=${title}`, `text=${text}`, ...(create ? ["create=true", `fields=${JSON.stringify({ type: "text/plain" })}`] : []));

  /** The page's words at a device, or null where no page stands. */
  const page = async (side: Side, title: string): Promise<string | null> => {
    const r = await ask(side, "get", `title=${title}`, "mu=!0");
    const tiddler = data(r)["tiddler"] as { text?: unknown } | null | undefined;
    if (r.code === 0 && tiddler) return String(tiddler.text ?? (tiddler as { fields?: { text?: unknown } }).fields?.text ?? "");
    expect(said(r), `${side} reads ${title}`).toContain("not-found");
    return null;
  };
  /** The words of every draft of that page a device holds, sorted. */
  const drafts = async (side: Side, wiki: string, word: string): Promise<string[]> => {
    const r = await act(side, "get", `title=${wiki}`, `filter=[has[draft.of]] :filter[get[draft.of]match[lar:///${word}]]`, "fields=title,text,draft.of", "all=true");
    const entries = (data(r)["entries"] ?? []) as Array<{ fields?: { text?: unknown } }>;
    return entries.map((entry) => { const text = entry.fields?.text; if (typeof text !== "string") throw new Error(`a draft answered no text: ${JSON.stringify(entry)}`); return text; }).sort();
  };
  interface Standing { readonly page: string | null; readonly drafts: readonly string[] }
  const standing = async (side: Side, wiki: string, title: string, word: string): Promise<Standing> => {
    const [words, kept] = await Promise.all([page(side, title), drafts(side, wiki, word)]);
    return { page: words, drafts: kept };
  };
  /** Both devices' standing for one page, read until `settled` holds of each and the two agree, or the deadline passes: the caller asserts what it hands back. */
  const meet = async (wiki: string, title: string, word: string, settled: (at: Standing) => boolean): Promise<Record<Side, Standing>> => {
    const deadline = performance.now() + MEET_MS;
    for (;;) {
      const [A, B] = await Promise.all([standing("A", wiki, title, word), standing("B", wiki, title, word)]), at = { A, B };
      if ((settled(at.A) && settled(at.B) && JSON.stringify(at.A) === JSON.stringify(at.B)) || performance.now() > deadline) { console.log(`[apart] ${title}: ${JSON.stringify(at)}`); return at; }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  };
  const allRead = async (side: Side, wanted: ReadonlyMap<string, string>): Promise<void> => {
    const deadline = performance.now() + MEET_MS;
    for (const [title, text] of wanted) {
      let read = await page(side, title);
      while (read !== text && performance.now() < deadline) { await new Promise((resolve) => setTimeout(resolve, 500)); read = await page(side, title); }
      expect(read, `${side} holds ${title} before they part`).toBe(text);
    }
  };

  const word = (round: string, name: string): string => `t.apart.word/${round}/${name}`;
  const OLD = "first line\nsecond line\nthird line\nfourth line\nfifth line";
  const oldWith = (lines: Partial<Record<"first" | "second" | "third" | "fourth" | "fifth", string>>): string =>
    OLD.split("\n").map((line) => lines[line.split(" ")[0] as "first"] ?? line).join("\n");
  const by = (side: Side, what: string): string => `${side} ${what}`;

  beforeAll(async () => {
    pair = await openStagedJoinee({ tag: "apart", dial: "pin", beforeB: async (a) => {
      const made = await a.cli(["put", `title=${SLUG}:lar:///`, "create=true", "json=true"]);
      if (made.code !== 0) throw new Error(`A made no wiki: ${said(made)}`);
    } });
    if (!pair.B) throw new Error(`B never stood: ${pair.joinGate ?? ""}`);
    up.A = pair.A; up.B = pair.B;
    seats.A = { root: pair.A.root, port: pair.A.port }; seats.B = { root: pair.B.root, port: pair.B.port };
    await crossingOpens(pair.B);
  });
  afterAll(async () => { for (const side of ["B", "A"] as const) await up[side]?.stopDaemonOnly(); await pair?.stop(); });

  describe.each(ROUNDS)("$round: $first writes alone, then $second writes alone, then $first wakes", ({ round, first, second }) => {
    beforeAll(async () => {
      const stood = new Map<string, string>();
      await eachLayer(async ({ at }) => {
        for (const name of ["old", ...(WHOLE ? ["one-line"] : []), "first-deletes", "second-deletes"]) {
          await write("A", at(word(round, name)), OLD, true);
          stood.set(at(word(round, name)), OLD);
        }
      });
      await allRead("B", stood);

      await stop(second);
      await eachLayer(async ({ at }) => {
        await write(first, at(word(round, `new-${first}`)), by(first, "wrote a page of its own"), true);
        await write(first, at(word(round, "old")), oldWith({ second: by(first, "moved the second line") }));
        if (WHOLE) await write(first, at(word(round, "one-line")), oldWith({ third: by(first, "moved the third line") }));
        if (WHOLE) await write(first, at(word(round, "same-title")), by(first, "began this title"), true);
        await act(first, "delete", `title=${at(word(round, "first-deletes"))}`);
        await write(first, at(word(round, "second-deletes")), oldWith({ fourth: by(first, "edited a page the other took down") }));
      });
      await stop(first);

      await wake(second);
      await eachLayer(async ({ at }) => {
        expect(await page(second, at(word(round, `new-${first}`))), `CONTROL: ${second} writes without a word of ${first}`).toBeNull();
        expect(await page(second, at(word(round, "old"))), "CONTROL: the old page stands unmoved").toBe(OLD);
        await write(second, at(word(round, `new-${second}`)), by(second, "wrote a page of its own"), true);
        await write(second, at(word(round, "old")), oldWith({ fourth: by(second, "moved the fourth line") }));
        if (WHOLE) await write(second, at(word(round, "one-line")), oldWith({ third: by(second, "moved the third line") }));
        if (WHOLE) await write(second, at(word(round, "same-title")), by(second, "began this title"), true);
        await write(second, at(word(round, "first-deletes")), oldWith({ fourth: by(second, "edited a page the other took down") }));
        await act(second, "delete", `title=${at(word(round, "second-deletes"))}`);
      });
      await wake(first);
    });

    describe.each(LAYERS)("$layer", ({ wiki, at }) => {
      test("C1: both new pages read on both devices, and the old page holds both edits", async () => {
        const merged = oldWith({ second: by(first, "moved the second line"), fourth: by(second, "moved the fourth line") });
        for (const [name, text] of [[`new-${first}`, by(first, "wrote a page of its own")], [`new-${second}`, by(second, "wrote a page of its own")], ["old", merged]] as const) {
          const met = await meet(wiki, at(word(round, name)), word(round, name), (s) => s.page === text);
          expect(met, name).toEqual({ A: { page: text, drafts: [] }, B: { page: text, drafts: [] } });
        }
      });

      const bothStand = async (name: string, sides: readonly string[]): Promise<void> => {
        const met = await meet(wiki, at(word(round, name)), word(round, name), (s) => s.page !== null && s.drafts.length > 0);
        expect(sides, "one side reads as the page").toContain(met.A.page);
        expect(met.A.drafts, "the other side stands as one draft").toEqual(sides.filter((text) => text !== met.A.page));
        expect(met.B, "both devices read one answer").toEqual(met.A);
      };
      test.runIf(WHOLE)("C2: the same line moved apart: one side reads as the page and the other stands as a draft", () =>
        bothStand("one-line", [first, second].map((side) => oldWith({ third: by(side, "moved the third line") }))));
      test.runIf(WHOLE)("C3: the same title begun apart: one side reads as the page and the other stands as a draft", () =>
        bothStand("same-title", [first, second].map((side) => by(side, "began this title"))));

      test.each([["first-deletes", second], ["second-deletes", first]] as const)("C4 %s: the delete stands, and the words %s edited apart read as a draft", async (name, editor) => {
        const met = await meet(wiki, at(word(round, name)), word(round, name), (s) => s.page === null && s.drafts.length > 0);
        const kept = { page: null, drafts: [oldWith({ fourth: by(editor, "edited a page the other took down") })] };
        expect(met).toEqual({ A: kept, B: kept });
      });
    });
  });

  test("C5: a rescued draft a person closes on one device stays closed on both, after both wake again", async () => {
    const last = ROUNDS.at(-1)!.round, name = "second-deletes", closed = { page: null, drafts: [] };
    await eachLayer(async ({ wiki, at }) => {
      const met = await meet(wiki, at(word(last, name)), word(last, name), (s) => s.page === null && s.drafts.length > 0);
      expect(met.A.drafts, "CONTROL: a draft stands to close").toHaveLength(1);
      const r = await act("A", "get", `title=${wiki}`, `filter=[has[draft.of]] :filter[get[draft.of]match[lar:///${word(last, name)}]]`, "fields=title", "all=true");
      const [draft] = (data(r)["entries"] ?? []) as Array<{ fields?: { title?: unknown } }>;
      await act("A", "delete", `title=${wiki}#${encodeURIComponent(String(draft?.fields?.title))}`);
      expect(await meet(wiki, at(word(last, name)), word(last, name), (s) => s.drafts.length === 0), "the close crosses").toEqual({ A: closed, B: closed });
    });
    await stop("A"); await stop("B");
    await wake("A"); await wake("B");
    await eachLayer(async ({ wiki, at }) => {
      // Words written after both woke have crossed, so each device has asked its history and heard the other.
      await Promise.all((["A", "B"] as const).map(async (side) => {
        const title = at(word("after", `from-${side}`));
        await write(side, title, by(side, "woke"), true);
        await allRead(side === "A" ? "B" : "A", new Map([[title, by(side, "woke")]]));
      }));
      for (const side of ["A", "B"] as const) expect(await standing(side, wiki, at(word(last, name)), word(last, name)), `${side} after its wake`).toEqual(closed);
    });
  });

  test.runIf(WHOLE)("each title rests in one document, and both devices name the same one", async () => {
    await stop("A"); await stop("B");
    /** The documents at a device whose pages hold `title`, off its resting store. */
    const holding = async (side: Side): Promise<Map<string, string[]>> => {
      const held = new Map<string, string[]>();
      await readStagedAtRest({ mode: "staged", root: seats[side].root }, async (repo) => {
        for (const id of new Set((restedAddresses(join(seats[side].root, "hearth", "vessel")) as string[]).map((address) => String(documentIdAt(address))))) {
          const doc = (await repo.find(`automerge:${id}` as never)).doc() as { tiddlers?: Record<string, unknown> } | undefined;
          for (const title of Object.keys(doc?.tiddlers ?? {})) held.set(title, [...(held.get(title) ?? []), id].sort());
        }
      }, 0);
      return held;
    };
    const [a, b] = [await holding("A"), await holding("B")];
    for (const { round } of ROUNDS) for (const name of ["same-title", "old", "new-A", "new-B"]) {
      const title = `lar:///${word(round, name)}`;
      expect(a.get(title), `${title}: the daemon layer and the named wiki, one document each`).toHaveLength(LAYERS.length);
      expect(b.get(title), title).toEqual(a.get(title));
    }
  });
});
