import { afterEach, expect, test } from "vitest";
import { faceWho, petNameOn, speakFacesBy } from "../src/face-who.js";
import { classifyLogLine } from "../src/shore-log.js";
import type { FaceLabel } from "../src/face-label.js";

const label = (petname: string, handleIndex: number): FaceLabel => ({ schema: "lar-face-label", relation: petname, petname, handleIndex });
afterEach(() => speakFacesBy(() => null));

test("a line names a face by its pet name, and a handle shows only where the shelf gives no one name", () => {
  speakFacesBy((n) => petNameOn([label("engineer", 1), label("old", 2), label("new", 2)], n));
  expect(faceWho(1)).toBe("engineer@daemon");
  expect(faceWho(2), "two labels that disagree name nobody").toBe("h2");
  expect(faceWho(3)).toBe("h3");
});

test("a log line about a named face keeps that face as its subject", () => {
  speakFacesBy(() => "engineer");
  expect(classifyLogLine(`[seat] face ${faceWho(1)} waits`)?.subject).toBe("engineer@daemon");
  speakFacesBy(() => null);
  expect(classifyLogLine(`[seat] face ${faceWho(1)} waits`)?.subject).toBe("h1");
});
