/**
 * The receipt capability covers the hands a confirm leaves marked: the story list the navigator rewrites in the same dispatch
 * as the save leaves with the act and rests beside it, so a reload that follows reads the story the person left
 * (dreamdom#/what-a-sink-keeps). Without a receipt capability the idle drain writes the story list.
 */
import { describe, expect, test } from "vitest";
import { makeReceiptCapability } from "../src/receipt.js";
import { wikiSkip, skipNote } from "./test-wiki.js";
import { afterDispatch, ManualBoundary, openDraft, personalBag, remote, saveSequence, shoreRig, turns, typeInto, workingBag, type Rig } from "./wiki-shore-rig.js";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { FACE_STORY_TITLE } from "@lararium/mesh/face-story";

// The face layout's story list rides the personal layer; TW5's own $:/StoryList rests local in temp
// (lar:///story.layouts.two/each-river-its-titles).
const STORY = FACE_STORY_TITLE;

test("a required durable acknowledgement with no receipt capability refuses by name and keeps the title owed", async () => {
  const r = await shoreRig();
  await r.adaptor.armSeedCheckpoint();
  const title = "lar:///t/receipt/refusal";
  r.adaptor.receiptRequired = true;
  try {
    await expect(r.adaptor.saveTiddler({ fields: { title, text: "first" } } as never)).rejects
      .toThrow(/ReceiptCapabilityUnavailable: required durable acknowledgement has no receipt capability/);
    expect(r.adaptor.pendingTitles()).toContain(title);
  } finally {
    r.adaptor.receiptRequired = false;
    await r.adaptor.boundary();
    await r.stop();
  }
});

async function standing(r: Rig, title: string): Promise<void> {
  await r.working.put({ tiddler: { title, text: "landed" } } as LarTiddlerRecord, remote);
  await turns();
  await r.adaptor.armSeedCheckpoint();
  await r.adaptor.landingIdle();
}

describe.skipIf(wikiSkip)(`the receipt capability covers the hands a confirm leaves marked${skipNote}`, () => {
  test("RED: a confirm that rewrites the story list asks a receipt for the personal bag beside the working bag — CONTROL: with no receipt capability the idle drain writes the story list", async () => {
    for (const withReceipt of [true, false]) {
      const boundary = new ManualBoundary();
      const r = await shoreRig({ boundary, upperSlots: true });
      const asks: string[] = [];
      if (withReceipt) {
        r.adaptor.caps = { receipt: makeReceiptCapability({ handles: () => new Map(Object.entries(r.handles)), flush: async (ids) => { asks.push(...ids); } }) };
      }
      const x = `lar:///t/hands/${withReceipt}`;
      await standing(r, x);
      const d = openDraft(r, x, "hand value");
      typeInto(r, d, "hand value");
      await afterDispatch();
      boundary.fire();
      await turns(16);
      asks.length = 0;
      const mark = r.calls.length;
      saveSequence(r, d);
      r.wiki.addTiddler(new r.Tiddler({ title: STORY, list: [x] }));
      await afterDispatch();
      const personalOf = () => r.calls.slice(mark).filter((c) => c.bag === personalBag && c.puts.includes(STORY));
      await turns(24);
      if (withReceipt) {
        expect(asks.includes(r.handles[workingBag]!.documentId), "the target asks for durable acknowledgement").toBe(true);
        await turns(24);
        expect(personalOf(), "the story list reaches the personal bag").toHaveLength(1);
        expect(asks.includes(r.handles[personalBag]!.documentId), "the personal bag receives a receipt request").toBe(true);
        r.adaptor.caps.receipt!.close();
      } else {
        expect(personalOf(), "CONTROL: with no receipt capability the idle drain writes the story list").toHaveLength(1);
        expect(asks, "no receipt capability asks nothing").toHaveLength(0);
      }
      await r.stop();
    }
  });
});

describe.skipIf(wikiSkip)(`receipt stand-down reports an owed title${skipNote}`, () => {
  test("teardown submits two independent owed hands before either receipt answers", async () => {
    const r = await shoreRig({ boundary: new ManualBoundary() });
    const titles = ["lar:///test.receipt.submit/first", "lar:///test.receipt.submit/second"];
    await r.adaptor.armSeedCheckpoint();
    let asks = 0;
    const answer = Promise.withResolvers<void>();
    const receipt = makeReceiptCapability({ handles: () => new Map(Object.entries(r.handles)), flush: () => { asks++; return answer.promise; } });
    r.adaptor.caps = { receipt };
    r.adaptor.receiptRequired = true;
    try {
      for (const title of titles) r.wiki.addTiddler(new r.Tiddler({ title, text: title }));
      await afterDispatch();
      const stopping = r.adaptor.stop();
      try {
        await turns(64);
        expect(asks, "both asks leave before either answer").toBe(2);
        answer.resolve();
        await stopping;
        for (const title of titles) {
          expect(r.wiki.getTiddler(`$:/temp/lares/alert/unsaved/${title}`)).toBeUndefined();
        }
      } finally { receipt.close(); await stopping; }
    } finally {
      receipt.close();
      r.unbridge();
      await r.repo.shutdown();
    }
  });

  test("a title whose vessel leaves during teardown remains named as unsaved", async () => {
    const r = await shoreRig({ boundary: new ManualBoundary() });
    const title = "lar:///test.receipt.stand-down/owed";
    await r.adaptor.armSeedCheckpoint();
    let asked!: () => void;
    const request = new Promise<void>((resolve) => { asked = resolve; });
    const gone = Promise.withResolvers<void>();
    const receipt = makeReceiptCapability({ handles: () => new Map(Object.entries(r.handles)), flush: () => { asked(); return gone.promise; } });
    r.adaptor.caps = { receipt };
    r.adaptor.receiptRequired = true;
    try {
      r.wiki.addTiddler(new r.Tiddler({ title, text: "still owed" }));
      await afterDispatch();
      const stopping = r.adaptor.stop();
      await request;
      gone.reject(new Error("the vessel left"));
      await stopping;
      const alert = r.wiki.getTiddler(`$:/temp/lares/alert/unsaved/${title}`);
      expect(alert?.fields).toMatchObject({ "alert-kind": "unsaved-hand", "hand-title": title });
    } finally {
      receipt.close();
      r.unbridge();
      await r.repo.shutdown();
    }
  });
});
