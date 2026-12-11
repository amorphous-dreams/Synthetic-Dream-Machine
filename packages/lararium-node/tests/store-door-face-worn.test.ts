/**
 * The store door binds each face entry to the face the session wore: main's delegate hands the entry the session's ordinal
 * as main booked it (`VerbContext.worn`), and an entry naming another face refuses, never acting as that face. A face entry
 * that rode no session refuses; a place entry needs none.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { storeDoorReactors, STORE_DOOR_FACE_VERBS } from "../src/store-door-verbs.js";

// Every entry resolves its homes under a scratch LAR_ROOT, so an entry that runs (the parent's leak) writes nowhere real.
const roots: string[] = [];
const priorRoot = process.env["LAR_ROOT"];
afterEach(() => {
  if (priorRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = priorRoot;
  for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true });
});

function door() {
  const root = mkdtempSync(join(tmpdir(), "store-door-worn-")); roots.push(root);
  process.env["LAR_ROOT"] = root;
  return storeDoorReactors({ storageDir: join(root, "store"), sealHome: join(root, "seal"), repo: {} as never });
}
const ATOM_1 = `0x${"b1".repeat(32)}`;
const ctxOf = (worn?: { ordinal: number; presenter: string }) => ({
  daemon: {} as never, invocation: { requestId: "r-worn", args: {}, requestedBy: ATOM_1 } as never,
  cap: async () => ({ ok: true }), local: true, ...(worn ? { worn } : {}),
}) as never;
// A realm no cabal-face accepts: the entry refuses it by its own words once the binding lets it through.
const BAD_REALM = { realm: "not-a-realm" };

test("RED: a session wearing face 1 that names face 0 refuses face-record-other-face; CONTROL: naming its own face, or none, reaches the entry", async () => {
  const entries = door();
  const worn = { ordinal: 1, presenter: ATOM_1 };
  expect(await entries["cabal-face"]({ ...BAD_REALM, face: 0 }, ctxOf(worn))).toMatchObject({ refused: expect.stringMatching(/face-record-other-face/) });
  expect(await entries["raise-sign"]({ challengeText: "x", handleIndex: 0 }, ctxOf(worn))).toMatchObject({ refused: expect.stringMatching(/face-record-other-face/) });
  expect(await entries["cabal-face"]({ ...BAD_REALM, face: 1, handleIndex: 0 }, ctxOf(worn))).toMatchObject({ refused: expect.stringMatching(/face-record-other-face/) });
  // CONTROL: the entry's own refusal (a malformed realm) proves the binding admitted the session's face.
  expect(await entries["cabal-face"]({ ...BAD_REALM, face: 1 }, ctxOf(worn))).toMatchObject({ refused: expect.stringMatching(/64-hex/) });
  expect(await entries["cabal-face"]({ ...BAD_REALM }, ctxOf(worn))).toMatchObject({ refused: expect.stringMatching(/64-hex/) });
});

test("RED: a face entry that rode no session refuses face-record-rides-a-session, whatever face it names; CONTROL: a place entry runs", async () => {
  const entries = door();
  for (const args of [{ ...BAD_REALM }, { ...BAD_REALM, face: 0 }, { ...BAD_REALM, face: 1 }]) {
    expect(await entries["cabal-face"](args, ctxOf())).toMatchObject({ refused: expect.stringMatching(/face-record-rides-a-session/) });
  }
  expect(await entries["seal-home-refold"]({}, ctxOf())).toEqual({ verb: "seal-home-refold", attempted: false, refolded: false });
});

test("every face entry takes the binding: none reaches its command under another face's name", async () => {
  const entries = door();
  const worn = { ordinal: 1, presenter: ATOM_1 };
  const leaked: string[] = [];
  expect(STORE_DOOR_FACE_VERBS.size).toBeGreaterThan(20);           // silent-zero guard: the set the sweep reads
  for (const verb of STORE_DOOR_FACE_VERBS) {
    const r = await entries[verb]({ face: 0 }, ctxOf(worn)).catch((e: Error) => ({ threw: e.message }));
    if (!/face-record-other-face/.test(String((r as { refused?: string }).refused ?? ""))) leaked.push(`${verb}: ${JSON.stringify(r).slice(0, 120)}`);
  }
  expect(leaked).toEqual([]);
});

test("RED: the relay entries that read a face are face entries: another face refuses, no session refuses; CONTROL: rotate stays a place entry", async () => {
  const entries = door();
  const worn = { ordinal: 1, presenter: ATOM_1 };
  for (const verb of ["intent-relay-enable", "intent-relay-disable", "intent-relay-status"] as const) {
    expect(STORE_DOOR_FACE_VERBS.has(verb), verb).toBe(true);
    expect(await entries[verb]({ face: 0 }, ctxOf(worn))).toMatchObject({ refused: expect.stringMatching(/face-record-other-face/) });
    expect(await entries[verb]({}, ctxOf())).toMatchObject({ refused: expect.stringMatching(/face-record-rides-a-session/) });
    // CONTROL: the session's own face passes the binding and reaches the relay's own reading (this scratch root holds no face).
    const own = await entries[verb]({}, ctxOf(worn)).catch((e: Error) => ({ threw: e.message }));
    expect(JSON.stringify(own)).not.toMatch(/face-record-/);
  }
  expect(STORE_DOOR_FACE_VERBS.has("intent-relay-rotate")).toBe(false);
});

test("RED: the feed is a face entry on main (the bond and the ask never leave it); CONTROL: cabal-face answers no bond", async () => {
  const entries = door();
  expect(STORE_DOOR_FACE_VERBS.has("cabal-feed" as never)).toBe(true);
  expect(await (entries as Record<string, (a: unknown, c: unknown) => Promise<unknown>>)["cabal-feed"]!({ realm: "ab".repeat(32) }, ctxOf()))
    .toMatchObject({ refused: expect.stringMatching(/face-record-rides-a-session/) });
});
