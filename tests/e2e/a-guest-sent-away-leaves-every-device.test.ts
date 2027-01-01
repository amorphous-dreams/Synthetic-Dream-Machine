/**
 * e2e/a-guest-sent-away-leaves-every-device — Ana keeps a desk and a tablet, and each holds her own face and Ben's.
 *
 *   CONTROL  Ana shares her garden at both devices, and Ben reads it at both
 *   RED      Ana sends Ben away at the tablet alone: the desk ends the seat it gave as it hears, and nobody asks for a card
 *   RED      the desk lands its shares once more, its own line naming Ben still, and he stays away
 *   RED      Ana lets him in again at the desk, and he reads what she wrote since
 *
 * `wiki share` takes a person's hand, so this runs where one gets proved.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { join } from "node:path";
import { joinAnotherDevice, openStaged, foundStagedHearth, stagedTarget, awaitRendezvous, type CliResult, type LarInstance } from "../harness/instance.js";
import { crossingOpens } from "../harness/crossing.js";

const DOOR = join(new URL("../..", import.meta.url).pathname, "tools/unlock-test-custody.mjs"), ROUTE = join(new URL("../..", import.meta.url).pathname, "tools/test-custody-route.mjs");
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();

describe.skipIf(!stagedTarget)("a guest sent away at one device leaves every device", () => {
  const up: LarInstance[] = [];
  let desk: LarInstance, tablet: LarInstance;
  const did = async (lar: LarInstance, ...args: string[]): Promise<string> => { const r = await lar.cli(args); expect(r.code, `${args.join(" ")}: ${said(r).slice(-1400)}`).toBe(0); return said(r); };
  const bensView = async (lar: LarInstance, page: string): Promise<string> => { await did(lar, "wear", "1"); const r = await lar.cli(["get", `title=lar://plot/#${page}`, "mu=!0", "json=true"]); await did(lar, "wear", "0"); return said(r); };
  /** Look until the words say so. Two devices hear each other when the crossing carries them; the run's own bound ends a wait nobody answers. */
  const until = async (what: string, look: () => Promise<string>, settled: (text: string) => boolean): Promise<string> => {
    for (let text = "";;) { text = await look(); if (settled(text)) return text; console.log(`still waiting: ${what}: ${text.slice(-240)}`); await new Promise((next) => setImmediate(next)); }
  };

  beforeAll(async () => {
    desk = await openStaged({ tag: "away-desk", found: (cli, root) => foundStagedHearth(cli, root, "ana", ["ben"]).then(() => undefined) });
    up.push(desk);
    if (!(await awaitRendezvous(desk))) throw new Error(`the desk served no door:\n${desk.bootLog().slice(-900)}`);
    tablet = await joinAnotherDevice(desk, "away-tablet"); up.push(tablet);
    await crossingOpens(tablet);
    // Ben's face joins the same tablet, by the same four papers.
    const file = (name: string): string => join(tablet.root, `ben-${name}.json`);
    await did(desk, "wear", "1");
    await did(desk, "fleet", "join", "offer", `out=${file("offer")}`);
    await did(tablet, "fleet", "join", "request", file("offer"), `out=${file("request")}`);
    await did(desk, "fleet", "join", "answer", file("request"), `sync-url=ws://127.0.0.1:${desk.port}/ws`, `out=${file("answer")}`);
    await did(tablet, "fleet", "join", "land", file("answer"));
    await did(desk, "wear", "0");
    const { sendCustodyFrame } = await import(DOOR) as { sendCustodyFrame: (root: string, frame: unknown) => Promise<Record<string, unknown> | null> };
    const { TEST_PASSPHRASE } = await import(ROUTE) as { TEST_PASSPHRASE: string };
    const opened = await sendCustodyFrame(tablet.root, { op: "unlock", credentials: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }], all: true, face: 0 });
    expect(opened, JSON.stringify(opened)).toMatchObject({ op: "unlock", wears: 0, faceReadings: [{ face: 0, reading: "opened" }, { face: 1, reading: "opened" }] });
  });
  afterAll(async () => { for (const lar of up.reverse()) await lar.stop(); });

  test("CONTROL: Ana shares her garden at both devices, and Ben reads it at both", async () => {
    await did(desk, "put", "title=garden:lar:///", "create=true");
    await did(desk, "put", "title=lar://garden/#Seed", "text=ana plants a seed", "create=true");
    await until("the garden reaches the tablet", async () => said(await tablet.cli(["get", "title=lar://garden/#Seed", "mu=!0", "json=true"])), (text) => text.includes("ana plants a seed"));
    // The tablet joined Ben's face and heard no pet name for him, so he goes by his number there.
    await did(desk, "wiki", "share", "garden", "read=ben", "handle=plot"); await did(tablet, "wiki", "share", "garden", "read=h1", "handle=plot");
    for (const lar of [desk, tablet]) await until("Ben reads the seed", () => bensView(lar, "Seed"), (text) => text.includes("ana plants a seed"));
  });

  test("RED: sent away at the tablet alone, he leaves the desk as it hears, and no card gets asked for", async () => {
    const line = await tablet.cli(["wiki", "share", "garden", "read-remove=h1"]);
    expect(said(line)).not.toMatch(/On that device, run/);
    await did(desk, "put", "title=lar://garden/#After", "text=ana digs alone", "create=true");
    await until("the desk says another device ended his seat", () => did(desk, "wiki", "share", "garden", "write="), (text) => text.includes("another device ended"));
    for (const lar of [desk, tablet]) expect(await bensView(lar, "After")).not.toContain("ana digs alone");
  });

  test("RED: let in again at the desk, he reads what she wrote since", async () => {
    await did(desk, "wiki", "share", "garden", "read=ben");
    await until("Ben reads the page she wrote alone", () => bensView(desk, "After"), (text) => text.includes("ana digs alone"));
  });
});
