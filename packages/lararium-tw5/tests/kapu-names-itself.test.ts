import { expect, test } from "vitest";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { expandMemeRefs, memeticWikitextDeserializer } from "../src/deserializer.js";

const PAGE = "lar:///t/page";
const drawn = (fields: Record<string, string>): string =>
  expandMemeRefs((t) => (t === PAGE ? { title: PAGE, type: CARRIER_TYPE, text: "words", ...fields } : undefined), PAGE)!;
const root = (file: string) => memeticWikitextDeserializer(file, { title: PAGE }).find((t) => t["title"] === PAGE)!;

test("a page that says kapu opens under the Kapu head and says so in its meta; every other page opens plain", () => {
  const file = drawn({ kapu: "true" });
  expect(file).toContain("<<^ code=`&#x0011;`");
  expect(file).toMatch(/^kapu +=/m);
  expect(root(file)["kapu"]).toBe("true");
  expect(drawn({})).toContain("<<^ code=`&#x0001;`");
});

test("a hand that writes only the Kapu head gains the field, and no reader finds a hidden one", () => {
  const back = root(drawn({}).replace("&#x0001;", "&#x0011;"));
  expect(back["kapu"]).toBe("true");
  expect(Object.keys(back).filter((name) => name.startsWith("$"))).toEqual([]);
});
