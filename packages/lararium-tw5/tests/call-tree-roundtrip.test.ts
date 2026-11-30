import { beforeAll, describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import { callTreeFromSigil, callTreeToSigil, callTreeFromJson, callTreeToJson, callTreeFromArgv, callTreeToArgv, type CallNode, type MacroCallParse } from "../src/modules/call.js";

const call = (name: string, ...attrs: Array<readonly [string, string | CallNode]>): CallNode => ({ name, attrs });
const fixtures: Array<readonly [string, CallNode]> = [
  ["get", call("lares", ["get", "Room 4"])],
  ["put fields", call("lares", ["put", "Room 4"], ["text", "hello"], ["tags", "one two"])],
  ["rite yes", call("lares", ["rite", "kukulu"], ["yes", "true"])],
  ["vault face", call("lares", ["vault", "unlock"], ["face", "1"])],
  ["door address", call("lar", ["lar", "lar:///engine.filter.watches"], ["filter", "[tag[memory]]"])],
  ["nested filter", call("lares", ["act", call("lar", ["lar", "engine.filter.watches"], ["filter", "[tag[memory]] >> tail"])])],
  ["nested dials", call("lares", ["mu", "?0"], ["aperture", "arc"], ["act", call("lar", ["lar", "engine.filter.watches"], ["mu", "_!"], ["aperture", "beat"])])],
  ["delete", call("lares", ["delete", "Old Room"], ["base", "abc"])],
  ["rename", call("lares", ["rename", "Old"], ["to", "New"])],
  ["filter", call("lares", ["filter", "[tag[open]]"], ["aperture", "measure"])],
  ["empty value", call("lares", ["put", "Empty"], ["text", ""])],
  ["quotes", call("lares", ["put", "Quote"], ["text", "it's `odd` here"])],
];

describe("call tree surfaces", () => {
  let parse: MacroCallParse;
  beforeAll(async () => {
    const tw = createRequire(import.meta.url)("tiddlywiki").TiddlyWiki();
    tw.boot.argv = [];
    tw.boot.boot();
    const utils = tw.utils as { parseMacroInvocationAsTransclusion: MacroCallParse };
    parse = utils.parseMacroInvocationAsTransclusion.bind(utils);
  }, 60_000);
  test.each(fixtures)("%s round-trips", (_name, tree) => {
    expect(callTreeFromSigil(callTreeToSigil(tree), parse)).toEqual(tree);
    const json = callTreeToJson(tree);
    expect(callTreeFromJson(json.name, json.args)).toEqual(tree);
    const argv = callTreeToArgv(tree);
    expect(callTreeFromArgv(argv, parse)).toEqual(tree);
    if (tree.attrs.some(([, value]) => typeof value !== "string")) expect(argv).toEqual([callTreeToSigil(tree)]);
    else expect(argv.every((arg) => !arg.startsWith("act="))).toBe(true);
  });
  test("JSON and argv carry the requested shapes", () => {
    expect(callTreeToJson(fixtures[5]![1])).toEqual({ name: "lares", args: { act: { lar: "engine.filter.watches", filter: "[tag[memory]] >> tail" } } });
    expect(callTreeToArgv(fixtures[2]![1])).toEqual(["rite=kukulu", "yes=true"]);
    expect(callTreeToArgv(fixtures[4]![1])).toEqual(["lar:///engine.filter.watches", "filter=[tag[memory]]"]);
  });
});
