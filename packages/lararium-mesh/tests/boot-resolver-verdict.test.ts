import { expect, test } from "vitest";
import { bootFaultVerdict, unavailableVerdict } from "../src/boot-resolver.js";
test("only a private terminal observation supports absence; an own write keeps its read pending", () => {
  expect(unavailableVerdict({ tideline: "mesh-shared", awaitingOwnWrite: false })).toBe("wait");
  expect(unavailableVerdict({ tideline: "hearth-private", awaitingOwnWrite: true })).toBe("wait");
  expect(unavailableVerdict({ tideline: "hearth-private", awaitingOwnWrite: false })).toBe("terminal");
  const v = bootFaultVerdict({ reason: "terminal", label: "control", url: "automerge:real" });
  expect(v.reason).toBe("doc-unavailable"); expect(v.message).toContain("automerge:real");
  expect(v.message.indexOf("vessel read vessel")).toBeLessThan(v.message.indexOf("restore a known-good carrier"));
});
