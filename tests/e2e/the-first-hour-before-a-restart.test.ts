/**
 * e2e/the-first-hour-before-a-restart — FOUNDING DAY ON TWO DEVICES, AND NOBODY RESTARTS THE HOUSE.
 *
 * A person founds a house and uses it at once: their second device joins, they write on each and read on the other, change one page
 * from both sides, make a realm, take a page down, lock the house and open it again. A fault that heals at the first restart shows
 * here alone, so the founding house keeps one process until the last story.
 *
 *   FH1  a page written on either device reads on the other
 *   FH2  one page, changed on each device in turn, reads the newest words on both
 *   FH3  a realm made on the first device opens on the second by its word, and the second writes there
 *   FH4  a page taken down on one device leaves the other
 *   FH5  the house locks and opens four times: each time it reads what the other device wrote meanwhile, and the other reads its next page
 *   FH6  a second face of the house reads none of it, and keeps a page of its own
 *   FH7  the face takes a new name after that lock, and moves no words
 *   FH8  the second device rests and wakes while the house stands: it hears what it missed and the new name, and the house hears it
 *   FH9  both devices restart, and every page and the new name read as they stood
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { openStaged, openStagedJoinee, type LarInstance, type StagedJoinee } from "../harness/instance.js";
import { unlockTestCustody } from "../harness/test-door.js";

const live = process.env["LAR_TARGET"] === "live";
let pair: StagedJoinee | null = null;
let A: LarInstance, B: LarInstance;
const again: LarInstance[] = [];

const at = (word: string): string => `lar:///ha.ka.ba/first-hour/${word}`;
const ask = async (lar: LarInstance, title: string): Promise<{ readonly text: string | null; readonly base: string; readonly said: string }> => {
  const got = await lar.cli(["get", `title=${title}`, "aperture=arc", "json=true"]);
  const held = (got.json?.["data"] as { tiddler?: { base?: string; fields?: { text?: string } } } | undefined)?.tiddler;
  return { text: got.code === 0 ? held?.fields?.text ?? null : null, base: held?.base ?? "", said: `${got.stdout}${got.stderr}`.slice(-500) };
};
/** Write a page: a fresh one, or the next words over the ones this device holds. */
const write = async (lar: LarInstance, title: string, text: string): Promise<void> => {
  const held = await ask(lar, title);
  const said = await lar.cli(["put", `title=${title}`, `text=${text}`, ...(held.text === null ? ["create=true"] : [`base=${held.base}`]), "json=true"]);
  expect(said.code, `${title}: ${said.stdout.slice(-500)}${said.stderr.slice(-500)}`).toBe(0);
};
/** The page's words once they read as `want` (null: no page), else what this device last answered. */
const comesTo = async (lar: LarInstance, title: string, want: string | null, boundMs = 60_000): Promise<string | null> => {
  const end = performance.now() + boundMs;
  for (;;) {
    const got = await ask(lar, title);
    if (got.text === want) return want;
    if (performance.now() > end) return got.text ?? got.said;
    await new Promise((go) => setTimeout(go, 500));
  }
};
/** The names this device's own labels give its faces, once one reads as `want`. A device that joined holds no face's root, so `persona list` names none there. */
const calls = async (lar: LarInstance, want: string, boundMs = 60_000): Promise<string> => {
  const end = performance.now() + boundMs, labels = join(lar.root, "config", "face-labels");
  for (;;) {
    const names = readdirSync(labels).map((file) => (JSON.parse(readFileSync(join(labels, file), "utf8")) as { petname: string }).petname);
    if (names.includes(want)) return want;
    if (performance.now() > end) return names.join(", ");
    await new Promise((go) => setTimeout(go, 500));
  }
};
const wear = async (lar: LarInstance, face: number): Promise<void> => { const said = await lar.cli(["wear", String(face)]); expect(said.code, said.stderr.slice(-500)).toBe(0); };

/** Every page this hour leaves standing, and its words. */
const STANDS = new Map<string, string>();

