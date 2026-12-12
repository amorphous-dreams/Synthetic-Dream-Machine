/**
 * vessel-end — `lares vessel end [<wait>]`, the node vessel's one end door over its wait board (lar:///waits.stand-on-one-board).
 *
 *   E1 RED  bare, the door prints every wait standing, each with what it waits on, its blocker and its outcome.
 *   E2 RED  named, the door ends that wait (its words joined at the kind) and prints its named outcome; a wait that does not
 *           stand refuses by name and prints what does.
 */
import { expect, test } from "vitest";
import { runVesselEnd, waitNamed, type VesselEndAnswer } from "../src/commands/vessel-end.js";

const MEMPALACE = { wait: "mempalace", waitsOn: "1 call on the mempalace holder (mempalace_search #4)", blocker: null, ends: "every call rejects by the person's words" };

test("E1 RED: bare, the door prints every wait that stands", async () => {
  const said: string[] = [];
  const code = await runVesselEnd([], async (args) => { expect(args).toEqual({}); return { ok: true, answer: { waits: [MEMPALACE, { ...MEMPALACE, wait: "wiki/lar:///ha.ka.ba/bags/notes/wiki", waitsOn: "its teardown ack" }] } }; }, (l) => said.push(l));
  expect(code).toBe(0);
  expect(said).toEqual([
    "lares vessel end mempalace — waits on 1 call on the mempalace holder (mempalace_search #4); its end: every call rejects by the person's words",
    "lares vessel end wiki lar:///ha.ka.ba/bags/notes/wiki — waits on its teardown ack; its end: every call rejects by the person's words",
  ]);
  const none: string[] = [];
  expect(await runVesselEnd([], async () => ({ ok: true, answer: { waits: [] } }), (l) => none.push(l))).toBe(0);
  expect(none).toEqual(["no wait stands on the vessel's board"]);
});

test("E2 RED: named, the door ends the wait with its named outcome; a wait that does not stand refuses by name", async () => {
  const asked: unknown[] = [];
  const said: string[] = [];
  const answer: VesselEndAnswer = { ok: true, ended: "wiki/lar:///w", waitsOn: "its wake (ready, then ea)", blocker: null, ends: "its wait ends by name", outcome: { stood: true } };
  expect(await runVesselEnd(["wiki", "lar:///w"], async (args) => { asked.push(args); return { ok: true, answer }; }, (l) => said.push(l))).toBe(0);
  expect(asked).toEqual([{ wait: "wiki/lar:///w" }]);
  expect(said).toEqual(["ended wiki lar:///w, which waited on its wake (ready, then ea): its wait ends by name", 'outcome: {"stood":true}']);
  const warned: string[] = [];
  expect(await runVesselEnd(["island"], async () => ({ ok: true, answer: { ok: false, refusal: "wait-not-standing", why: "no wait named island stands on the board", waits: [MEMPALACE] } }), () => {}, (l) => warned.push(l))).toBe(2);
  expect(warned[0]).toBe("lares vessel end: wait-not-standing: no wait named island stands on the board");
  expect(warned[1]).toContain("stands: lares vessel end mempalace");
});

test("the argv names a wait by its kind, then the rest as one name", () => {
  expect(waitNamed([])).toBeNull();
  expect(waitNamed(["mempalace"])).toBe("mempalace");
  expect(waitNamed(["wiki", "lar:///ha.ka.ba/bags/notes/wiki"])).toBe("wiki/lar:///ha.ka.ba/bags/notes/wiki");
  expect(waitNamed(["job", "rscript", "couple"])).toBe("job/rscript couple");
});
