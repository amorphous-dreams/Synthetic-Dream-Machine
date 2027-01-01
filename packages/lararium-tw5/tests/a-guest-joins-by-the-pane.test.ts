/**
 * THE JOIN PANE CARRIES A GUEST INTO ANOTHER PERSON'S NEXUS. The pane reads a pasted invitation before any accept (which Nexus it
 * founds, each seat's fingerprint), and each press sends one vessel act or one message. It names no sender: nothing in the text proves one.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { NEXUS_DOC_FENCES } from "@lararium/mesh/nexus-doc-text";
import { seatFingerprint } from "@lararium/mesh/nexus-seal-seed";
import type { TW5Engine } from "../src/tw5-vm.js";
import { larInvitation } from "../src/filters/lar-invitation.js";
import { neverPersists } from "../src/island-adaptor.js";
import { paintNexusWays } from "../src/nexus-panel.js";
import { seatedCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PANE = "lar:///ha.ka.ba/lararium/tw5/ui/page-join", FIELD = (slot: string): string => `lar:///lararium.local.vm/join/${slot}`;
const VERB = "lar:///lararium.local.vm/verb/", BAG = "lar:///ha.ka.ba/bags/ford";
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const fence = (name: string, value: unknown): string => "```json " + name + "\n" + JSON.stringify(value) + "\n```";

describe.skipIf(!!wikiSkip)(`the guest's pane${skipNote}`, () => {
  let e: TW5Engine, invitation = "", aid = "", keys: readonly string[] = [];
  beforeAll(async () => {
    e = await bootTestWiki();
    // THE ENGINE HERE RUNS IN A SECOND REALM, where the signature door refuses the host's own byte arrays; a browser page holds one
    // realm. The reader's source stands in the operator table so the pane draws over it; the walk reads the packed one in a browser.
    (e.$tw.wiki as any).getFilterOperators()["lar-invitation"] = larInvitation;
    const charter = await seatedCharter({ seats: 2, threshold: 2 }), doc = charter.doc();
    aid = charter.aid; keys = charter.keys;
    invitation = [fence(NEXUS_DOC_FENCES.seal, { kind: doc.kind, sealEpochCid: doc.sealEpochCid, sealLineage: doc.sealLineage }),
      fence(NEXUS_DOC_FENCES.kahu, { threshold: doc.threshold, kahu: doc.kahu })].join("\n\n");
  });

  // A pasted paper holds section marks, and a saved title's sections cut away from it: each slot the pane pastes into stays in memory.
  test("each paste slot is a title no store ever takes, so a pasted paper reads whole", () => {
    const drawn = pane(), all = (widget: any): any[] => [widget, ...(widget.children ?? []).flatMap(all)];
    const typed = all(drawn.root).filter((widget) => widget.parseTreeNode?.type === "edit-text").map((widget) => String(widget.editTitle));
    const paper = typed.filter((title) => title.endsWith("/nexus-invitation"));
    expect(paper.length, "the pane draws the paste slot").toBeGreaterThan(0);
    for (const title of paper) expect(neverPersists(title), title).toBe(true);
  });

  const pane = () => {
    const tw = e.$tw as any;
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$transclude $tiddler="${PANE}" $mode="block"/>`), { document: tw.fakeDocument });
    const host = tw.fakeDocument.createElement("div");
    root.render(host, null);
    const sent: { type: string; paramObject?: Record<string, unknown>; param?: string }[] = [];
    for (const type of ["tm-lares-open-lent", "tm-copy-to-clipboard"]) root.addEventListener(type, (event: any) => { sent.push(event); return false; });
    const all = (widget: any): any[] => [widget, ...(widget.children ?? []).flatMap(all)];
    const redraw = async (): Promise<void> => { await turn(); root.refresh(tw.wiki.changedTiddlers ?? {}, host, null); };
    // A text box holds the pasted paper itself, so the pane's own words read with every box left out.
    const own = (node: any): string => node.tag === "textarea" ? "" : node.childNodes?.length ? [...node.childNodes].map(own).join("") : String(node.textContent ?? "");
    const words = (): string => own(host).replace(/\s+/g, " ");
    const button = (label: string): any => all(root).find((widget) => widget.parseTreeNode?.type === "button" && String(widget.domNodes?.[0]?.textContent ?? "").includes(label));
    return {
      root, sent, redraw, words, has: (label: string): boolean => Boolean(button(label)),
      press: async (label: string): Promise<void> => {
        const found = button(label);
        expect(found, `a button that reads ${label}`).toBeTruthy();
        if (found.actions) found.invokeActionString(found.actions, found, {});
        found.invokeActions(found, {});
        await redraw();
      },
    };
  };
  const paste = (slot: string, text: string): void => { e.setTiddler({ title: FIELD(slot), text }); };
  const verb = (name: string): Record<string, unknown> => ({ ...(e.wiki.getTiddler(VERB + name)?.fields ?? {}) });
  const way = (stands: string, pen: string): void => paintNexusWays(e, { ways: [{ nexus: aid, stands, answer: "sig.card", nym: "guest-nym", link: "none",
    books: pen === "" ? [] : [{ bag: BAG, doc: "automerge:x", keptBy: [], pen }] }] });

  test("the page reads the paper as the house does, and the plugin carries that reader", () => {
    e.setTiddler({ title: "$:/temp/paper", text: invitation });
    const run = (part: string): string[] => e.wiki.filterTiddlers(`[[$:/temp/paper]get[text]lar-invitation[${part}]]`);
    expect([run("nexus"), run("fingerprint")]).toEqual([[aid], keys.map(seatFingerprint)]);
    expect((e.$tw as any).modules.titles["lar:///ha.ka.ba/lararium/tw5/filters/lar-invitation"]).toBeTruthy();
  });

  test("an invitation reads whole, names its Nexus and each seat's fingerprint, and names no sender", async () => {
    paste("nexus-invitation", invitation);
    const drawn = pane();
    for (const said of [aid, "Compare this fingerprint with the person who sent it", ...keys.map(seatFingerprint)]) expect(drawn.words()).toContain(said);
    expect(drawn.words()).not.toMatch(/from [A-Z]/);
    await drawn.press("Accept");
    expect(verb("nexus-accept")).toMatchObject({ verb: "nexus-accept", "lares-dispatch": "1", "arg-charter": invitation });
  });

  test("a text that holds no signed charter offers no accept", () => {
    paste("nexus-invitation", invitation.replaceAll(aid, "nexus-torn"));
    const drawn = pane();
    expect([drawn.words().includes("ask for the invitation again"), drawn.has("Accept")]).toEqual([true, false]);
    e.wiki.deleteTiddler(FIELD("nexus-invitation"));
  });

  test("the answer shows as the command the other person runs, with Copy it, and what comes back is taken", async () => {
    way("asked", "");
    const drawn = pane();
    expect(drawn.words()).toContain("lares nexus contract guest-nym sig=sig.card sync-url=");
    await drawn.press("Copy it");
    expect(String(drawn.sent.at(-1)?.param)).toContain("json=true");
    const bundle = { aid, gatePubKey: "aa" };
    paste("nexus-return", JSON.stringify({ ok: true, data: { bundle } }));
    await drawn.redraw();
    await drawn.press("Take their answer");
    expect(verb("nexus-admit-take")).toMatchObject({ verb: "nexus-admit-take", "lares-dispatch": "1", "arg-bundle": JSON.stringify(bundle) });
  });

  test("a lent wiki opens under the word its reader types, by one press", async () => {
    way("open", "no");
    const drawn = pane(), shelf = `$:/temp/lares/lent/${BAG}`;
    expect([drawn.has("Open this wiki"), drawn.words().includes("id-")], "no button before a word, and no id stands for a name").toEqual([false, false]);
    e.setTiddler({ title: shelf, called: "ford" }); await drawn.redraw();
    await drawn.press("Open this wiki");
    expect(e.wiki.getTiddler(`${shelf}/answer`)!.fields).toMatchObject({ word: "lar:///engine.place.makes", params: JSON.stringify({ title: "ford:lar:///", create: "true" }) });
    expect(drawn.sent.at(-1)).toMatchObject({ type: "tm-lares-open-lent", paramObject: { bag: BAG, answer: `${shelf}/answer` } });
  });

  test("the pen reads by its state: ask, then waiting, then held, and never a time it runs out", async () => {
    way("open", "no");
    const drawn = pane();
    await drawn.press("Ask for the pen");
    expect(verb("realm-bag")).toMatchObject({ verb: "realm-bag", "lares-dispatch": "1", "arg-bag": BAG, "arg-join": "true", "arg-realm": aid });
    expect(drawn.words()).toContain("lares nexus realm-bag ford cosign=true");
    way("open", "asked"); await drawn.redraw();
    expect([drawn.words().includes("You asked for the pen"), drawn.has("Ask for the pen")]).toEqual([true, false]);
    way("open", "yes"); await drawn.redraw();
    expect([drawn.words().includes("You hold the pen"), drawn.words().includes("yours to write until")]).toEqual([true, false]);
    paintNexusWays(e, { ways: [] });
  });
});
