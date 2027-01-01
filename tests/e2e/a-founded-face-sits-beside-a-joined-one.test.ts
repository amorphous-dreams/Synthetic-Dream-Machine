/**
 * e2e/a-founded-face-sits-beside-a-joined-one — a device that founded its own hearth takes a second face from another device.
 *
 * The laptop founds "traveller" and sits under it. It then joins "alpha", which the desk founded. Traveller keeps the seat and its own
 * words, alpha lights beside it with everything the desk wrote, and a word left for alpha on the laptop reads on the desk. The desk
 * hears alpha alone: nothing traveller wrote reads there, and no call from the laptop shows traveller's home.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { awaitRendezvous, foundStagedHearth, openStaged, type CliResult, type LarInstance } from "../harness/instance.js";

const DOOR = join(new URL("../..", import.meta.url).pathname, "tools/unlock-test-custody.mjs"), ROUTE = join(new URL("../..", import.meta.url).pathname, "tools/test-custody-route.mjs");
const PAGE = "ha.ka.ba/probe/first-house", LEFT = "alpha:lar:///ha.ka.ba/probe/left", OWN = "lar:///ha.ka.ba/probe/own";
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`;
const tail = (lar: LarInstance): string => lar.bootLog().split("\n").filter((l) => /nexus-join|lit-set|face-life|lar-gate|wear|refus|skipped|joined face/.test(l)).slice(-40).join("\n");
const did = async (lar: LarInstance, ...args: string[]): Promise<string> => {
  const r = await lar.cli(args);
  if (r.code !== 0) throw new Error(`${args.slice(0, 3).join(" ")} answered ${r.code}:\n${said(r).slice(-1500)}\n${tail(lar)}`);
  return said(r);
};

describe.skipIf(process.env["LAR_TARGET"] === "live")("a founded face sits beside a joined one", () => {
  let desk: LarInstance, laptop: LarInstance;
  const stood: LarInstance[] = [];
  const stands = async (tag: string, name: string): Promise<LarInstance> => {
    const lar = await openStaged({ tag, found: async (cli, root) => { await foundStagedHearth(cli, root, name); } });
    stood.push(lar);
    if (!(await awaitRendezvous(lar))) throw new Error(`${tag} served no door:\n${lar.bootLog().slice(-900)}`);
    return lar;
  };

  beforeAll(async () => {
    desk = await stands("sits-desk", "alpha"); laptop = await stands("sits-laptop", "traveller");
    await did(desk, "put", "title=notes:lar:///", "create=true");
    await did(desk, "put", `title=lar://notes/${PAGE}`, "text=written at the desk", "create=true");
    await did(laptop, "put", `title=${OWN}`, "text=the traveller's own", "create=true");
    const file = (name: string): string => join(laptop.root, `fleet-${name}.json`);
    await did(desk, "fleet", "join", "offer", `out=${file("offer")}`);
    await did(laptop, "fleet", "join", "request", file("offer"), `out=${file("request")}`);
    await did(desk, "fleet", "join", "answer", file("request"), `sync-url=ws://127.0.0.1:${desk.port}/ws`, `out=${file("answer")}`);
    await did(laptop, "fleet", "join", "land", file("answer"));
    // The person opens every face their word fits, and keeps the seat they hold.
    const { sendCustodyFrame } = await import(DOOR) as { sendCustodyFrame: (root: string, frame: unknown) => Promise<Record<string, unknown> | null> };
    const { TEST_PASSPHRASE } = await import(ROUTE) as { TEST_PASSPHRASE: string };
    const opened = await sendCustodyFrame(laptop.root, { op: "unlock", credentials: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }], all: true, face: 0 });
    expect(opened, `${JSON.stringify(opened)}\n${tail(laptop)}`).toMatchObject({ op: "unlock", wears: 0, faceReadings: [{ face: 0, reading: "opened" }, { face: 1, reading: "opened" }] });
  });
  afterAll(async () => { for (const lar of stood.reverse()) await lar.stop(); });

  test("the founded face keeps the seat, and the joined one lights beside it with what the desk wrote", async () => {
    await expect.poll(async () => said(await laptop.cli(["get", `title=lar://alpha@notes/${PAGE}`, "json=false"])), { timeout: 180_000, interval: 3_000 }).toContain("written at the desk");
    expect(await did(laptop, "vessel", "roster", "skip-build=true", "json=false")).toContain("wears traveller");
    expect(await did(laptop, "get", `title=${OWN}`, "json=false")).toContain("the traveller's own");
  });

  test("a word left for the joined face on the laptop reads on the desk", async () => {
    await did(laptop, "put", `title=${LEFT}`, "text=left from the road", "create=true");
    await expect.poll(async () => said(await desk.cli(["get", `title=${LEFT}`, "json=false"])), { timeout: 120_000, interval: 3_000 }).toContain("left from the road");
  });

  test("the desk hears the joined face alone", async () => {
    expect(said(await desk.cli(["get", `title=${OWN}`, "json=false"]))).not.toContain("the traveller's own");
    const calls = new Set([...laptop.bootLog().matchAll(/crossing open → \S+ \(home (\S+)…\)/g)].map((m) => m[1]!));
    expect([...calls], tail(laptop)).toHaveLength(1);
    const kept = join(laptop.root, "hearth"), admits = readdirSync(kept, { recursive: true, encoding: "utf8" }).filter((path) => /carriage-admit\/[^/]+\.json$/.test(path));
    expect(new Set(admits.map((path) => (JSON.parse(readFileSync(join(kept, path), "utf8")) as { admit: { nym: string } }).admit.nym)).size).toBe(1);
  });

  test("the person wears the joined face on the laptop, and then their own again", async () => {
    await did(laptop, "wear", "1", "yes=true");
    expect(await did(laptop, "vessel", "roster", "skip-build=true", "json=false")).toContain("wears alpha");
    await expect.poll(async () => said(await laptop.cli(["get", `title=lar://notes/${PAGE}`, "json=false"])), { timeout: 120_000, interval: 3_000 }).toContain("written at the desk");
    await did(laptop, "wear", "0", "yes=true");
    expect(await did(laptop, "get", `title=${OWN}`, "json=false")).toContain("the traveller's own");
  });
});
