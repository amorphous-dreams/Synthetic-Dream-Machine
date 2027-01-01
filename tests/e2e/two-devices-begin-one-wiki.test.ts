/**
 * e2e/two-devices-begin-one-wiki — two devices of one face begin the same wiki while only one of them stands, then meet, and every
 * page either wrote into its canon reads on both.
 *
 *   G1  each device makes a wiki called "garden" alone and moves a page into its canon: both pages read on both devices
 *   G1b each writes a page of one title in its garden: both wordings read on both devices, one of them as a draft
 *   G2  each makes a bag called "satchel" alone and moves a page into it: one document answers on both, holding both pages
 *   G3  each rotates the garden's canon alone and moves a page into the fresh one: both devices name one successor, both pages
 *       read there, and the pages of the canon before it still read beneath
 *   G4  A rotates the garden's canon twice while B rotates it once: every page of every canon reads on both
 *   G5  A retires the garden while B writes a page in its working layer: the garden stands on both, and the page reads
 *
 * Both stand in one realm the face made before they part, and each garden gets made there.
 *
 * The device that writes second wakes while the first stands down, so neither hears the other before it writes.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { awaitRendezvous, openStaged, openStagedJoinee, stagedTarget, type CliResult, type LarInstance, type StagedJoinee } from "../harness/instance.js";
import { crossingOpens } from "../harness/crossing.js";

type Side = "A" | "B";
const SIDES = ["A", "B"] as const;
const SLUG = "garden", REALM = "play", MEET_MS = 120_000;
const CANON = `lar:///ha.ka.ba/bags/${SLUG}`, SATCHEL = "lar:///ha.ka.ba/bags/satchel";
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();
const data = (r: CliResult): Record<string, unknown> => (r.json?.["data"] ?? {}) as Record<string, unknown>;
const SOUP = "lar:///t.begun.apart/soup";
const uri = (side: Side, name: string): string => `lar:///t.begun.apart/${name}-${side.toLowerCase()}`;
const words = (side: Side, name: string): string => `${side} wrote ${name}`;

describe.skipIf(!stagedTarget)("two devices of one face begin one wiki apart, then meet", () => {
  let pair: StagedJoinee | null = null;
  const up: Partial<Record<Side, LarInstance>> = {};
  const seats = {} as Record<Side, { readonly root: string; readonly port: number }>;
  const house = (side: Side): LarInstance => { const lar = up[side]; if (!lar) throw new Error(`${side} stands down`); return lar; };
  const stop = async (side: Side): Promise<void> => { await house(side).stopDaemonOnly(); delete up[side]; };
  const wake = async (side: Side): Promise<void> => {
    up[side] = await openStaged({ ...seats[side], tag: `begin-${side}`, found: async () => {} });
    if (!(await awaitRendezvous(house(side)))) throw new Error(`${side} woke and served no door:\n${house(side).bootLog().slice(-2000)}`);
  };
  const act = async (side: Side, ...args: string[]): Promise<Record<string, unknown>> => {
    const r = await house(side).cli([...args, "json=true"]);
    expect(r.code, `${side} ${args.join(" ").slice(0, 160)}: ${said(r).slice(-900)}`).toBe(0);
    return data(r);
  };
  /** Write a page in the private daemon layer or in the garden's working layer, then move it into `bag`: the daemon reaches any bag, a wiki the ones it stacks. */
  const writeInto = async (side: Side, bag: string, name: string): Promise<void> => {
    const at = uri(side, name), title = bag === CANON ? wikiTitle(SLUG, at) : at;
    const put = await act(side, "put", `title=${title}`, `text=${words(side, name)}`, "create=true", `fields=${JSON.stringify({ type: "text/plain" })}`);
    await act(side, "lar:///carriage.bag.moves", `title=${at}`, `from=${String(put["bag"])}`, `to=${bag}`, "yes=true");
  };
  /** The words of a garden page as `side` reads it, or null where no page stands. */
  const page = async (side: Side, title: string): Promise<string | null> => {
    const r = await house(side).cli(["get", `title=${wikiTitle(SLUG, title)}`, "mu=!0", "json=true"]);
    const tiddler = data(r)["tiddler"] as { text?: unknown; fields?: { text?: unknown } } | null | undefined;
    return r.code === 0 && tiddler ? String(tiddler.text ?? tiddler.fields?.text ?? "") : null;
  };
  /** Read until `settled` holds or the deadline passes; the caller asserts what it hands back. */
  const meet = async <T>(read: () => Promise<T>, settled: (at: T) => boolean): Promise<T> => {
    const deadline = performance.now() + MEET_MS;
    for (;;) {
      const at = await read();
      if (settled(at) || performance.now() > deadline) return at;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  };
  const bothRead = async (names: readonly string[]): Promise<void> => {
    const want = Object.fromEntries(SIDES.flatMap((reader) => names.flatMap((name) => SIDES.map((writer) => [`${reader} reads ${uri(writer, name)}`, words(writer, name)]))));
    const read = async (): Promise<Record<string, string | null>> => {
      const at: Record<string, string | null> = {};
      for (const reader of SIDES) for (const name of names) for (const writer of SIDES) at[`${reader} reads ${uri(writer, name)}`] = await page(reader, uri(writer, name));
      return at;
    };
    expect(await meet(read, (at) => JSON.stringify(at) === JSON.stringify(want))).toEqual(want);
  };
  /** One device's half of a round: it stands alone, and `work` runs there. */
  const alone = async (work: (side: Side) => Promise<void>): Promise<void> => {
    await stop("B"); await work("A"); await stop("A");
    await wake("B"); await work("B"); await wake("A");
  };

  beforeAll(async () => {
    pair = await openStagedJoinee({ tag: "begin", dial: "pin", beforeB: async (a) => {
      const made = await a.cli(["put", `title=${REALM}:lar:///`, "create=true"]);
      if (made.code !== 0) throw new Error(`A made no realm: ${said(made)}`);
    } });
    if (!pair.B) throw new Error(`B never stood: ${pair.joinGate ?? ""}`);
    up.A = pair.A; up.B = pair.B;
    for (const side of SIDES) seats[side] = { root: house(side).root, port: house(side).port };
    await crossingOpens(pair.B);
    // Both hold one realm before they part: two realms made apart stay two. A garden with no realm named gets refused, and the refusal lists the realms that device knows.
    const offers = await meet(async () => said(await house("B").cli(["put", `title=lar://${SLUG}/`, "create=true"])), (at) => at.includes(`${REALM}:lar://${SLUG}/`));
    expect(offers, "B heard of the realm A made").toContain(`${REALM}:lar://${SLUG}/`);
  });
  afterAll(async () => { for (const side of ["B", "A"] as const) await up[side]?.stopDaemonOnly(); await pair?.stop(); });

  describe("each makes the garden and the satchel alone", () => {
    const made: Partial<Record<Side, { readonly canon: unknown; readonly satchel: unknown }>> = {};
    beforeAll(async () => {
      await alone(async (side) => {
        const wiki = await act(side, "put", `title=${REALM}:lar://${SLUG}/`, "create=true");
        expect(wiki["status"], `CONTROL: ${side} heard of no garden before it made one`).toBe("minted");
        await writeInto(side, CANON, "canon-page");
        await act(side, "put", `title=${wikiTitle(SLUG, SOUP)}`, `text=${words(side, "soup")}`, "create=true", `fields=${JSON.stringify({ type: "text/plain" })}`);
        const bag = await act(side, "lar:///carriage.bag.creates", `bag=${SATCHEL}`, "yes=true");
        expect(bag["alreadyStood"], `CONTROL: ${side} heard of no satchel before it made one`).toBeUndefined();
        await writeInto(side, SATCHEL, "satchel-page");
        made[side] = { canon: wiki["wikiDocUrl"], satchel: bag["docUrl"] };
      });
    });

    test("G1: both pages read in one garden on both devices", async () => {
      await bothRead(["canon-page"]).catch((error: unknown) => {
        for (const side of SIDES) console.log(`${side} says:\n${house(side).bootLog().split("\n").filter((line) => /\[(wikis|canon|labels|book)\]/.test(line)).slice(-12).join("\n")}`);
        throw error;
      });
      expect(made.B?.canon, "CONTROL: each device began a garden of its own").not.toBe(made.A?.canon);
      const names = async (side: Side): Promise<unknown> => ((await act(side, "wiki", "status"))["wikis"] as { slug: string; called?: string; automergeUrl?: string }[]).filter((one) => (one.called ?? one.slug) === SLUG).map((one) => one.automergeUrl).join(" and "), [onA, onB] = [await names("A"), await names("B")];
      expect(onB, "one garden answers the word on both devices").toBe(onA);
      expect([made.A?.canon, made.B?.canon], "the garden they share gathers the two, and takes the place of neither").not.toContain(onA);
    });

    test("G1b: a page both wrote under one title keeps both wordings on each device: one shows, and the other stands as a draft beside it", async () => {
      const read = async (side: Side): Promise<readonly string[]> => {
        const shown = await page(side, SOUP), beside = said(await house(side).cli(["get", `title=${wikiTitle(SLUG)}`, "filter=[has[draft.of]]", "fields=title,text"]));
        return SIDES.map((one) => words(one, "soup")).filter((wording) => wording === shown || beside.includes(wording));
      };
      const both = SIDES.map((one) => words(one, "soup")), at = await meet(async () => ({ A: await read("A"), B: await read("B") }), (now) => JSON.stringify(now) === JSON.stringify({ A: both, B: both }));
      expect(at).toEqual({ A: both, B: both });
      expect([await page("A", SOUP), await page("B", SOUP)], "a page shows on both").not.toContain(null);
    });

    test("G2: one satchel answers on both devices, holding both pages", async () => {
      const ask = async (side: Side): Promise<{ docUrl: unknown; count: unknown; alreadyStood: unknown }> => { const { docUrl = null, count = null, alreadyStood = null } = await act(side, "lar:///carriage.bag.creates", `bag=${SATCHEL}`, "yes=true"); return { docUrl, count, alreadyStood }; };
      const one = { docUrl: expect.stringMatching(/^automerge:/), count: 2, alreadyStood: true };
      const at = await meet(async () => ({ A: await ask("A"), B: await ask("B") }), (now) => now.A.count === 2 && now.B.count === 2 && now.A.docUrl === now.B.docUrl);
      expect(at).toEqual({ A: one, B: one });
      expect(at.A.docUrl, "both devices name one document").toBe(at.B.docUrl);
      expect([made.A?.satchel, made.B?.satchel], "a third document holds both, and neither first one took the other's page").not.toContain(at.A.docUrl);
    });
  });

  describe("each rotates the garden's canon alone", () => {
    const fresh: Partial<Record<Side, unknown>> = {};
    beforeAll(async () => {
      await alone(async (side) => {
        const turned = await house(side).cli(["wiki", "rotate-recipe", SLUG]);
        expect(turned.code, said(turned)).toBe(0);
        fresh[side] = /new canon doc:\s+(automerge:\S+)/.exec(turned.stdout)?.[1];
        await writeInto(side, CANON, "rotated-page");
      });
      // A rotated canon mounts at the next stand, and B rotated on this one.
      await stop("B"); await wake("B");
    });

    test("G3: both devices name one successor, and the pages of both canons read", async () => {
      expect(fresh.A).toMatch(/^automerge:/);
      expect(fresh.B).toBe(fresh.A);
      await bothRead(["canon-page", "rotated-page"]);
    });
  });

  describe("A rotates the garden's canon twice while B rotates it once", () => {
    beforeAll(async () => {
      await alone(async (side) => {
        for (const name of side === "A" ? ["uneven-page", "far-page"] : ["uneven-page"]) {
          const turned = await house(side).cli(["wiki", "rotate-recipe", SLUG]);
          expect(turned.code, said(turned)).toBe(0);
          await writeInto(side, CANON, name);
        }
      });
      await stop("B"); await wake("B");
    });

    test("G4: every page of every canon reads on both devices", async () => {
      await bothRead(["canon-page", "rotated-page", "uneven-page"]);
      const far = async (): Promise<unknown> => ({ A: await page("A", uri("A", "far-page")), B: await page("B", uri("A", "far-page")) });
      const want = { A: words("A", "far-page"), B: words("A", "far-page") };
      expect(await meet(far, (at) => JSON.stringify(at) === JSON.stringify(want))).toEqual(want);
    });
  });

  describe("A retires the garden while B writes in its working layer", () => {
    const at = "lar:///t.begun.apart/late-page";
    beforeAll(async () => {
      await alone(async (side) => {
        if (side === "B") { await act(side, "put", `title=${wikiTitle(SLUG, at)}`, "text=late words", "create=true", `fields=${JSON.stringify({ type: "text/plain" })}`); return; }
        const { records } = await act(side, "wiki", "retire", SLUG, "dry-run=true") as { records: Record<string, number> };
        const total = Number(records["working"]) + Number(records["personal"]);
        const gone = await act(side, "wiki", "retire", SLUG, ...(total > 0 ? ["force=true", `count=${total}`] : []));
        expect(gone["status"], "CONTROL: A retired the garden").toBe("retired");
      });
    });

    test("G5: the garden stands again on both devices, and the page reads", async () => {
      const read = async (): Promise<unknown> => ({ A: await page("A", at), B: await page("B", at) });
      const want = { A: "late words", B: "late words" };
      expect(await meet(read, (now) => JSON.stringify(now) === JSON.stringify(want))).toEqual(want);
    });
  });
});
