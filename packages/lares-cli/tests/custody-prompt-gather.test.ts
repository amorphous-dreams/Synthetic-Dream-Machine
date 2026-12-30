/**
 * custody-prompt-gather — what a person reads while a route gathers: a blank extra passphrase skips with its reason
 * named, and a paper pin warns against every digital copy before it asks the sheet back.
 */
import { afterEach, expect, test, vi } from "vitest";
import * as secretPrompt from "../src/prompt-secret.js";
import * as custodyPrompt from "../src/custody-prompt.js";

afterEach(() => { vi.restoreAllMocks(); });

test("gathering skips a blank extra passphrase and explains the multi-pin question", async () => {
  vi.spyOn(secretPrompt, "canPromptSecret").mockReturnValue(true);
  vi.spyOn(secretPrompt, "promptSecret").mockResolvedValueOnce("held phrase").mockResolvedValueOnce("");
  const lines = vi.spyOn(secretPrompt, "promptLine").mockResolvedValueOnce("y").mockResolvedValueOnce("n");
  const output = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  expect(await custodyPrompt.gatherCredentials("test", { kind: "vessel" }, { route: "passphrase" })).toEqual([{ kind: "passphrase", passphrase: "held phrase" }]);
  expect(lines.mock.calls[0]?.[0]).toBe("Did you seal this with a second passphrase too? [y/N]: ");
  expect(output.mock.calls.map((c) => String(c[0])).join("")).toContain("blank extra passphrase skipped");
});

test("paper pin warns against digital copies before asking the sheet back", async () => {
  vi.spyOn(secretPrompt, "canPromptSecret").mockReturnValue(true);
  let printed = "";
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => { printed += String(chunk); return true; });
  vi.spyOn(secretPrompt, "promptSecret").mockImplementation(async () => {
    expect(printed).toContain("Never paste these words anywhere: no chat, no notes app, no screenshot");
    return /sheet 1: ([^\n]+)/.exec(printed)![1]!;
  });
  expect((await custodyPrompt.gatherNewSlot("test", "paper")).pins).toHaveLength(1);
});

test("a passphrase-only founding route asks no menu: it says the route and reads the passphrase alone", async () => {
  vi.spyOn(secretPrompt, "canPromptSecret").mockReturnValue(true);
  let printed = "";
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => { printed += String(chunk); return true; });
  const lines = vi.spyOn(secretPrompt, "promptLine");
  vi.spyOn(secretPrompt, "promptSecretConfirmed").mockResolvedValue("one phrase");
  const slots = await custodyPrompt.gatherFoundingRoute({ passphraseOnly: "the keeper's light takes a passphrase" });
  expect(lines).not.toHaveBeenCalled();
  expect(printed).toContain("the route binds a passphrase (the keeper's light takes a passphrase)");
  expect(slots).toHaveLength(1);
  expect(slots[0]?.pins[0]).toMatchObject({ kind: "passphrase" });
});
