/**
 * e2e/two-people-four-devices-one-garden — Ana and Ben each use two devices, and one shared garden reads whole on all of them.
 *
 * The desk founds with both people. Ana's tablet joins Ana, and Ben's tablet joins Ben. Ana makes a garden and a diary on the desk and
 * shares the garden with Ben. Each person then writes on each of their devices, and nobody types an address anywhere.
 *
 *   CONTROL  Ana's own tablet reads the garden she made on the desk
 *   RED      Ben's tablet reads the garden, though the share landed on the desk alone
 *   RED      Ana shares a meadow before its first word, and Ben writes that word at his own tablet
 *   RED      a page written at each of the four seats reads at all four
 *   RED      the diary reads at Ana's two seats and at neither of Ben's
 *
 * `wiki share` takes a person's hand, which the forge container cannot attest, so the share's leg runs where a terminal proves one.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { joinAnotherDevice, openStaged, foundStagedHearth, stagedTarget, awaitRendezvous, type CliResult, type LarInstance } from "../harness/instance.js";
import { crossingOpens } from "../harness/crossing.js";

const MEET_MS = 120_000, GARDEN = "a garden for two";
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();

describe.skipIf(!stagedTarget)("two people, four devices, one garden", () => {
  const up: LarInstance[] = [];
  let desk: LarInstance, anas: LarInstance, bens: LarInstance;
  const did = async (lar: LarInstance, ...args: string[]): Promise<CliResult> => {
    const r = await lar.cli(args);
    expect(r.code, `${args.join(" ")}: ${said(r).slice(-900)}`).toBe(0);
    return r;
  };
  /** The four seats: who sits at which device. The desk turns to the person first; a tablet holds one person. */
  const SEATS = [["Ana at the desk", () => desk, "0"], ["Ben at the desk", () => desk, "1"], ["Ana at her tablet", () => anas, null], ["Ben at his tablet", () => bens, null]] as const;
  const sit = async ([, at, face]: (typeof SEATS)[number]): Promise<LarInstance> => { const lar = at(); if (face !== null) await did(lar, "wear", face); return lar; };
  /** What one seat reads of a page, or null where nothing answers. */
  const reads = async (seat: (typeof SEATS)[number], wiki: string, page: string): Promise<string | null> => {
    const r = await (await sit(seat)).cli(["get", `title=lar://${wiki}/#${page}`, "mu=!0", "json=true"]);
    return r.code === 0 ? said(r) : null;
  };
  /** Read until the words stand or the deadline passes: two devices hear each other when the crossing carries them. */
  const meets = async (seat: (typeof SEATS)[number], wiki: string, page: string, words: string): Promise<boolean> => {
    const deadline = performance.now() + MEET_MS;
    for (;;) {
      if ((await reads(seat, wiki, page))?.includes(words)) return true;
      if (performance.now() > deadline) return false;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  };

  beforeAll(async () => {
    desk = await openStaged({ tag: "four-desk", found: (cli, root) => foundStagedHearth(cli, root, "ana", ["ben"]).then(() => undefined) });
    up.push(desk);
    if (!(await awaitRendezvous(desk))) throw new Error(`the desk served no door:\n${desk.bootLog().slice(-900)}`);
    anas = await joinAnotherDevice(desk, "four-ana"); up.push(anas);
    await crossingOpens(anas);
    await did(desk, "wear", "1");
    bens = await joinAnotherDevice(desk, "four-ben"); up.push(bens);
    await crossingOpens(bens);
    await did(desk, "wear", "0");
  });
  afterAll(async () => { for (const lar of up.reverse()) await lar.stop(); });

  test("CONTROL: Ana's tablet reads the garden and the diary she made on the desk", async () => {
    for (const wiki of ["garden", "diary"]) {
      await did(desk, "put", `title=${wiki}:lar:///`, "create=true");
      await did(desk, "put", `title=lar://${wiki}/#Seed`, `text=ana plants in the ${wiki}`, "create=true");
      expect(await meets(SEATS[2], wiki, "Seed", `ana plants in the ${wiki}`), `her tablet reads the ${wiki}`).toBe(true);
    }
  });

  test("RED: the share lands on the desk alone, and Ben's tablet reads the garden", async () => {
    await did(desk, "wiki", "share", "garden", "write=ben", `handle=${GARDEN}`);
    await did(desk, "wiki", "share", "diary", "write=");
    for (const seat of [SEATS[1], SEATS[3]]) expect(await meets(seat, "a-garden-for-two", "Seed", "ana plants in the garden"), seat[0]).toBe(true);
  });

  test("RED: Ana shares a meadow nobody wrote in, and Ben writes its first word at his own tablet", async () => {
    await did(desk, "wear", "0");
    await did(desk, "put", "title=meadow:lar:///", "create=true");
    await did(desk, "wiki", "share", "meadow", "write=ben", "handle=a meadow for two");
    // A guest begins no layer of its maker's, so his tablet waits for hers; no seat opens the wiki on the way.
    const deadline = performance.now() + MEET_MS, first = ["put", "title=lar://a-meadow-for-two/#First", "text=ben sows clover", "create=true"];
    let sown = await bens.cli(first);
    while (sown.code !== 0 && performance.now() < deadline) { await new Promise((resolve) => setTimeout(resolve, 1000)); sown = await bens.cli(first); }
    expect(sown.code, `his tablet writes the first word: ${said(sown).slice(-600)}`).toBe(0);
    for (const seat of [SEATS[0], SEATS[2]]) expect(await meets(seat, "meadow", "First", "ben sows clover"), `${seat[0]} reads it`).toBe(true);
  });

  test("RED: a page written at each seat reads at all four", async () => {
    const called = (seat: (typeof SEATS)[number]): string => seat[0].startsWith("Ana") ? "garden" : "a-garden-for-two";
    for (const [n, seat] of SEATS.entries()) await did(await sit(seat), "put", `title=lar://${called(seat)}/#Bed${n}`, `text=${seat[0]} digs`, "create=true");
    for (const reader of SEATS) for (const [n, writer] of SEATS.entries())
      expect(await meets(reader, called(reader), `Bed${n}`, `${writer[0]} digs`), `${reader[0]} reads what ${writer[0]} wrote`).toBe(true);
  });

  test("RED: the diary stays Ana's, on every device", async () => {
    for (const seat of [SEATS[0], SEATS[2]]) expect(await reads(seat, "diary", "Seed"), seat[0]).toContain("ana plants in the diary");
    for (const seat of [SEATS[1], SEATS[3]]) expect(await reads(seat, "diary", "Seed") ?? "", seat[0]).not.toContain("ana plants in the diary");
  });

  test("RED: the desk sends Ben away: Ana's words still cross to her tablet, and neither of Ben's seats reads a word written after", async () => {
    await did(desk, "wear", "0");
    await did(desk, "wiki", "share", "garden", "write-remove=ben", "read-remove=ben");
    await did(desk, "put", "title=lar://garden/#After", "text=ana digs alone", "create=true");
    expect(await meets(SEATS[2], "garden", "After", "ana digs alone"), "her tablet hears the word written after").toBe(true);
    for (const seat of [SEATS[1], SEATS[3]]) expect(await reads(seat, "a-garden-for-two", "After") ?? "", seat[0]).not.toContain("ana digs alone");
    // CONTROL: what her tablet writes after reaches the desk, so the lock still opens for both of hers.
    await did(await sit(SEATS[2]), "put", "title=lar://garden/#AfterToo", "text=ana digs at her tablet", "create=true");
    expect(await meets(SEATS[0], "garden", "AfterToo", "ana digs at her tablet")).toBe(true);
    // Both of Ben's seats read both words once her two seats hold them, so the first word had the longer time to reach him.
    for (const seat of [SEATS[1], SEATS[3]]) for (const [page, words] of [["After", "ana digs alone"], ["AfterToo", "ana digs at her tablet"]] as const)
      expect(await reads(seat, "a-garden-for-two", page) ?? "", `${seat[0]} reads ${page}`).not.toContain(words);
  });
});
