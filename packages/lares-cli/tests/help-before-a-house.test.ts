/** Help before a house stands: the seed this copy ships renders a door's own page, and an answering house still speaks for itself. */
import { afterEach, expect, test, vi } from "vitest";
import { renderSpan, doorHelpSpan, renderCommandHelp } from "../src/command-help.js";
import { doorRoad, seatHouseAsk } from "../src/house-door.js";

const road = { ...doorRoad };
afterEach(() => { Object.assign(doorRoad, road); seatHouseAsk(null); vi.restoreAllMocks(); });
const noHouse = (): void => { Object.assign(doorRoad, { inside: () => false, input: () => null }); };

test("where no house answers, the founding page comes whole from the shipped seed, and says so", async () => {
  noHouse();
  const said: string[] = [];
  vi.spyOn(console, "log").mockImplementation((line: string) => { said.push(line); });
  expect(await renderCommandHelp(["found"], renderSpan)).toBe(true);
  const text = said.join("\n");
  for (const part of ["usage: lares found", "lares found hearth=true name=", "Refuses (each with its cure):", "No house answers here"]) expect(text).toContain(part);
  expect(text).not.toContain("<<");
  expect(await renderCommandHelp(["no", "such", "door"], renderSpan), "a door no page spells stays unknown").toBe(false);
});

test("a house that answers and refuses keeps its own refusal: the seed never speaks over it", async () => {
  seatHouseAsk((async () => ({ status: "error", errorMessage: "the herm sleeps" })) as never);
  const said = await renderSpan(doorHelpSpan(["found"]));
  expect(said.ok).toBe(false);
  expect(JSON.stringify(said)).toContain("the herm sleeps");
});
