/**
 * recovery-contact-speech — enrolment says aloud what the word "recovery contact" does not, and the help glosses
 * "your Handle" at first use (operator, 2026-10-31: "Approve recovery contact, and during this rewrite we should use
 * Handle (& explain it) over 'name'"; "2 of 3").
 */
import { describe, test, expect } from "vitest";
import { recoveryContactEnrolmentSpeech } from "../src/commands/persona.js";

describe("what recovery-contact enrolment says", () => {
  test("two of these three, together, can restore your Handle, with the Handle glossed", () => {
    const spoken = recoveryContactEnrolmentSpeech().join("\n");
    expect(spoken).toContain("two of these three, together, can restore your Handle");
    expect(spoken).toContain("your Handle: the public card your face publishes, recognised by its own key");
    expect(spoken.toLowerCase()).not.toContain("guardian");
  });

});