describe.skipIf(live)("the first hour, before any restart", () => {
  beforeAll(async () => {
    pair = await openStagedJoinee({ tag: "first-hour", dial: "pin", facesA: ["robin"] });
    if (!pair.B) throw new Error(`the second device never stood: ${pair.joinGate ?? ""}`);
    A = pair.A; B = pair.B;
  });
  afterAll(async () => { for (const lar of again) await lar.stopDaemonOnly(); await pair?.stop(); });

  test("FH1: a page written on either device reads on the other", async () => {
    await write(A, at("from-the-first"), "written on the first device");
    await write(B, at("from-the-second"), "written on the second device");
    expect(await comesTo(B, at("from-the-first"), "written on the first device")).toBe("written on the first device");
    expect(await comesTo(A, at("from-the-second"), "written on the second device")).toBe("written on the second device");
    STANDS.set(at("from-the-first"), "written on the first device").set(at("from-the-second"), "written on the second device");
  });

  test("FH2: one page changed on each device in turn reads the newest words on both", async () => {
    for (const [lar, other, words] of [[A, B, "one"], [B, A, "one, two"], [A, B, "one, two, three"]] as const) {
      await write(lar, at("counted"), words);
      expect(await comesTo(other, at("counted"), words), `after "${words}"`).toBe(words);
    }
    STANDS.set(at("counted"), "one, two, three");
  });

  test("FH3: a realm made on the first device opens on the second by its word", async () => {
    const made = await A.cli(["put", "title=kitchen:lar:///", "create=true", "json=true"]);
    expect(made.code, made.stderr.slice(-500)).toBe(0);
    await write(A, "lar://kitchen/ha.ka.ba/bread", "rye");
    expect(await comesTo(B, "lar://kitchen/ha.ka.ba/bread", "rye")).toBe("rye");
    await write(B, "lar://kitchen/ha.ka.ba/soup", "leek");
    expect(await comesTo(A, "lar://kitchen/ha.ka.ba/soup", "leek")).toBe("leek");
    STANDS.set("lar://kitchen/ha.ka.ba/bread", "rye").set("lar://kitchen/ha.ka.ba/soup", "leek");
  });

  test("FH4: a page taken down on one device leaves the other", async () => {
    await write(A, at("short-lived"), "soon gone");
    expect(await comesTo(B, at("short-lived"), "soon gone")).toBe("soon gone");
    const gone = await B.cli(["delete", `title=${at("short-lived")}`, "json=true"]);
    expect(gone.code, gone.stderr.slice(-500)).toBe(0);
    expect(await comesTo(A, at("short-lived"), null)).toBeNull();
  });

  test("FH5: each time the house locks and opens, it hears what the other device wrote meanwhile", async () => {
    // The other device calls on its own pace, so each round holds the lock a different while: one of its calls lands as the faces wake.
    for (const [round, heldMs] of [0, 1_400, 2_900, 5_200].entries()) {
      const meanwhile = at(`while-locked-${round}`), after = at(`after-the-lock-${round}`);
      expect(unlockTestCustody(A.root, "lock").code).toBe(0);
      await write(B, meanwhile, `written in lock ${round}`);
      expect((await ask(A, meanwhile)).text, "a locked house reads nothing out").toBeNull();
      await new Promise((go) => setTimeout(go, heldMs));
      const mark = A.bootLog().length;
      expect(unlockTestCustody(A.root).code).toBe(0);
      const gate = (): string => A.bootLog().slice(mark).split("\n").filter((line) => line.startsWith("[lar-gate]")).join("\n");
      expect(await comesTo(A, meanwhile, `written in lock ${round}`, 120_000), `round ${round}: ${gate()}`).toBe(`written in lock ${round}`);
      await write(A, after, `written past lock ${round}`);
      expect(await comesTo(B, after, `written past lock ${round}`), `round ${round}: ${gate()}`).toBe(`written past lock ${round}`);
      STANDS.set(meanwhile, `written in lock ${round}`).set(after, `written past lock ${round}`);
    }
  });

  test("FH6: a second face of the house reads none of it, and keeps a page of its own", async () => {
    await wear(A, 1);
    for (const word of ["from-the-first", "from-the-second", "counted", "while-locked-0"]) expect((await ask(A, at(word))).text, word).toBeNull();
    await write(A, at("counted"), "robin counts sheep");
    await wear(A, 0);
    expect(await comesTo(A, at("counted"), "one, two, three")).toBe("one, two, three");
    expect((await ask(B, at("counted"))).text, "and the second device hears nothing of robin's").toBe("one, two, three");
  });

  test("FH7: the face takes a new name after that lock, and moves no words", async () => {
    const named = await A.cli(["persona", "new", "0", "name=alder", "json=true"]);
    expect(named.code, `${named.stdout.slice(-500)}${named.stderr.slice(-800)}`).toBe(0);
    expect(await calls(A, "alder"), "the device that gave the name").toBe("alder");
    expect(await comesTo(A, at("counted"), "one, two, three"), "a new name moves no words").toBe("one, two, three");
  });

  test("FH8: the second device rests a while and wakes, and hears what the house wrote meanwhile", async () => {
    await B.stopDaemonOnly();
    await write(A, at("while-away"), "written while the second device rested");
    B = await openStaged({ tag: "first-hour-away", root: B.root, port: B.port, found: async () => {} });
    again.push(B);
    expect(await comesTo(B, at("while-away"), "written while the second device rested")).toBe("written while the second device rested");
    expect(await calls(B, "alder"), "a device writes a face's new name as that face lights").toBe("alder");
    await write(B, at("back-home"), "written once it woke");
    expect(await comesTo(A, at("back-home"), "written once it woke")).toBe("written once it woke");
    STANDS.set(at("while-away"), "written while the second device rested").set(at("back-home"), "written once it woke");
  });

  test("FH9: both devices restart, and every page and the new name read as they stood", async () => {
    const woken: LarInstance[] = [];
    for (const lar of [A, B]) {
      await lar.stopDaemonOnly();
      woken.push(await openStaged({ tag: "first-hour-again", root: lar.root, port: lar.port, found: async () => {} }));
      again.push(woken.at(-1)!);
    }
    for (const lar of woken) for (const [title, words] of STANDS) expect(await comesTo(lar, title, words), `${title} on port ${lar.port}`).toBe(words);
    expect((await ask(woken[0]!, at("short-lived"))).text).toBeNull();
    for (const lar of woken) expect(await calls(lar, "alder")).toBe("alder");
    await write(woken[0]!, at("next-day"), "the next morning");
    expect(await comesTo(woken[1]!, at("next-day"), "the next morning")).toBe("the next morning");
  });
});
