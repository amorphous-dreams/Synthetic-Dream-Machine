import { describe, expect, test } from "vitest";
import { bootSetModuleTitles, bootSetPlainTitles, bootSetTitles } from "../src/boot-census.js";
import { censusAlerts, censusRecords } from "../src/port-census.js";

const packed = (shadows: Record<string, Record<string, string>>) => JSON.stringify({ tiddlers: shadows });
const record = (title: string, fields: Record<string, string>) => ({ title, fields });
const boot = bootSetTitles([{ title: "$:/themes/tiddlywiki/vanilla", "plugin-type": "theme", text: packed({}) }]);
const palette = record("$:/plugins/person/palette", { "plugin-type": "plugin", text: packed({ "$:/p": { text: "x" } }) });
const code = record("$:/plugins/person/code", { "plugin-type": "plugin", text: packed({ "$:/m.js": { type: "application/javascript", "module-type": "widget", text: "" } }) });
const sync = record("$:/plugins/person/sync", { "plugin-type": "plugin", text: packed({ "$:/s.js": { "module-type": "syncadaptor", text: "" } }) });
const loose = record("$:/person/macro.js", { type: "application/javascript", "module-type": "macro", text: "" });
const saver = record("$:/person/saver.js", { type: "application/javascript", "module-type": "saver", text: "" });
const kinds = (census: ReturnType<typeof censusRecords>) => Object.fromEntries(census.refused.map(r => [r.title, r.kind]));
const titles = (records: readonly { title: string }[]) => records.map(r => r.title);

