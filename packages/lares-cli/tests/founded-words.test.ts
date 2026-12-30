/** A person who just founded a house reads what they made, what to keep safe and one line to type, with none of the house's own trade words. */
import { expect, test } from "vitest";
import { foundedWords } from "../src/commands/found.js";

const FRESH = { name: "Maile", nexus: "Eabc", seat: "ab-cd", faces: ["Kai"], cardPrinted: true, keeper: false, restored: null };

test("a fresh house names its person, the papers to keep and the one line to type next", () => {
  const said = foundedWords(FRESH).join("\n");
  expect(said).toMatch(/^Your house stands, Maile\./);
  expect(said).toContain("Also here:    Kai");
  expect(said).toContain("the papers you wrote");
  expect(said.match(/Next, type: +lares up$/gm)).toHaveLength(1);
  expect(said).toContain("the passphrase you just chose");
  expect(said).not.toMatch(/INGEST|torn|pūlama|vessel cuts|floor|pour/);
});

test("under a key keeper the next line waits for the keeper, and a returned face hears its own news", () => {
  expect(foundedWords({ ...FRESH, keeper: true }).join("\n")).not.toContain("Next, type");
  const back = foundedWords({ ...FRESH, cardPrinted: false, faces: [], restored: ["one wiki came back"] }).join("\n");
  expect(back).toMatch(/^Your house stands again/);
  expect(back).toContain("one wiki came back");
  expect(back).not.toContain("papers");
});
