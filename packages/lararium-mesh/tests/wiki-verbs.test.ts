/** wiki-verbs: the wiki verbs' one body: a person's remount clears a failed mount, and a face's holds get written and seated again. */
import { describe, expect, test } from "vitest";
import { wikiVerbs, type WikiVerbPorts } from "../src/wiki-verbs.js";
import { HOLD_LIST_TITLE, readHoldList } from "../src/hold-list.js";
import type { FaceRecordDoor } from "../src/face-record-door.js";
import type { WikiActivationCap } from "../src/wiki-activation.js";

/** A vessel over a pool where `stuck` refuses until its failure streak clears, with `shelf` as the face's records. */
function vessel(shelf: Map<string, string> | null, stuck = new Set<string>()) {
  const holds = new Map<string, Set<string>>();
  const activation = {
    grant: { activationCap: 4, holdBudget: 4 },
    ensureActive: async (id: string) => stuck.has(id) ? { ok: false, cause: "mount-failed", detail: id } : { ok: true },
    hold: async (id: string, holder: string) => { holds.set(holder, (holds.get(holder) ?? new Set()).add(id)); return { ok: true }; },
    release: (id: string, holder: string) => { holds.get(holder)?.delete(id); },
    held: (holder: string) => [...(holds.get(holder) ?? [])],
  } as unknown as WikiActivationCap;
  const records: FaceRecordDoor | null = shelf && {
    read: async (title) => shelf.has(title) ? { tiddler: { title, text: shelf.get(title)! } } : null,
    write: async (title, text) => { shelf.set(title, text); },
  };
  const ports: WikiVerbPorts = {
    activation: () => activation, pool: () => ({ forgetMountFailures: (id) => { stuck.delete(id); }, inspect: () => [] }),
    holder: () => "wearer", records: () => records,
  };
  return { verbs: wikiVerbs(ports), held: () => activation.held("wearer") };
}
const listed = (shelf: Map<string, string>) => readHoldList({ tiddler: { title: HOLD_LIST_TITLE, text: shelf.get(HOLD_LIST_TITLE) ?? "" } });

describe("wikiVerbs", () => {
  test("wiki-switch with remount clears a failed mount; without it the failure stands", async () => {
    const { verbs } = vessel(null, new Set(["notes"]));
    expect(await verbs.switch({ slug: "notes" })).toMatchObject({ active: false, cause: "mount-failed" });
    expect(await verbs.switch({ slug: "notes", remount: true })).toMatchObject({ active: true });
  });

  test("holds get written to the face's list and seated again at the next boot", async () => {
    const shelf = new Map<string, string>();
    const first = vessel(shelf);
    await first.verbs.hold({ slug: "notes" });
    await first.verbs.hold({ slug: "yard" });
    await first.verbs.release({ slug: "yard" });
    expect(listed(shelf)).toEqual(["notes"]);
    const next = vessel(shelf);
    await next.verbs.seat();
    expect(next.held()).toEqual(["notes"]);
  });

  test("two racing holds each read the other's landing", async () => {
    const shelf = new Map<string, string>();
    const { verbs } = vessel(shelf);
    await Promise.all([verbs.hold({ slug: "a" }), verbs.hold({ slug: "b" })]);
    expect(listed(shelf)).toEqual(["a", "b"]);
  });
});