describe("the record census ~ which of the wiki's own records the mirror's engine boots with", () => {
  test("an ordinary record, a plugin that evaluates nothing, a person's code plugin and a loose module all boot with the engine", () => {
    const census = censusRecords([record("Note", { text: "n" }), palette, code, loose], boot);
    expect(titles(census.preloaded)).toEqual(["Note", "$:/plugins/person/palette", "$:/plugins/person/code", "$:/person/macro.js"]);
    expect(census.held).toEqual([]);
    expect(census.refused).toEqual([]);
  });
  test("a syncadaptor or a saver never boots", () => {
    const census = censusRecords([sync, saver], boot);
    expect(census.preloaded).toEqual([]);
    expect(kinds(census)).toEqual({ "$:/plugins/person/sync": "plugin-syncadaptor", "$:/person/saver.js": "module-syncadaptor" });
  });
  test("a record never replaces a tiddler of the verified boot set", () => {
    const census = censusRecords([record("$:/core", { "plugin-type": "plugin", text: packed({}) }), record("$:/themes/tiddlywiki/vanilla", { text: "x" }), record("$:/boot/boot.js", { text: "x" })], boot);
    expect(census.preloaded).toEqual([]);
    expect(new Set(Object.values(kinds(census)))).toEqual(new Set(["boot-set-shadow"]));
  });
  test("a plain record held by a boot-set title raises no alert and still lands; CONTROL a held plugin keeps its alert", () => {
    const census = censusRecords([record("$:/themes/tiddlywiki/vanilla", { text: "a note" }), record("$:/core", { "plugin-type": "plugin", text: packed({}) })], boot);
    expect(titles(census.held)).toEqual(["$:/themes/tiddlywiki/vanilla", "$:/core"]);
    expect(census.refused).toEqual([{ title: "$:/core", kind: "boot-set-shadow" }]);
  });
  test("a person's plain setting boots over the boot set's own plain copy; CONTROL a plugin, a module, and a title the boot set gives code all wait", () => {
    const set = [{ title: "$:/palette", text: "stock", tags: [] }, { title: "$:/render.js", "module-type": "startup", text: "" }, { title: "$:/themes/tiddlywiki/vanilla", "plugin-type": "theme", text: packed({}) }, { title: "$:/boot/boot.js", text: "" }];
    const plain = bootSetPlainTitles(set);
    expect([...plain]).toEqual(["$:/palette"]);
    const run = (r: ReturnType<typeof record>) => censusRecords([r], bootSetTitles(set), [], bootSetModuleTitles(set), plain);
    const chosen = run(record("$:/palette", { text: "chosen" }));
    expect(titles(chosen.preloaded)).toEqual(["$:/palette"]);
    expect([chosen.held, chosen.refused]).toEqual([[], []]);
    for (const waits of [record("$:/palette", { "plugin-type": "plugin", text: packed({}) }), record("$:/palette", { "module-type": "startup", text: "" }), record("$:/render.js", { text: "x" }), record("$:/themes/tiddlywiki/vanilla", { text: "x" }), record("$:/boot/boot.js", { text: "x" })]) {
      expect(titles(run(waits).preloaded)).toEqual([]);
      expect(titles(run(waits).held)).toEqual([waits.title]);
    }
  });
  test("each held kind raises one alert under its own code, in its own words", () => {
    const kinds = ["boot-set-shadow", "plugin-syncadaptor", "module-syncadaptor"] as const;
    const alerts = censusAlerts(kinds.map(kind => ({ title: "$:/held", kind })));
    expect(alerts.map(alert => alert.title)).toEqual(kinds.map(kind => `$:/temp/lares/alert/refused/${kind}/$:/held`));
    expect(new Set(alerts.map(alert => alert.text)).size).toBe(kinds.length);
    for (const alert of alerts) { expect(alert.text).toContain("$:/held"); expect(alert.tags).toEqual(["$:/tags/Alert"]); }
  });
  test("a plugin whose packed text will not parse waits: no engine boots bytes it cannot read", () => {
    const census = censusRecords([record("$:/plugins/bent", { "plugin-type": "plugin", text: "{" })], boot);
    expect(census.preloaded).toEqual([]);
    expect(titles(census.held)).toEqual(["$:/plugins/bent"]);
  });
  test("a bag's arriving tiddler boots with the engine; CONTROL: every other `$:/temp` title stays out", () => {
    const census = censusRecords([record("$:/temp/lares/arriving/lar:///ha.ka.ba/bags/herm", { bag: "lar:///ha.ka.ba/bags/herm", list: "Page" }), record("$:/temp/other", { text: "1" })], boot);
    expect(titles(census.preloaded)).toEqual(["$:/temp/lares/arriving/lar:///ha.ka.ba/bags/herm"]);
    expect(census.held).toEqual([]);
  });
  test("the glass's own titles and a tombstone enter neither list", () => {
    const census = censusRecords([record("$:/StoryList", { list: "A" }), record("$:/state/x", { text: "1" }), { title: "Gone", fields: {}, deleted: true as const }], boot);
    expect(census.preloaded).toEqual([]); expect(census.held).toEqual([]);
  });
  test("a startup record boots with the engine and runs at TW5's startup pass, whatever tag beneath StartupAction it wears", () => {
    const census = censusRecords([record("$:/on-start", { tags: "$:/tags/StartupAction", text: "x" }), record("$:/on-browser", { tags: "Other [[$:/tags/StartupAction/Browser]]", text: "x" }),
      record("$:/note", { tags: "Notes", text: "$:/tags/StartupAction" })], boot);
    expect(titles(census.preloaded)).toEqual(["$:/on-start", "$:/on-browser", "$:/note"]);
    expect(census.held).toEqual([]);
    expect(census.refused).toEqual([]);
  });
  test("a record sharing its title with a module the boot set packs waits out the boot with no alert, so the engine's module stays defined; CONTROL a record over a plain shadow boots", () => {
    const house = { title: "house", "plugin-type": "plugin", text: packed({ "lar:///modules/deserializer": { "module-type": "library", type: "application/javascript", text: "" }, "$:/config/x": { text: "shadow" } }) };
    const modules = bootSetModuleTitles([house, { title: "$:/loose.js", "module-type": "utils", text: "" }]);
    expect([...modules].sort()).toEqual(["$:/loose.js", "lar:///modules/deserializer"]);
    const census = censusRecords([record("lar:///modules/deserializer", { text: "the carrier canon keeps under the module's own name" }), record("$:/config/x", { text: "a person's override" }),
      record("$:/core/modules/widgets/list.js", { text: "x" })], bootSetTitles([house]), [], modules);
    expect(titles(census.held)).toEqual(["lar:///modules/deserializer", "$:/core/modules/widgets/list.js"]);
    expect(titles(census.preloaded)).toEqual(["$:/config/x"]);
    expect(census.refused).toEqual([]);
  });
});
