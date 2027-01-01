/**
 * PERSONA NEW POURS ITS FACE (reorg, the founding law, ruled 2026-12-09): a face born on a standing vessel wears ONCE with
 * `settle: true`, so the vessel answers after its pool catch-up ran every leaf of `faces/<pet name>/` through INGEST, then the
 * face worn before wears again. The pour's idempotence rests on the INGEST verb (founding-ingest-idempotent, tw5): a second
 * catch-up over the same tree lands nothing and adds no heads.
 */
import { describe, test, expect } from "vitest";
import { litPourLines } from "../src/commands/wear.js";
import { pourFoundedFace } from "../src/face-pours.js";

const WHOLE = { leaves: [{ leaf: "faces/heron/", reading: { landed: 3, refused: [], standsOff: [], unanswered: 0 } }, { leaf: "realms/other/wikis/other", outside: "no seat" }] };

type Frame = Record<string, unknown>;
const fakeDoor = (answers: (frame: Frame) => Frame | null) => {
  const sent: Frame[] = [];
  const send = async (frame: Frame): Promise<Frame | null> => { sent.push(frame); return answers(frame); };
  return { sent, send: send as never };
};

const noLanding = async (): Promise<Record<string, never>> => ({});

describe("persona new pours its face, then wears the prior face again", () => {
  test("RED: a settle wear onto the new face, then a plain wear back onto the face worn before", async () => {
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 0 } : { op: "wear", face: f["face"], held: true, ...(f["settle"] === true ? { pour: WHOLE } : {}) });
    expect(await pourFoundedFace(2, door.send, noLanding)).toEqual({ poured: true, landed: 3, leaves: 2, outside: 1, wornAgain: 0 });
    // A leaf read outside asks the settle once more after the household landing, on the same face.
    expect(door.sent).toEqual([{ op: "census" }, { op: "wear", face: 2, yes: true, settle: true, returns: 0 }, { op: "wear", face: 0, yes: true }, { op: "wear", face: 2, yes: true, settle: true, returns: 0 }, { op: "wear", face: 0, yes: true }]);
  });

  test("RED: household scope by default: a realm leaf the cap kept out pours once the household seats land and the settle asks again", async () => {
    const seated = { leaves: [WHOLE.leaves[0]!, { leaf: "realms/kahu/wikis/kahu", reading: { landed: 2, refused: [], standsOff: [], unanswered: 0 } }] };
    let landed = 0;
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 0 }
      : { op: "wear", face: f["face"], held: true, ...(f["settle"] === true ? { pour: landed > 0 ? seated : WHOLE } : {}) });
    expect(await pourFoundedFace(1, door.send, async () => { landed++; return {}; })).toEqual({ poured: true, landed: 5, leaves: 2, outside: 0, wornAgain: 0 });
    expect(landed).toBe(1);
  });

  test("RED: a realm leaf a sibling minted reads unheld under the new face (its catalog names it nowhere yet): the household seats land under the face worn before, which owns the realm, then the new face settles again and pours it", async () => {
    const unheld = { leaves: [WHOLE.leaves[0]!, { leaf: "realms/kahu/wikis/kahu", unheld: "the island holds no wiki \"kahu\" after the pour's mint (wiki-act: no-such-bag)" }] };
    const seated = { leaves: [WHOLE.leaves[0]!, { leaf: "realms/kahu/wikis/kahu", reading: { landed: 1, refused: [], standsOff: [], unanswered: 0 } }] };
    let landed = 0, wornAtLanding: unknown = null, worn: unknown = 0;
    const door = fakeDoor((f) => {
      if (f["op"] === "census") return { op: "census", worn: 0 };
      worn = f["face"];
      return { op: "wear", face: f["face"], held: true, ...(f["settle"] === true ? { pour: landed > 0 ? seated : unheld } : {}) };
    });
    expect(await pourFoundedFace(1, door.send, async () => { landed++; wornAtLanding = worn; return {}; })).toEqual({ poured: true, landed: 4, leaves: 2, outside: 0, wornAgain: 0 });
    expect(wornAtLanding).toBe(0);
    expect(door.sent).toEqual([{ op: "census" }, { op: "wear", face: 1, yes: true, settle: true, returns: 0 }, { op: "wear", face: 0, yes: true }, { op: "wear", face: 1, yes: true, settle: true, returns: 0 }, { op: "wear", face: 0, yes: true }]);
  });

  test("CONTROL: a pour with no leaf outside lands no household seats and settles once", async () => {
    let landed = 0;
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 0 } : { op: "wear", face: f["face"], held: true, ...(f["settle"] === true ? { pour: { leaves: [WHOLE.leaves[0]!] } } : {}) });
    expect(await pourFoundedFace(1, door.send, async () => { landed++; return {}; })).toMatchObject({ poured: true, outside: 0 });
    expect(landed).toBe(0);
    expect(door.sent.filter((f) => f["settle"] === true)).toHaveLength(1);
  });

  test("CONTROL: a refused wear pours nothing and moves no mount back", async () => {
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 0 } : { op: "wear", status: "error", errorMessage: "face-not-open" });
    expect(await pourFoundedFace(1, door.send, noLanding)).toEqual({ poured: false, why: "face-not-open" });
    expect(door.sent.filter((f) => f["op"] === "wear")).toHaveLength(1);
  });

  test("RED: a pour whose outcome reads torn answers no pour, naming each leaf's reason, and still wears the prior face again", async () => {
    const torn = { leaves: [
      { leaf: "faces/heron/", failed: "the island refused the wave" },
      { leaf: "realms/forge/wikis/benches", unheld: "the island holds no wiki \"benches\" after the pour's mint (no-such-bag)" },
      { leaf: "realms/herm/wikis/herm", reading: { landed: 1, refused: [{ uri: "T", why: "non-NFC bytes" }], standsOff: [], unanswered: 0 } },
    ] };
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 0 } : { op: "wear", face: f["face"], held: true, ...(f["settle"] === true ? { pour: torn } : {}) });
    const r = await pourFoundedFace(2, door.send, noLanding);
    expect(r.poured).toBe(false);
    expect(r).toMatchObject({ landed: 1, leaves: 3, wornAgain: 0 });
    expect(r.poured === false && r.reasons).toEqual([
      "faces/heron/: the pour failed (the island refused the wave)",
      "realms/forge/wikis/benches: the island holds no wiki \"benches\" after the pour's mint (no-such-bag)",
      "realms/herm/wikis/herm: 1 carrier(s) refused (T: non-NFC bytes)",
    ]);
  });

  test("RED: a settled wear that names no outcome answers no pour, never success", async () => {
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 2 } : { op: "wear", face: 2, held: true, already: true });
    expect(await pourFoundedFace(2, door.send, noLanding)).toMatchObject({ poured: false, why: expect.stringMatching(/no pour outcome/) });
  });

  test("CONTROL: the face already worn pours in place and wears nothing again", async () => {
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 1 } : { op: "wear", face: 1, held: true, already: true, pour: WHOLE });
    expect(await pourFoundedFace(1, door.send, noLanding)).toEqual({ poured: true, landed: 3, leaves: 2, outside: 1 });
    // its outside leaf asks the settle once more on the same face; no wear turns back
    expect(door.sent.filter((f) => f["op"] === "wear").every((f) => f["face"] === 1)).toBe(true);
  });
  test("share landing failure fails the pour and still restores the prior face", async () => {
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 0 }
      : { op: "wear", ...(f["settle"] ? { pour: WHOLE } : {}) });
    expect(await pourFoundedFace(1, door.send, async () => { throw new Error("share-apply refused"); }))
      .toMatchObject({ poured: false, why: "household share landing: share-apply refused", wornAgain: 0 });
    expect(door.sent.at(-1)).toEqual({ op: "wear", face: 0, yes: true });
  });

  test("RED: a share that waits for a person's hand tears no pour: the face's own leaves stand whole and the answer says what waits; CONTROL: an unheld leaf still reads torn", async () => {
    const stand = (pour: unknown) => fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 0 } : { op: "wear", ...(f["settle"] ? { pour } : {}) });
    const refuse = async (): Promise<never> => { throw new Error("share-needs-hand: the vessel refused this landing"); };
    const whole = await pourFoundedFace(1, stand(WHOLE).send, refuse);
    expect(whole).toEqual({ poured: true, landed: 3, leaves: 2, outside: 1, wornAgain: 0, waitsForHand: true });
    // The gate's own two codes say the same: no person's hand read behind this landing, so it waits for one.
    for (const code of ["hand-unattested", "hand-act-only"]) expect(await pourFoundedFace(1, stand(WHOLE).send, async () => { throw new Error(`${code}: the vessel refused this landing on ana@daemon's session; nothing ran`); })).toEqual(whole);
    expect(litPourLines({ rest: 0, whole: true, faces: [{ handleIndex: 1, petname: "heron", relation: "r", pour: whole }] }).out[0]).toMatch(/heron@daemon poured whole: .*1 realm leaf\(s\) belong to other faces and wait for a person's hand/);
    expect(await pourFoundedFace(1, stand({ leaves: [WHOLE.leaves[0]!, { leaf: "realms/kahu/wikis/kahu", unheld: "no-such-bag" }] }).send, refuse)).toMatchObject({ poured: false, why: expect.stringContaining("no-such-bag") });
  });

  test("a folder that waits for its wiki rides a whole pour's answer, in its own line", async () => {
    const waits = [{ folder: "personal/notes/", why: "no wiki \"notes\" stands for this face yet" }];
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 1 } : { op: "wear", ...(f["settle"] ? { pour: { leaves: [{ leaf: "faces/heron/", reading: { ...WHOLE.leaves[0]!.reading!, waits } }] } } : {}) });
    const pour = await pourFoundedFace(1, door.send, noLanding);
    expect(pour).toMatchObject({ poured: true, landed: 3, waits: [expect.stringContaining("personal/notes/")] });
    const lines = litPourLines({ rest: 1, whole: true, faces: [{ handleIndex: 1, petname: "heron", relation: "r", pour }] });
    expect(lines.err).toEqual([]);
    expect(lines.out.join("\n")).toMatch(/poured whole[\s\S]*personal\/notes\/" waits, whole on the disk/);
  });

  test("an unanswered share landing fails the pour", async () => {
    const door = fakeDoor((f) => f["op"] === "census" ? { worn: 0 } : { pour: WHOLE });
    expect(await pourFoundedFace(1, door.send, async () => null)).toMatchObject({ poured: false, why: "household share landing: share-apply received no vessel answer", wornAgain: 0 });
  });

  test.each([null, { status: "error", errorMessage: "face-dark" }, { switchRefused: "shore-unwritten" }])("restoration failure fails a whole pour: %j", async (back) => {
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 2 }
      : f["face"] === 2 ? back : { op: "wear", pour: { leaves: [WHOLE.leaves[0]!] } });
    expect(await pourFoundedFace(1, door.send, noLanding)).toMatchObject({ poured: false, why: expect.stringMatching(/restore h2:/) });
  });

  test("a failed wear to the realm owner never lands household shares under the wrong face", async () => {
    let lands = 0;
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 0 }
      : f["face"] === 0 ? { status: "error", errorMessage: "face-dark" } : { pour: WHOLE });
    expect(await pourFoundedFace(1, door.send, async () => { lands++; })).toMatchObject({ poured: false, why: "restore h0: face-dark" });
    expect(lands).toBe(0);
  });

});
