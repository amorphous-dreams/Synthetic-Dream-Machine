/**
 * ONE WORD RESTS THE HOUSE, ONE WORD WAKES IT. A person who wants to shut the machine types `lares rite down`, whatever the house
 * holds: two lit faces with a wiki each, a word typed as it closes, a watch still listening, a letter held for a hand. Every process
 * ends, no word falls, and the last line says what still waits. `lares rite hoala` then gives back the same hat, wikis and words.
 * Every process here is real; docker alone is a stand-in (`whole-house.ts` names what it cannot show).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { listOutbox, writeEntry } from "../../../lares-cli/dist/src/outbox.js";
import { standWholeHouse, type Line, type Said, type WholeHouse } from "../support/whole-house.js";

/** The event itself ends this wait; the pace only looks again. */
const comes = async (come: () => boolean): Promise<void> => { while (!come()) await new Promise((r) => setTimeout(r, 50)); };

describe("one word rests a whole house and one word wakes it", () => {
  let h: WholeHouse, outbox: string;
  const ok = async (said: Promise<Said>, what: string): Promise<Said> => { const s = await said; expect(s.code, `${what}\n${s.out}\n${s.err}`).toBe(0); return s; };
  const read = async (title: string): Promise<string> => (await h.lares("get", `title=${title}`)).out;
  const down = (): Promise<Said> => ok(h.lares("rite", "down"), "rite down");
  const wake = (): Promise<Said> => ok(h.lares("rite", "hoala"), "rite hoala");
  /** The line a process belongs to: each typed line leads a group of its own, and whatever it starts stays in it. Null once it ended. */
  const lineOf = (pid: string): number | null => { try { return Number(readFileSync(`/proc/${pid}/stat`, "utf8").split(") ").at(-1)!.split(" ")[2]); } catch { return null; } };
  /** What lives of this house beside the lines a person still holds open, each with the helper it starts to ask the house again. */
  const alive = (...held: Line[]): string[] => h.processes().filter((p) => { const line = lineOf(p.split(" ")[0]!); return line !== null && !held.some((l) => l.child.pid === line); });

  beforeAll(async () => {
    h = await standWholeHouse(); outbox = join(h.house, "run", "outbox");
    await ok(h.up(), "up");
    await ok(h.lares("put", "title=garden:lar:///", "create=true"), "garden");
    await ok(h.lares("put", "title=lar://garden/#Rose", "text=ana's rose"), "rose");
    await ok(h.lares("wear", "1", "yes=true"), "wear 1");
    await ok(h.lares("put", "title=orchard:lar:///", "create=true"), "orchard");
    await ok(h.lares("put", "title=lar://orchard/#Pear", "text=ben's pear"), "pear");
    await ok(h.lares("put", "title=Home", "text=ben's own page"), "home");
  }, 0);
  afterAll(async () => { await h?.close(); }, 0);

  /** Letters of a person that still wait to land. */
  const letters = (): string[] => listOutbox(outbox).filter((e) => e.held === undefined && !JSON.stringify(e.intent).includes("$:/status/lares/")).map((e) => e.id);
  const porch = (): string[] => h.processes().filter((p) => p.endsWith("raise-keeper.mjs"));

  test("it rests over a word typed as it closes, a watch that listens and a held letter, and says what waits", async () => {
    expect(porch(), "the raise keeper stands beside the raise").toHaveLength(1);
    writeEntry(outbox, { id: "a-held-letter", hand: "cli", requestId: "outbox-held", count: 1, why: "a person sent it", held: "conflict: nothing landed", intent: { kind: "call", verb: "call", args: { verb: "put", params: { title: "Held", text: "held words" } } } });
    // A turn at the glass never passes the terminal's own memory of the hat, so that memory names another face than the one worn.
    writeFileSync(join(h.house, "config", "last-worn-face"), "0\n");
    const watch = h.type(["watch", "filter=[prefix[Bell]]"]);
    // A watch hears what moves once it listens, and says nothing as it begins: ring until it hears.
    let heard = false; const first = watch.until("Bell").then(() => { heard = true; });
    for (let n = 1; !heard; n++) await ok(h.lares("put", "title=Bell One", `text=ring ${n}`), "ring");
    await first;
    const early = h.type(["put", "title=lar://orchard/#Early", "text=typed before the word"]);
    const word = h.type(["rite", "down"]);
    await word.until("closing the vessel");
    const late = h.type(["put", "title=lar://orchard/#Late", "text=typed as it closes"]);
    await word.until("stopping the forge");
    await h.lares("put", "title=lar://orchard/#Last", "text=typed in the dark");
    const said = await word.said;
    await early.said; await late.said;
    expect(said.code).toBe(0);
    expect(alive(watch)).toEqual([]);
    expect(said.err).toMatch(/the whole house rests; safe to shut down\s*$/);
    expect(said.err, "the line that listened").toContain("1 listening call got cut off");
    expect(said.err, "the letter for a hand").toContain(`1 letter the house refused waits for your hand in ${outbox}`);
    // The letter typed in the dark may come after the last line; the same word says it, and touches nothing.
    const again = await down();
    expect(again.err).toContain("the house already rests");
    expect(letters().length).toBeGreaterThan(0);
    expect(again.err).toMatch(new RegExp(`${letters().length} letters? still waits? to land, kept in ${outbox}`));

    const woke = await wake();
    expect(woke.out).toContain("stood the raise keeper");
    expect(porch()).toHaveLength(1);
    expect((await h.lares("vessel", "census", "json=true")).out.replace(/\s/g, ""), "the hat it slept in").toMatch(/"worn":1\b/);
    await comes(() => letters().length === 0);
    for (const [title, text] of [["lar://orchard/#Early", "typed before the word"], ["lar://orchard/#Late", "typed as it closes"], ["lar://orchard/#Last", "typed in the dark"], ["lar://orchard/#Pear", "ben's pear"], ["Home", "ben's own page"]] as const) expect(await read(title), title).toContain(text);
    await watch.until("taking the ask up again");
    await ok(h.lares("put", "title=BellTwo", "text=rung"), "bell");
    // A watch says how many its filter names, never which: the second bell makes two.
    await watch.until("total=`2`");
    process.kill(-watch.child.pid!, "SIGINT"); await watch.said;
    // The house's own note of its last rest may still ride; a letter it holds back for a hand never leaves by itself.
    expect(listOutbox(outbox).filter((e) => e.held !== undefined).map((e) => [e.id, e.held])).toEqual([["a-held-letter", "conflict: nothing landed"]]);
    expect(letters()).toEqual([]);
    await ok(h.lares("wear", "0", "yes=true"), "wear 0");
    expect(await read("lar://garden/#Rose")).toContain("ana's rose");
  }, 0);

  test.each([
    ["as it stops the raise keeper", "stopping the raise keeper"],
    ["as it closes the vessel", "closing the vessel"],
    ["while the vessel shuts", null],
    ["as it stops the forge", "stopping the forge"],
    ["at the key keeper", "stopping the key keeper"],
  ] as const)("a rite cut short %s goes on by the same word", async (when, line) => {
    const mark = `Cut ${when}`;
    await ok(h.lares("put", `title=lar://garden/#${mark}`, `text=before the cut ${when}`), "put");
    const word = h.type(["rite", "down"]);
    if (line === null) { await word.until("closing the vessel"); await comes(() => h.log("lares").includes("graceful shutdown")); }
    else await word.until(line);
    process.kill(-word.child.pid!, "SIGKILL");
    await word.said;
    const said = await h.lares("rite", "down");
    expect(said.err).toMatch(/the whole house rests; safe to shut down\s*$|the house already rests\s*$/);
    expect(said.code).toBe(0);
    expect(h.processes()).toEqual([]);
    await wake();
    expect(await read(`lar://garden/#${mark}`)).toContain(`before the cut ${when}`);
  }, 0);

  test("the stand-in answered every call the shim made", () => { expect(h.unknown()).toBe(""); });
});
