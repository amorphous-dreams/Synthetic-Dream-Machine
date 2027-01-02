/**
 * A reader somebody summoned works on while the house gets raised: one ask, one helper, and its stream says it stands until it ends.
 * The raise runs by the shim's own words over the real helper service; a program that waits stands in for the mind.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { standWholeHouse, type WholeHouse } from "../support/whole-house.js";

const comes = async (what: string, ready: () => boolean | Promise<boolean>, alas: () => string): Promise<void> => {
  for (let n = 0; n < 120; n++) { if (await ready()) return; await new Promise((r) => setTimeout(r, 500)); }
  throw new Error(`${what} never came:\n${alas()}`);
};

describe("a helper and a raise", () => {
  let h: WholeHouse, calls: string;
  beforeAll(async () => {
    h = await standWholeHouse();
    calls = join(h.house, "calls"); mkdirSync(calls);
    h.program("claude", `const fs=require("fs"),at=${JSON.stringify(calls)};fs.appendFileSync(at+"/bodies",process.pid+"\\n");`
      + `setInterval(()=>{if(fs.existsSync(at+"/finish")){`
      + `require("child_process").spawnSync("lares",["spirit","ah","heron"],{input:"the far bank holds a lantern"});process.exit(0)}},200);`);
    const up = await h.up();
    expect(up.code, up.err).toBe(0);
    // The page that names which Sprites work in the forge's wiki; the operator's own folders carry theirs.
    for (const words of [["put", "title=lar://forge/ha.ka.ba/lararium/kau/kilo", "create=true", 'fields={"kumu":"kilo","island":"forge","passes":"placement"}', "text=The passes this wiki wakes."],
      ["spirit", "om", "heron", "intent=heron ~ tells travelers what the far bank holds"]]) {
      const said = await h.lares(...words);
      expect(said.code, `${said.out}${said.err}`).toBe(0);
    }
  }, 0);
  afterAll(async () => { await h?.close(); }, 0);

  test("one helper works from the ask to its own end, with a raise between", async () => {
    const bodies = (): string[] => (existsSync(join(calls, "bodies")) ? readFileSync(join(calls, "bodies"), "utf8").trim().split("\n") : []);
    const rooms = (): string[] => { try { return readdirSync(join(h.house, "realms/herm/lanai")).filter((n) => n.startsWith("heron")); } catch { return []; } };
    const stream = async (): Promise<string> => (await h.lares("get", "title=lar://forge/", "filter=[prefix[lar:///ha.ka.ba/shrine/spirit/heron/heron.reads.east]]", "fields=title,breath,refused,why,text", "all=true")).out;
    const seen = (): string => `${h.log("agathodaemon")}\n${h.log("lares").slice(-3000)}`;

    writeFileSync(join(calls, "letter.txt"), "Who holds the far bank?\n");
    const sent = await h.lares("msg", "to=heron/heron.reads.east", "work=read", "model=sonnet", `file=${join(calls, "letter.txt")}`);
    expect(sent.code, `${sent.out}${sent.err}`).toBe(0);
    await comes("the helper", () => bodies().length > 0, () => `${sent.out}${sent.err}\n${seen()}`);
    await comes("its om", async () => /breath=`?om/.test(await stream()), seen);

    const raised = await h.up();
    expect(raised.code, raised.err).toBe(0);
    expect(raised.err).toContain("raise: agathodaemon stands");
    await comes("the new code", () => h.log("agathodaemon").split("stands at").length > 2, seen);
    expect(h.processes().some((p) => p.startsWith(`${bodies()[0]} `)), "the helper lives on").toBe(true);
    expect(await stream(), "its stream still says it stands").toMatch(/breath=`?om/);
    expect(rooms()).toHaveLength(1);

    writeFileSync(join(calls, "finish"), "");
    await comes("its end", async () => /breath=`?hum/.test(await stream()), seen);
    await comes("the empty lanai", () => rooms().length === 0, seen);
    expect(await stream(), "its last words landed").toContain("the far bank holds a lantern");
    expect(bodies(), "one ask wakes one helper").toHaveLength(1);
    expect(h.unknown()).toBe("");

    // A rest waits for no helper and ends none in silence.
    for (const name of ["finish", "bodies"]) rmSync(join(calls, name));
    await h.lares("msg", "to=heron/heron.reads.west", "work=read", "model=sonnet", `file=${join(calls, "letter.txt")}`);
    await comes("the second helper", () => bodies().length > 0, seen);
    expect((await h.lares("rite", "down")).err).toMatch(/stopping the helper service; it cuts off: heron-heron\.reads\.west/);
  }, 0);
});
