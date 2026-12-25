import { afterEach, expect, test } from "vitest";
import { faceWho, handleWho, petNameOn, speakFacesBy } from "../src/face-who.js";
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

test("a caller that read the pet name hands it in, and a record's handle word speaks as its face", () => {
  speakFacesBy((n) => (n === 1 ? "engineer" : null));
  expect(faceWho(4, "referee"), "a name the shelf holds not yet").toBe("referee@daemon");
  expect(faceWho(1, null)).toBe("engineer@daemon");
  expect(handleWho("h1")).toBe("engineer@daemon");
  expect(handleWho("1")).toBe("engineer@daemon");
  expect(handleWho("h3")).toBe("h3");
  expect(handleWho("referee"), "a word that names no handle stands as it came").toBe("referee");
});

test("a log line about a named face keeps that face as its subject", () => {
  speakFacesBy(() => "engineer");
  expect(classifyLogLine(`[seat] face ${faceWho(1)} waits`)?.subject).toBe("engineer@daemon");
  speakFacesBy(() => null);
  expect(classifyLogLine(`[seat] face ${faceWho(1)} waits`)?.subject).toBe("h1");
});
