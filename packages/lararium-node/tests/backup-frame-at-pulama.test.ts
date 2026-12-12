/**
 * backup-frame-at-pulama — the vessel's custody door under a pūlama cuts a face's body with the root left out, and hands it to
 * the pūlama, which seals it whole; the frame carries no route and no key.
 *
 *   F1  with a grant standing: the door cuts the body to the grant's memory key, the pūlama seals it, and the answer carries the
 *       bundle; the body the vessel handed carries the placeholder seed and never a route.
 *   F2  with no grant: the door refuses `no-backup-grant`, naming `pulama backup N`, and cuts nothing.
 *   F3  a route or a key on a pūlama frame reads as the vessel-held frame and refuses as malformed where it does not fit.
 */
import { EventEmitter } from "node:events";
import type { Socket } from "node:net";
import { describe, expect, test } from "vitest";
import { faceBundleBodyBytes, readFaceBundleBody, type FaceBundleBody } from "@lararium/mesh/face-bundle";
import { custodyFrameHandler } from "../src/custody-frames.js";
import type { CustodyHolder } from "../src/custody-holder.js";
import { ROOT_AT_THE_PULAMA } from "../src/face-bundle-cut.js";

const ROOT_KEY = "ab".repeat(32);
const body: FaceBundleBody = {
  root: { signingKey: ROOT_AT_THE_PULAMA, verifyingKey: ROOT_KEY }, rosterLine: { handleIndex: 0, verifyingKey: ROOT_KEY },
  anchors: { signerDid: "did:key:z6Mk-test", personaKelPrefix: "E-test" }, kel: [], names: {}, faceProofKeys: [], handleBook: { records: [] },
  recoveryContactSet: null, memory: { section: "", holds: [] }, addressSecret: "cd".repeat(32),
};

function door(opts: { granted: boolean }) {
  const cutTo: string[] = [];
  const sealed: string[] = [];
  const handle = custodyFrameHandler({
    holder: { isUnlocked: () => true } as unknown as CustodyHolder,
    testScratch: false, standing: () => "hearth", recompose: async () => ({ standing: "hearth" }), onLog: () => {},
    backupBody: async (face, memoryTo) => {
      cutTo.push(Buffer.from(memoryTo).toString("hex"));
      return { body, holds: [], face: { handleIndex: face, verifyingKey: ROOT_KEY }, carries: { keyEvents: 0, faceProofKeys: 0, handleBookRecords: 0, petname: false, handle: false, recoveryContacts: 0 } };
    },
    pulama: {
      standing: () => ({ session: true, waits: null }), dial: async () => ({ session: true, waits: null }), litSet: () => [0], tellWorn: async () => {},
      backupKey: async () => (opts.granted ? "11".repeat(32) : null),
      backupSeal: async (_ordinal, b) => { sealed.push(b); return Buffer.from("the-whole-bundle").toString("base64"); },
    },
  });
  const send = (frame: unknown): Promise<Record<string, unknown>> => new Promise((resolve) => {
    const sock = Object.assign(new EventEmitter(), { end: (line: string) => resolve(JSON.parse(line) as Record<string, unknown>) }) as unknown as Socket;
    handle(frame, sock);
  });
  return { send, cutTo, sealed };
}

describe("the custody door's backup under a pūlama", () => {
  test("F1 the door cuts to the grant's memory key and the pūlama seals the bundle whole", async () => {
    const d = door({ granted: true });
    const a = await d.send({ op: "backup", credentials: [], face: 0 });
    expect(a).toMatchObject({ op: "backup", bundle: Buffer.from("the-whole-bundle").toString("base64"), face: { handleIndex: 0 } });
    expect(d.cutTo).toEqual(["11".repeat(32)]);
    const handed = readFaceBundleBody(Uint8Array.from(Buffer.from(d.sealed[0]!, "base64")));
    expect(handed?.root.signingKey).toBe(ROOT_AT_THE_PULAMA);
    expect(Buffer.from(faceBundleBodyBytes(body)).toString("base64")).toBe(d.sealed[0]);
  });

  test("F2 with no grant the door refuses by name and cuts nothing", async () => {
    const d = door({ granted: false });
    const a = await d.send({ op: "backup", credentials: [], face: 0 });
    expect(a).toMatchObject({ op: "backup", status: "error", refusal: { reason: "no-backup-grant" } });
    expect(String(a["errorMessage"])).toContain("tools/lares-container.sh pulama backup 0");
    expect(d.cutTo).toEqual([]);
  });

  test("F3 a frame carrying a key reads as the vessel-held frame", async () => {
    const d = door({ granted: true });
    expect(await d.send({ op: "backup", credentials: [], face: 0, key: "00".repeat(32) })).toMatchObject({ status: "error", refusal: { reason: "bad-custody-frame" } });
    expect(d.cutTo).toEqual([]);
  });
});
