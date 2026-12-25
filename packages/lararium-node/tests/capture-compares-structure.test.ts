/**
 * capture-compares-structure — the capture's compare reads a structure text (a palette dictionary, a JSON list) in its one
 * canonical render, so a carrier whose file order differs from the resting map's sorted keys lands once and then reads
 * equal (a palette took the file's words without end before).
 */
import { describe, expect, it } from "vitest";
import { movedFields } from "../src/disk-capture.js";

const DICT = "application/x-tiddler-dictionary";
const fileText = "background: #282828\nforeground: #ebdbb2\nprimary: #d79921\npage-background: #1d2021\n";
const resting = { background: "#282828", foreground: "#ebdbb2", primary: "#d79921", "page-background": "#1d2021" };

describe("the capture compares structure text canonically", () => {
  it("a dictionary in file order reads equal to its resting map", () => {
    expect(movedFields({ title: "p", type: DICT, text: fileText }, { title: "p", type: DICT, text: resting })).toEqual([]);
  });
  it("a dictionary in file order reads equal to its sorted render", () => {
    const sorted = Object.keys(resting).sort().map((k) => `${k}: ${resting[k as keyof typeof resting]}`).join("\n");
    expect(movedFields({ title: "p", type: DICT, text: fileText }, { title: "p", type: DICT, text: sorted })).toEqual([]);
  });
  it("a changed colour still moves the text", () => {
    expect(movedFields({ title: "p", type: DICT, text: fileText }, { title: "p", type: DICT, text: { ...resting, primary: "#000000" } })).toEqual(["text"]);
  });
  it("a JSON list compares by content, not spacing", () => {
    const J = "application/json";
    expect(movedFields({ title: "j", type: J, text: '[ "a", "b" ]' }, { title: "j", type: J, text: ["a", "b"] })).toEqual([]);
  });
  it("a plain text compares as sent", () => {
    expect(movedFields({ title: "t", text: "a  b" }, { title: "t", text: "a b" })).toEqual(["text"]);
  });
  it("a tiddler's own bag field compares as its words, and the engine's stamp never does", () => {
    const offer = { title: "o", text: "t", bag: "lar:///ha.ka.ba/bags/a" };
    expect(movedFields(offer, { ...offer, "$origin-bag": "lar:///ha.ka.ba/wikis/daemon/working" })).toEqual([]);
    expect(movedFields(offer, { ...offer, bag: "lar:///ha.ka.ba/bags/b" })).toEqual(["bag"]);
  });
});
