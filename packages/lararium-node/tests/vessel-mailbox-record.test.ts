/**
 * vessel-mailbox-record.test — the durable mailbox rests in ONE sealed custody record on this vessel, never in a document: a parked
 * verb survives the mailbox (a fresh one, as a restart builds) and reads back sealed; a drain delivers it and the record lets it
 * go; a failed delivery keeps it parked. Nothing parks while custody stays locked.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { MAILBOX_FILE, makeDurableMailbox, type MailboxVerb } from "../src/vessel-mailbox.js";
import { larIdentityDir } from "../src/vessel-paths.js";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";

let c: SeatedScratchCustody;
beforeEach(async () => { c = await seatScratchCustody("vessel-mailbox-record"); });
afterEach(async () => { await c.drop(); });

const alert: MailboxVerb = { verb: "alert", args: { text: "the-parked-secret" }, requestedBy: "vessel" };

describe("the mailbox record", () => {
  test("RED: a parked verb survives a fresh mailbox, rests sealed, and leaves the record once delivered", async () => {
    await makeDurableMailbox(async () => { throw new Error("cold"); }).park("w1", alert);
    const onDisk = readFileSync(join(larIdentityDir(), MAILBOX_FILE), "utf8");
    expect(onDisk).not.toContain("the-parked-secret");   // sealed: no parked byte reads on disk

    // A restart builds a fresh mailbox over the same record.
    const delivered: Array<[string, MailboxVerb]> = [];
    const after = makeDurableMailbox(async (wikiId, v) => { delivered.push([wikiId, v]); });
    expect((await after.parked()).map((p) => [p.wikiId, p.verb])).toEqual([["w1", "alert"]]);
    await after.drain("w2");
    expect(delivered).toEqual([]);                       // another island's breath delivers nothing of w1's
    await after.drain("w1");
    expect(delivered).toEqual([["w1", alert]]);
    expect(await after.parked()).toEqual([]);            // the delivered verb left the record
  });

  test("RED: a notice said again waits once, in its newest words; another key waits beside it; a word that takes one back takes the waiting one", async () => {
    const box = makeDurableMailbox(async () => {}), says = async () => (await box.parked()).map((p) => p.args["message"]);
    const notice = (message: string, key: string, more = {}): MailboxVerb => ({ verb: "system-alert", args: { message, kind: "disk-ward", key, ...more }, requestedBy: "daemon" });
    for (const words of ["first", "second"]) await box.park("daemon", notice(words, "ab12cd34"));
    await box.park("daemon", notice("another file", "ef56ab78"));
    expect(await says()).toEqual(["second", "another file"]);
    await box.park("daemon", notice("resolved", "ab12cd34", { clear: true }));
    expect(await says()).toEqual(["another file"]);
  });

  test("a failed delivery keeps the verb parked for the next breath", async () => {
    const box = makeDurableMailbox(async () => { throw new Error("island died mid-drain"); });
    await box.park("w1", alert);
    await box.drain("w1");
    expect((await box.parked()).length).toBe(1);
  });

  test("RED: two faces each hold a garden, and one face's note never opens in the other's", async () => {
    let worn = "mara";
    const delivered: string[] = [];
    const box = makeDurableMailbox(async () => { delivered.push(worn); }, () => {}, (wiki) => (wiki === "herm" ? wiki : `${worn}@${wiki}`));
    await box.park("garden", alert);
    await box.park("herm", alert);
    worn = "tide";
    await box.drain("garden");
    expect(delivered).toEqual([]);
    expect((await box.parked()).map((p) => p.wikiId)).toEqual(["mara@garden", "herm"]);
    await box.drain("herm");                             // the vessel's own wiki stands under every face
    expect(delivered).toEqual(["tide"]);
    worn = "mara";
    await box.drain("garden");
    expect(delivered).toEqual(["tide", "mara"]);
    expect(await box.parked()).toEqual([]);
  });

  test("a face that changes while a note goes out leaves the rest waiting for their own face", async () => {
    let worn = "mara";
    const delivered: unknown[] = [];
    const box = makeDurableMailbox(async (_wiki, v) => { delivered.push(v.args["n"]); worn = "tide"; }, () => {}, (wiki) => `${worn}@${wiki}`);
    await box.park("garden", { ...alert, args: { n: 1 } });
    await box.park("garden", { ...alert, args: { n: 2 } });
    await box.drain("garden");
    expect(delivered).toEqual([1]);
    expect((await box.parked()).map((p) => [p.wikiId, p.args["n"]])).toEqual([["mara@garden", 2]]);
  });

  test("CONTROL: nothing rests in a control document — the record is a custody file", async () => {
    await makeDurableMailbox(async () => {}).park("w1", alert);
    expect(existsSync(join(larIdentityDir(), MAILBOX_FILE))).toBe(true);
  });
});
