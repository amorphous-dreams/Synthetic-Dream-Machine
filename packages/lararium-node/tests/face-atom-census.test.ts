import { describe, expect, it } from "vitest";
import { carrierTable } from "../src/vault-carriers.js";
import { faceAtomGroupFile } from "../src/face-atom-store.js";
import { faceAnchorGroupFile } from "../src/face-anchor-store.js";

const CUSTODY_ID = "ab".repeat(16);

describe("the face atom carrier", () => {
  it("rests as a face-hot, local D record named by a group digest", () => {
    const record = carrierTable().find((candidate) => candidate.record === "face-atom");
    expect(record).toBeDefined();
    expect(record).toMatchObject({
      home: "identity", custody: "face-hot", keyClass: "device-minted",
      writer: "face-atom-store", bundle: "stays",
      target: { classes: ["D"], lead: false, joint: null },
    });
    const match = record!.match.exec(`faces/${CUSTODY_ID}/face-atom-g${"a".repeat(64)}.bin`);
    expect(match).not.toBeNull();
    expect(record!.name(match!)).toBe(`face-atom-g${"a".repeat(64)}`);
    expect(record!.face(match!)).toBe(`group:${"a".repeat(64)}`);
    const named = faceAtomGroupFile("clear-persona-group");
    expect(named).toMatch(/^face-atom-g[0-9a-f]{64}\.bin$/);
    expect(named).not.toContain("clear-persona-group");
    expect(record!.match.test(`faces/${CUSTODY_ID}/${named}`)).toBe(true);
  });
});

describe("the face anchor carrier", () => {
  it("CONTROL: rests as a local D record named by the PersonaGroup digest", () => {
    const record = carrierTable().find((candidate) => candidate.record === "face-anchor");
    const file = faceAnchorGroupFile("clear-persona-group");
    expect(file).toMatch(/^face-anchor-g[0-9a-f]{64}\.json$/);
    expect(file).not.toContain("clear-persona-group");
    expect(record).toMatchObject({ home: "identity", custody: "face-hot", keyClass: "device-minted", writer: "face-anchor-store", bundle: "stays" });
    expect(record!.match.test(`faces/${CUSTODY_ID}/${file}`)).toBe(true);
  });
});
