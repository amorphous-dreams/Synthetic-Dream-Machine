/**
 * THE STOCK-BOOT WITNESS, THE SHADOW CASCADE (count 11). The face's wiki owns the page's engine; each lower wiki (pinned, other
 * loaded, herm) hands its `$:/` records up as ONE plugin-shaped bundle, ranked by the core's own `plugin-priority`, so the face's
 * own tiddler wins and each deletion reveals the next wiki down. The file counts what holds at boot, what loads live, and what a
 * bundle cannot carry. It counts and never gates.
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { report, stockBoot } from "./stock-boot-rig.js";

type Shadows = Record<string, Record<string, string>>;
const bundle = (wiki: string, priority: number, tiddlers: Shadows): { title: string; fields: Record<string, string> } => ({ title: `$:/lares/floor/${wiki}`,
  fields: { type: "application/json", "plugin-type": "plugin", "plugin-priority": String(priority), name: `floor of ${wiki}`,
    text: JSON.stringify({ tiddlers: Object.fromEntries(Object.entries(tiddlers).map(([title, fields]) => [title, { title, ...fields }])) }) } });
const VALUE = "$:/config/Witness/Value";
const nested = { title: "$:/plugins/witness/nested", type: "application/json", "plugin-type": "plugin",
  text: JSON.stringify({ tiddlers: { "$:/config/Witness/Nested": { title: "$:/config/Witness/Nested", text: "NESTED" } } }) };
const pinned: Shadows = {
  [VALUE]: { text: "PINNED" }, "$:/config/Witness/OnlyPinned": { text: "PINNED" },
  "$:/palette": { text: "$:/palettes/Witness" },
  "$:/palettes/Witness": { type: "application/x-tiddler-dictionary", tags: "$:/tags/Palette", name: "Witness", text: "page-background: #123456\nbackground: #fedcba\nforeground: #010203" },
  "$:/witness/styles": { tags: "$:/tags/Stylesheet", text: ".witness-mark { outline: 3px solid rgb(1, 2, 3); }" },
  "$:/witness/macro": { tags: "$:/tags/Global", text: "\\procedure witness-say() the pinned wiki speaks" },
  "$:/plugins/witness/nested": nested,
};
const other: Shadows = { [VALUE]: { text: "OTHER" }, "$:/config/Witness/OnlyOther": { text: "OTHER" } };
const herm: Shadows = { [VALUE]: { text: "HERM" }, "$:/config/Witness/OnlyHerm": { text: "HERM" } };
const records = [
  { title: "$:/DefaultTiddlers", fields: { text: "[[Witness Home]]" } },
  { title: "Witness Home", fields: { text: `<span class="witness-mark">marked</span> <span class="say"><<witness-say>></span> <span class="value">{{${VALUE}}}</span>` } },
  { title: VALUE, fields: { text: "FACE" } },
  bundle("camp", 30, pinned), bundle("other", 20, other), bundle("herm", 10, herm),
];

let boot: Awaited<ReturnType<typeof stockBoot>>;
beforeAll(async () => { boot = await stockBoot({ records }); await boot.settle(100); }, 120_000);
afterAll(() => boot?.close());
const writes = () => boot.r.messages.filter(m => m.type === "port:write").flatMap(m => (m.records ?? []).map((record: { title: string; tombstone?: boolean }) => `${record.title}${record.tombstone ? " (delete)" : ""}`));

test("stock-witness 11a: one shadow bundle per lower wiki, ranked; each deletion reveals the next", async () => {
  const { tw } = boot;
  const lines: Array<[string, unknown]> = [];
  const at = (title: string) => ({ text: tw.wiki.getTiddlerText(title) ?? null, real: tw.wiki.tiddlerExists(title), shadowFrom: tw.wiki.getShadowSource(title) ?? null });
  const shown = () => document.body.querySelector(".value")?.textContent ?? null;
  lines.push(["bundles registered at boot (from preloaded records)", (tw.wiki.filterTiddlers("[plugin-type[plugin]prefix[$:/lares/floor/]]") as string[]).map(title => `${title} p${tw.wiki.getTiddler(title).fields["plugin-priority"]}`)]);
  lines.push(["depth 0, the face's own tiddler", { ...at(VALUE), painted: shown() }]);
  tw.wiki.deleteTiddler(VALUE); await boot.settle(50);
  lines.push(["depth 1, after the face deletes its own", { ...at(VALUE), painted: shown() }]);
  // What that deletion sent to the face's own wiki: a tombstone, or the text of the shadow now showing through.
  lines.push(["the write the face's deletion placed on its port", boot.r.messages.filter(m => m.type === "port:write").flatMap(m => m.records ?? []).filter((record: { title: string }) => record.title === VALUE)
    .map((record: { tombstone?: boolean; fields?: Record<string, string> }) => ({ tombstone: !!record.tombstone, text: record.fields?.["text"] ?? null }))]);
  const strip = async (wiki: string, priority: number, from: Shadows): Promise<void> => {
    const { [VALUE]: _gone, ...rest } = from; const next = bundle(wiki, priority, rest);
    tw.wiki.addTiddler(new tw.Tiddler({ title: next.title, ...next.fields })); await boot.settle(50);
  };
  await strip("camp", 30, pinned);
  lines.push(["depth 2, after the pinned wiki's bundle drops it (a live bundle change)", { ...at(VALUE), painted: shown() }]);
  await strip("other", 20, other);
  lines.push(["depth 3, after the other wiki's bundle drops it", { ...at(VALUE), painted: shown() }]);
  await strip("herm", 10, herm);
  lines.push(["below every bundle", { ...at(VALUE), painted: shown() }]);
  lines.push(["a record only one lower wiki holds", { pinned: at("$:/config/Witness/OnlyPinned"), other: at("$:/config/Witness/OnlyOther"), herm: at("$:/config/Witness/OnlyHerm") }]);
  // What each kind of `$:/` record does when it arrives as a shadow.
  const mark = document.body.querySelector(".witness-mark");
  lines.push(["palette: $:/palette resolves", at("$:/palette")], ["palette: page background the core's stylesheet now carries #123456", String(tw.styleElement?.textContent ?? "").includes("#123456")],
    ["palette: computed body-wrapper background", getComputedStyle(document.body.querySelector(".tc-page-container") ?? document.body).backgroundColor]);
  lines.push(["stylesheet: a $:/tags/Stylesheet shadow reaches the page", mark ? getComputedStyle(mark).outlineColor + " " + getComputedStyle(mark).outlineStyle : null]);
  lines.push(["macro: a $:/tags/Global shadow procedure renders in the story", document.body.querySelector(".say")?.textContent ?? null]);
  lines.push(["a plugin packed INSIDE the bundle (booted with it)", { pluginTitle: at("$:/plugins/witness/nested").shadowFrom, registeredAsPlugin: (tw.wiki.filterTiddlers("[plugin-type[plugin]]") as string[]).includes("$:/plugins/witness/nested"), itsOwnShadow: at("$:/config/Witness/Nested") }]);
  // An edit on the face of a record a lower wiki provides: where the new record lands.
  const before = writes().length;
  tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/config/Witness/OnlyPinned", text: "edited on the face" })); await boot.settle(50);
  lines.push(["editing a lower wiki's record on the face", { now: at("$:/config/Witness/OnlyPinned"), writesOnTheFacePort: writes().slice(before) }]);
  lines.push(["titles written across the FACE's port by the acts above (each bundle change sends its shadows as the face's own records)", [...new Set(writes())]]);
  lines.push(["alerts", boot.alerts().map(alert => `${alert.title} :: ${alert.text}`)], ["console", boot.said.slice(-6)]);
  report("11a. the shadow cascade: face > pinned > other > herm", lines);
  expect(lines.length).toBeGreaterThan(0);
});

test("stock-witness 11b: what a bundle loads live after boot, and what waits for a re-boot", async () => {
  const { tw } = boot;
  const lines: Array<[string, unknown]> = [];
  const reload = () => tw.wiki.getTiddlerText("$:/status/RequireReloadDueToPluginChange") ?? null;
  const land = async (wiki: string, priority: number, tiddlers: Shadows): Promise<void> => { const next = bundle(wiki, priority, tiddlers); tw.wiki.addTiddler(new tw.Tiddler({ title: next.title, ...next.fields })); await boot.settle(80); };
  const say = (text: string) => { try { return String(tw.wiki.renderText("text/plain", "text/vnd.tiddlywiki", `\\import [all[shadows+tiddlers]tag[$:/tags/Global]]\n${text}`)).slice(0, 80); } catch (error) { return `THROWS ${String(error).slice(0, 100)}`; } };
  lines.push(["reload flag before any live bundle", reload()]);
  // A palette, live.
  await land("live-palette", 40, { "$:/palette": { text: "$:/palettes/Live" }, "$:/palettes/Live": { type: "application/x-tiddler-dictionary", tags: "$:/tags/Palette", text: "page-background: #abcdef" } });
  lines.push(["LIVE palette bundle", { palette: tw.wiki.getTiddlerText("$:/palette"), pageStylesCarry: String(tw.styleElement?.textContent ?? "").includes("#abcdef"), reloadFlag: reload() }]);
  // Wikitext only, live: a macro and a stylesheet.
  await land("live-wikitext", 41, { "$:/witness/live-macro": { tags: "$:/tags/Global", text: "\\procedure witness-live() a live bundle speaks" }, "$:/witness/live-style": { tags: "$:/tags/Stylesheet", text: ".witness-mark { letter-spacing: 3px; }" } });
  const mark = document.body.querySelector(".witness-mark");
  lines.push(["LIVE wikitext bundle", { macro: say("<<witness-live>>"), style: mark ? getComputedStyle(mark).letterSpacing : null, reloadFlag: reload() }]);
  // A JS module (a widget), live.
  await land("live-js", 42, { "$:/witness/widgets/hello.js": { type: "application/javascript", "module-type": "widget",
    text: `var Widget = require("$:/core/modules/widgets/widget.js").widget; var Hello = function(parseTreeNode,options) { this.initialise(parseTreeNode,options); }; Hello.prototype = new Widget(); Hello.prototype.render = function(parent,nextSibling) { this.parentDomNode = parent; var node = this.document.createTextNode("hello from a bundle widget"); parent.insertBefore(node,nextSibling); this.domNodes.push(node); }; exports["witness-hello"] = Hello;` },
    "$:/config/Witness/BesideJs": { text: "wikitext beside the module" } });
  lines.push(["LIVE bundle carrying a JS widget", { widgetRenders: say("<$witness-hello/>"), widgetDefined: !!tw.modules.titles["$:/witness/widgets/hello.js"], wikitextBesideIt: tw.wiki.getTiddlerText("$:/config/Witness/BesideJs") ?? null,
    shadowOfTheModule: tw.wiki.isShadowTiddler("$:/witness/widgets/hello.js"), reloadFlag: reload() }]);
  // A packed plugin inside a bundle, live.
  await land("live-nested", 43, { "$:/plugins/witness/nested-live": { type: "application/json", "plugin-type": "plugin", text: JSON.stringify({ tiddlers: { "$:/config/Witness/NestedLive": { title: "$:/config/Witness/NestedLive", text: "NESTED LIVE" } } }) } });
  lines.push(["LIVE bundle carrying a packed plugin", { innerPluginSeenAsShadow: tw.wiki.isShadowTiddler("$:/plugins/witness/nested-live"), itsShadowUnpacked: tw.wiki.getTiddlerText("$:/config/Witness/NestedLive") ?? null }]);
  // The same packed plugin lifted OUT of the bundle and landed as its own real record, live.
  tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/plugins/witness/lifted", type: "application/json", "plugin-type": "plugin", "plugin-priority": "25", text: JSON.stringify({ tiddlers: { "$:/config/Witness/Lifted": { title: "$:/config/Witness/Lifted", text: "LIFTED" } } }) }));
  await boot.settle(80);
  lines.push(["the same plugin lifted out as its own record", { itsShadowUnpacked: tw.wiki.getTiddlerText("$:/config/Witness/Lifted") ?? null }]);
  // Removing a bundle, live (a wiki unpins).
  tw.wiki.deleteTiddler("$:/lares/floor/live-wikitext"); await boot.settle(80);
  lines.push(["a bundle removed live", { macroAfter: say("<<witness-live>>"), styleAfter: mark ? getComputedStyle(mark).letterSpacing : null }]);
  lines.push(["titles the live bundles wrote across the FACE's port", [...new Set(writes().filter(title => title.includes("/floor/") || title.includes("witness/lifted")))]]);
  lines.push(["alerts", boot.alerts().map(alert => `${alert.title} :: ${alert.text}`)], ["console", boot.said.slice(-6)]);
  report("11b. live after boot, or a re-boot", lines);
  expect(lines.length).toBeGreaterThan(0);
});
