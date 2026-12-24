/**
 * THE STOCK-BOOT WITNESS, TWO SHAPES FOR A PINNED WIKI (count 10). The face's wiki owns the page's engine; a pinned wiki's pages
 * speak local titles, and a blank address reads THAT wiki. Shape A lands the pinned wiki's records in the face's own store under
 * full addresses and counts where a link, a transclusion, a filter and a `$:/` read resolve. Shape B boots a second stock engine
 * in an iframe inside a Volantis window and counts its cost and what crosses the frame. The file counts and never gates.
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import coreUrl from "../../lararium-tw5/tw5-core/tiddlywikicore-5.5.0-prerelease.js?url";
import { centredPlugins } from "./stock-boot-plugins.js";
import { report, stockBoot } from "./stock-boot-rig.js";

const CAMP = "lar://camp/#";
const body = `link: [[Room 5]] | transclusion: <span class="probe-transclude">{{Room 5}}</span> | filter: <span class="probe-filter"><$list filter="[tag[npc]]"><<currentTiddler>>;</$list></span> | system: <span class="probe-system">{{$:/SiteSubtitle}}</span>`;
const records = [
  { title: "$:/DefaultTiddlers", fields: { text: `[[${CAMP}Room%204]] [[Camp Frame]]` } },
  { title: "$:/SiteSubtitle", fields: { text: "FACE subtitle" } },
  { title: "Room 5", fields: { text: "FACE room five" } },
  { title: "Face Npc", fields: { text: "a face npc", tags: "npc" } },
  // The pinned wiki's pages, landed by full address; their text speaks local titles, as the pinned wiki wrote it.
  { title: `${CAMP}Room%204`, fields: { text: body } },
  { title: `${CAMP}Room%205`, fields: { text: "CAMP room five" } },
  { title: `${CAMP}Goblin`, fields: { text: "a camp npc", tags: "npc" } },
  { title: `${CAMP}$:/SiteSubtitle`, fields: { text: "CAMP subtitle" } },
  { title: "Camp Frame", fields: { tags: "$:/Volantis", text: `<iframe class="camp-frame" style="width:100%;height:320px;border:0"></iframe>` } },
];
const read = (root: ParentNode | null | undefined) => ({
  link: Array.from(root?.querySelectorAll<HTMLAnchorElement>("a.tc-tiddlylink") ?? []).filter(a => (a.textContent ?? "") === "Room 5").map(a => ({ href: a.getAttribute("href"), missing: a.classList.contains("tc-tiddlylink-missing") }))[0] ?? null,
  transclusion: root?.querySelector(".probe-transclude")?.textContent ?? null,
  filter: root?.querySelector(".probe-filter")?.textContent ?? null,
  system: root?.querySelector(".probe-system")?.textContent ?? null,
});

let boot: Awaited<ReturnType<typeof stockBoot>>;
beforeAll(async () => { boot = await stockBoot({ plugins: (await centredPlugins()).plugins, records }); await boot.settle(300); }, 180_000);
afterAll(() => boot?.close());

test("stock-witness 10a: a pinned wiki's page in the face's store, and where its local words resolve", async () => {
  const { tw } = boot;
  const lines: Array<[string, unknown]> = [];
  const frame = Array.from(document.body.querySelectorAll("[data-tiddler-title]")).find(el => el.getAttribute("data-tiddler-title") === `${CAMP}Room%204`);
  lines.push(["the foreign page painted in the story", !!frame]);
  lines.push(["AS LANDED (no scope): link, transclusion, filter, $:/ read", read(frame)]);
  // A click on the link: which page opens.
  frame?.querySelector<HTMLAnchorElement>("a.tc-tiddlylink")?.click();
  await boot.settle(100);
  lines.push(["a click on [[Room 5]] opened", tw.wiki.getTiddlerList("$:/StoryList").filter((title: string) => title.includes("Room") && title.includes("5"))]);
  // SCOPE 1: the core's own per-tree store. A widget tree carries `this.wiki`, and every child inherits it (widget.js 36, 651), so a
  // second `$tw.Wiki` holding the pinned wiki's records under their LOCAL titles turns links, transclusions and filters at once.
  try {
    const camp = new tw.Wiki();
    for (const record of records.filter(record => record.title.startsWith(CAMP)))
      camp.addTiddler(new tw.Tiddler({ ...record.fields, title: decodeURIComponent(record.title.slice(CAMP.length)) }));
    const holder = document.createElement("div"); document.body.append(holder);
    const widget = camp.makeWidget(camp.parseText("text/vnd.tiddlywiki", body), { document, parentWidget: tw.rootWidget });
    widget.render(holder, null);
    lines.push(["UNDER A SECOND $tw.Wiki for the subtree: link, transclusion, filter, $:/ read", read(holder)]);
    const heard: string[] = [];
    const off = tw.hooks.addHook("th-navigating", (event: { navigateTo?: string }) => { heard.push(String(event.navigateTo)); return event; });
    holder.querySelector<HTMLAnchorElement>("a.tc-tiddlylink")?.click();
    await boot.settle(50);
    lines.push(["a link click inside that subtree reaches the face's navigator as (th-navigating)", heard]);
    void off;
    lines.push(["the second store's shadows (core templates, macros) it can read", { shadowCount: camp.allShadowTitles().length, viewTemplate: camp.tiddlerExists("$:/core/ui/ViewTemplate") || camp.isShadowTiddler("$:/core/ui/ViewTemplate") }]);
    // The stock story frame rendered against the second store: the ViewTemplate lives in the face's shadows alone.
    const viaTemplate = camp.renderTiddler("text/plain", "Room 4").slice(0, 80);
    lines.push(["the second store renders its own page body", viaTemplate]);
    camp.addTiddler(new tw.Tiddler({ title: "Room 5", text: "CAMP room five, edited" }));
    await boot.settle(50);
    lines.push(["an edit in the second store repaints the subtree by itself", holder.querySelector(".probe-transclude")?.textContent ?? null]);
    holder.remove();
  } catch (error) { lines.push(["second $tw.Wiki", `THROWS ${String((error as Error)?.stack ?? error).split("\n").slice(0, 3).join(" | ").slice(0, 300)}`]); }
  lines.push(["alerts", boot.alerts().map(alert => `${alert.title} :: ${alert.text}`)], ["console", boot.said.slice(-6)]);
  report("10a. shape A: the pinned wiki's records in the face's store", lines);
  expect(lines.length).toBeGreaterThan(0);
});

test("stock-witness 10b: a second stock engine in an iframe inside a Volantis window", async () => {
  const { tw } = boot;
  const lines: Array<[string, unknown]> = [];
  const heap = () => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null;
  const host = document.body.querySelector<HTMLIFrameElement>("iframe.camp-frame");
  lines.push(["the iframe painted inside a Volantis window of the face's engine", { iframe: !!host, window: !!host?.closest(".volantis-window") }]);
  if (host?.contentWindow && host.contentDocument) {
    const win = host.contentWindow as unknown as Record<string, any>; const doc = host.contentDocument;
    const core = await (await fetch(coreUrl)).text();
    const { plugins } = await centredPlugins();
    // The pinned wiki's own records under their LOCAL titles, in its own document: a blank address reads this wiki.
    const own = records.filter(record => record.title.startsWith(CAMP)).map(record => ({ ...record.fields, title: decodeURIComponent(record.title.slice(CAMP.length)) }));
    win["$tw"] = { preloadTiddlers: [...plugins, ...own, { title: "$:/DefaultTiddlers", text: "[[Room 4]] [[Floater]]" }, { title: "Floater", text: "floats inside the frame", tags: "$:/Volantis" },
      { title: "$:/config/Navigation/UpdateAddressBar", text: "permaview" }] };
    const errors: string[] = [];
    win["addEventListener"]("error", (event: ErrorEvent) => { errors.push(String(event.message).slice(0, 200)); });
    const heapBefore = heap(); const began = performance.now();
    try {
      const script = doc.createElement("script"); script.text = core; doc.head.append(script);
    } catch (error) { errors.push(`inject: ${String(error).slice(0, 200)}`); }
    const booted = performance.now();
    await boot.settle(400);
    const inner = win["$tw"];
    const frame = Array.from(doc.body.querySelectorAll("[data-tiddler-title]")).find(el => el.getAttribute("data-tiddler-title") === "Room 4");
    lines.push(["second engine stood", { wiki: !!inner?.wiki, version: inner?.version ?? null, sameEngineAsFace: inner === tw, storyFrames: Array.from(doc.body.querySelectorAll(".tc-story-river .tc-tiddler-frame"), el => el.getAttribute("data-tiddler-title")),
      errorForm: !!doc.body.querySelector(".tc-error-form"), errors }]);
    lines.push(["cost", { syncBootMs: Math.round(booted - began), heapBeforeMB: heapBefore && Math.round(heapBefore / 1e6), heapAfterMB: heap() && Math.round(heap()! / 1e6), coreBytes: core.length,
      note: "usedJSHeapSize reads coarse and ungarbage-collected; the frame shares the page's process" }]);
    lines.push(["INSIDE THE FRAME: link, transclusion, filter, $:/ read (local titles, its own store)", read(frame)]);
    // What crosses the frame.
    const palette = () => doc.body.querySelector<HTMLElement>(".commandpalette");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "p", code: "KeyP", keyCode: 80, which: 80, ctrlKey: true, bubbles: true, cancelable: true } as KeyboardEventInit));
    await boot.settle(100);
    const outer = document.body.querySelector<HTMLElement>(":scope > .tc-page-container-wrapper .commandpalette, .commandpalette");
    lines.push(["Ctrl+P on the PAGE's document opens", { facePalette: outer ? getComputedStyle(outer).display : null, framePalette: palette() ? win["getComputedStyle"](palette()).display : null }]);
    doc.dispatchEvent(new (win["KeyboardEvent"])("keydown", { key: "p", code: "KeyP", keyCode: 80, which: 80, ctrlKey: true, bubbles: true, cancelable: true }));
    await boot.settle(100);
    lines.push(["Ctrl+P inside the FRAME's document opens", { framePalette: palette() ? win["getComputedStyle"](palette()).display : null }]);
    const floater = Array.from(doc.body.querySelectorAll<HTMLElement>(".volantis-window")).find(el => el.getAttribute("data-tiddler-title") === "Floater");
    const box = floater?.getBoundingClientRect(); const frameBox = host.getBoundingClientRect();
    lines.push(["a Volantis window INSIDE the frame", { painted: !!floater, position: floater ? win["getComputedStyle"](floater).position : null,
      rectInFrame: box ? { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) } : null,
      frameSize: { w: Math.round(frameBox.width), h: Math.round(frameBox.height) }, clippedByFrame: box ? box.right > frameBox.width || box.bottom > frameBox.height : null,
      frameViewport: { w: win["innerWidth"], h: win["innerHeight"] } }]);
    frame?.querySelector<HTMLAnchorElement>("a.tc-tiddlylink")?.click();
    await boot.settle(100);
    lines.push(["hash after a navigate inside the frame (permaview)", { frameHref: String(win["location"].href).slice(0, 90), pageHash: location.hash }]);
    // The face's engine owns the iframe element: a refresh of the tiddler that holds it mints a new, empty frame.
    const before = host.contentWindow;
    tw.wiki.addTiddler(new tw.Tiddler(tw.wiki.getTiddler("Camp Frame"), { text: `${tw.wiki.getTiddlerText("Camp Frame")}\n\n<!-- touched -->` }));
    await boot.settle(150);
    const after = document.body.querySelector<HTMLIFrameElement>("iframe.camp-frame");
    lines.push(["after the face re-renders the tiddler that holds the frame", { sameFrameElement: after === host, sameWindow: after?.contentWindow === before, engineStillThere: !!(after?.contentWindow as unknown as Record<string, any> | null)?.["$tw"]?.wiki }]);
  }
  lines.push(["alerts", boot.alerts().map(alert => `${alert.title} :: ${alert.text}`)], ["console", boot.said.slice(-6)]);
  report("10b. shape B: a second stock engine in an iframe", lines);
  expect(lines.length).toBeGreaterThan(0);
});
