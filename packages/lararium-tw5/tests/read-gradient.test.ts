// vm-grammar-boundary: exempt — reads the decomposer's own split (`memeticWikitextDeserializer`) to weld the read gradient's slot
// list to the stored family; it drives no meme-ast parse of its own.
/**
 * read-gradient — the slot list a read answers IS the stored family's (cold read #444, H1).
 *
 * A has-stack that drops a slot misreports the meme silently; `--slot` that refuses a real slot, or a page that carries eighteen
 * slots as one, breaks the gradient's own promise. The scanner reads the decomposer's own ahu scan (fence and inline-code mask,
 * the line law), so a quoted opener or closer never moves the depth.
 */
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { memeticWikitextDeserializer } from "../src/deserializer.js";
import { carrierFiles } from "../src/carrier-files.js";
import { carrierSlots, carrierSlotText, pageCarrier, pageOfSlot, READ_PAGE_BYTES } from "../src/read-gradient.js";

const REPO = new URL("../../..", import.meta.url).pathname;
/** The grammar's own carrier, found through the house's carrier walk (`carrierFiles`), the one the witness below reads. */
const carrierAt = (tail: string): string => {
  const listed = carrierFiles(REPO).find((f) => f.endsWith(tail));
  if (!listed) throw new Error(`no carrier ends ${tail}`);
  return listed.startsWith("/") ? listed : `${REPO}${listed}`;
};

/** The top-level slots the decomposer stores for a carrier, in order, or null where it declares no address. */
function storedSlots(text: string): string[] | null {
  const uri = /^uri-path\s*=\s*"([^"]+)"/m.exec(text)?.[1];
  if (!uri) return null;
  const root = `lar:///${uri}`;
  let records: Array<Record<string, unknown>>;
  try { records = memeticWikitextDeserializer(text, { title: root }) as Array<Record<string, unknown>>; }
  catch { return null; }
  return records.map((r) => String(r["title"] ?? "")).filter((t) => t.startsWith(`${root}#/`) && !t.slice(root.length + 2).includes("/") && !t.includes("#/$"))
    .map((t) => t.slice(root.length));
}

describe("the read gradient's slots are the stored family's", () => {
  test("RED H1: memetic-wikitext.mem (inline-code ahu openers in its prose) reads every top-level slot the family stores", () => {
    const text = readFileSync(carrierAt("api/pono/memetic-wikitext.mem"), "utf8");
    const stored = storedSlots(text)!;
    expect(stored.length).toBeGreaterThan(20);
    expect(carrierSlots(text).map((s) => s.slot)).toEqual(stored);
    expect(carrierSlotText(text, "#/grammar")).not.toBeNull();
  });

  test("RED H1: a quoted closer in inline code closes nothing; a quoted opener opens nothing", () => {
    const text = [
      "<<^ code=`&#x0001;` from=`?` to=`lar:///t/q`>>", "<<^ code=`&#x0002;`>>", "",
      "<<~ ahu slot=`#/a`>>", "", "! a", "", "a closer quoted inline: ``<<~/ahu>>`` and an opener: ``<<~ ahu slot=`#/fake`>>``", "", "<<~/ahu>>", "",
      "<<~ ahu slot=`#/b`>>", "", "! b", "", "<<~/ahu>>", "",
      "<<^ code=`&#x0003;`>>", "",
    ].join("\n");
    expect(carrierSlots(text).map((s) => s.slot)).toEqual(["#/a", "#/b"]);
    expect(carrierSlotText(text, "#/a")).toContain("an opener");
    expect(carrierSlotText(text, "#/b")).toMatch(/^<<~ ahu slot=`#\/b`>>[\s\S]*<<~\/ahu>>\n$/);
  });

  test("WITNESS: for every canon carrier, the scanner's top-level slots equal the stored family's, and no page outgrows a page unless one slot does", () => {
    const off: string[] = [];
    let checked = 0;
    for (const listed of carrierFiles(REPO)) {
      const file = listed.startsWith("/") ? listed : `${REPO}${listed}`;
      const text = readFileSync(file, "utf8");
      const stored = storedSlots(text);
      if (stored === null) continue;
      checked++;
      const read = carrierSlots(text);
      if (read.map((s) => s.slot).join(" ") !== stored.join(" ")) off.push(`${file.slice(REPO.length)}: read ${read.length} of ${stored.length}`);
      const biggest = Math.max(0, ...read.map((s) => s.bytes));
      for (let page = pageCarrier(text, "h".repeat(16), null); ; page = pageCarrier(text, "h".repeat(16), page.next)) {
        const size = new TextEncoder().encode(page.text).length;
        if (size > READ_PAGE_BYTES && size > biggest + 4096) off.push(`${file.slice(REPO.length)}: page ${page.page} carries ${size} bytes`);
        if (!page.next) break;
      }
    }
    expect(off).toEqual([]);
    expect(checked, "the witness reads the canon, never an empty walk").toBeGreaterThan(500);
  });
});


test("a byte-zero oversized slot and its sibling follow the splitter's pages", () => {
  const text = `<<~ ahu slot=\`#/a\`>>\n${"x".repeat(100)}\n<<~/ahu>>\n<<~ ahu slot=\`#/b\`>>\n<<~ ahu slot=\`#/b/nested\`>>\nn\n<<~/ahu>>\n<<~/ahu>>\n`;
  const first = pageCarrier(text, "hash", null, 50);
  expect(first.text).toContain("#/a");
  expect(pageOfSlot(text, "#/a", 50)).toBe(1);
  expect(pageOfSlot(text, "#/b/nested", 50)).toBe(2);
});

test("slot cards carry the first content line whole and count body lines", async () => {
  const { slotHasLines } = await import("../src/read-gradient.js");
  const long = "long ".repeat(60).trim();
  const text = `<<~ ahu slot=\`#/a\`>>\n\n! Heading\n\n${long}\nsecond\n\n<<~/ahu>>\n<<~ ahu slot=\`#/b\`>>\n!! Only heading\n<<~/ahu>>\n`;
  const slots = carrierSlots(text);
  expect(slots[0]?.first).toBe(`Heading · ${long}`);
  expect(slots[0]?.lines).toBe(4);
  expect(slotHasLines(slots)[0]).toContain(`first/4 ~ Heading · ${long}`);
  expect(slots[1]?.first).toBe("Only heading");
});

test("nested slots appear indented on the card and read by their full path", async () => {
  const { memeGradient, slotHasLines } = await import("../src/read-gradient.js");
  const text = '<<~ ahu slot=`#/a`>>\nParent\n<<~ ahu slot=`#/a/b`>>\nChild\n<<~ ahu slot=`#/a/b/c`>>\nGrandchild\n<<~/ahu>>\n<<~/ahu>>\n<<~/ahu>>\n';
  const meme = { text, canonicalHash: "hash" };
  const card = memeGradient(meme, { aperture: "measure" });
  expect(card.slots.map((s) => s.slot)).toEqual(["#/a", "#/a/b", "#/a/b/c"]);
  expect(slotHasLines(card.slots).map((s) => s.match(/^ */)?.[0].length)).toEqual([0, 2, 4]);
  expect(memeGradient(meme, { aperture: "arc", slot: "#/a/b/c" }).text).toBe('<<~ ahu slot=`#/a/b/c`>>\nGrandchild\n<<~/ahu>>\n');
});

test("a tag holding a single ] stays one token", async () => {
  const { tagTokens } = await import("../src/read-gradient.js");
  expect(tagTokens("[[a ] b]] c")).toEqual(["[[a ] b]]", "c"]);
});
