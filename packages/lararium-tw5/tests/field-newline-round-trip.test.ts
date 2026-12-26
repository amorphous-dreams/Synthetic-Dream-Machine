/** A field of several lines crosses its `.mem` whole: the head writes it on one TOML line, its newline spelled, so no field needs a `.json` beside it. */
import { expect, test } from "vitest";
import { canonicalizeCarrierText, carrierRecords } from "../src/carrier-canonical.js";

const URI = "lar:///ha.ka.ba/probe/two-lines";
const FILE = [
  "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>", "",
  `<<^ code=\`&#x0001;\` namespace=\`\` from=\`?\` to=\`${URI}\`>>`, "<<^ code=`&#x0002;`>>", "",
  "```toml meta", "caption = \"first line\\nsecond \\\"line\\\"\\n\"", `title = "${URI}"`, "type = \"text/memetic-wikitext+tiddlywiki\"", `uri-path = "${URI.slice(7)}"`, "```", "", "! A meme", "",
  "<<^ code=`&#x0003;`>>", "", "<<^ code=`&#x0004;` to=`?`>>", ""].join("\n");

test("a caption of two lines reads as two lines, and its file writes back the same", () => {
  const root = carrierRecords(URI, FILE)?.find((record) => record["title"] === URI);
  expect(root?.["caption"]).toBe("first line\nsecond \"line\"\n");
  const once = canonicalizeCarrierText(URI, FILE)!;
  expect(once).toContain("caption");
  expect(carrierRecords(URI, once)?.find((record) => record["title"] === URI)?.["caption"]).toBe(root?.["caption"]);
  expect(canonicalizeCarrierText(URI, once)).toBe(once);
});
