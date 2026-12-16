/**
 * meme-grade — the backstop's read half, lifted (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo#/passes `grade`): one grader
 * over a composed root reads, writes nothing, and answers the same codes the backstop's Alert rail carries.
 */
import { describe, expect, test } from "vitest";
import { gradeComposedRoot } from "../src/meme-grade.js";
import type { TiddlerFields } from "../src/deserializer.js";

const URI = "lar:///t/x";
const meme = (body: string): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/x"\n\`\`\`\n\n${body}\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

function sinkOf(): { titles(): string[]; read(t: string): TiddlerFields | undefined } {
  const store = new Map<string, TiddlerFields>();
  return { titles: () => [...store.keys()], read: (t) => store.get(t) };
}

describe("the lifted grader", () => {
  test("a composed root that holds together grades null", async () => {
    expect(await gradeComposedRoot(URI, meme("<<~ ahu slot=`#/a`>>\n\n! a\n\n<<~/ahu>>\n"), sinkOf())).toBeNull();
  });
  test("an unclosed ahu and a stray closer raise their named codes", async () => {
    const open = await gradeComposedRoot(URI, meme("<<~ ahu slot=`#/a`>>\n\n! a\n\nno closer\n"), sinkOf());
    expect(open?.codes).toContain("ahu-unbalanced-open");
    const orphan = await gradeComposedRoot(URI, meme("! a\n\n<<~/ahu>>\n"), sinkOf());
    expect(orphan?.codes).toContain("ahu-orphan-close");
  });
});
