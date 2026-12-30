/** A RENAME: the record moves with its links and leaves a forwarder, or refuses and nothing moves. `a-rename-lands-as-one` holds the one-change law. */
import { beforeEach, describe, expect, test } from "vitest";
import type { Rig } from "./door-rig.js";
import { CANON, DAEMON, MEME, PERSONAL, only, reader, rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

let r: Rig;
const A_SLOT = `${MEME}#/a`, TO = "lar:///t/y";
const refused = (refusal: string): Record<string, unknown> => ({ decision: "refused", refusal });

describe.skipIf(wikiSkip)(`a rename${skipNote}`, () => {
  beforeEach(async () => { r = await rig({ shore: true, personal: true, relink: true }); });

  test("carries every link to the new title, its own among them; the old title forwards there", async () => {
    await r.seat(DAEMON, { title: "Hub", text: "the hub", tags: "Hub keep", status: "kept" }, { title: "Shelf", list: "[[Hub]] Other" }, { title: "Prose", type: "text/vnd.tiddlywiki", text: "see [[Hub]] here" }, { title: "Bystander", tags: "keep" });
    const out = await r.rename({ title: "Hub", to: "Hub Two" });
    expect(out).toMatchObject({ decision: "renamed", forwarder: "Hub" });
    expect([...out["relinked"]].sort()).toEqual(["Hub Two", "Prose", "Shelf"]);
    expect(r.fields("Hub Two")).toMatchObject({ text: "the hub", tags: "[[Hub Two]] keep", status: "kept" });
    expect([r.fields("Shelf")!["list"], r.text("Prose"), r.fields("Bystander")!["tags"]]).toEqual(["[[Hub Two]] Other", "see [[Hub Two]] here", "keep"]);
    expect(r.fields("Hub")!["tags"], "no tag stands twice").toBeUndefined();
    expect((await r.render({ title: "Hub" }))["text"]).toContain("the hub");
    expect((await r.get({ title: "Hub" }))["movedTo"]).toMatchObject({ title: "Hub Two" });
    expect(await r.get({ title: "Hub Two" })).not.toHaveProperty("movedTo");
  });

  test("what names a section follows its meme: links, tags and a relinked field, beside what names the meme itself", async () => {
    const B_SLOT = `${MEME}#/b`, FIELD = "$:/config/flibbles/relink/fields/points-at";
    await r.family("a", "b");
    await r.hold(DAEMON, MEME, A_SLOT, B_SLOT);
    r.wiki.addTiddler({ title: FIELD, text: "title" });
    await r.seat(DAEMON, { title: "Both", text: `see [[${MEME}]], [[${A_SLOT}]] and [[b|${B_SLOT}]]`, tags: `${MEME} ${A_SLOT}`, "points-at": A_SLOT });
    await r.seat(DAEMON, { title: "Section alone", text: `see [[${B_SLOT}]]` });
    const dry = await r.rename({ title: MEME, to: TO, dry: "summary" });
    expect(dry).toMatchObject({ decision: "renamed", relinked: expect.arrayContaining(["Both", "Section alone"]) });
    expect(r.text("Both"), "a preview lands nothing").toContain(`[[${A_SLOT}]]`);
    expect(await r.rename({ title: MEME, to: TO })).toMatchObject({ decision: "renamed" });
    expect(r.fields("Both")).toMatchObject({ text: `see [[${TO}]], [[${TO}#/a]] and [[b|${TO}#/b]]`, tags: `${TO} ${TO}#/a`, "points-at": `${TO}#/a` });
    expect(r.text("Section alone")).toBe(`see [[${TO}#/b]]`);
  });

  test("words once said keep their text while their tag follows; one that says the old name and files nothing takes no write", async () => {
    const filed = "lar:///ha.ka.ba/memory/hooili/filed", spoke = "lar:///ha.ka.ba/memory/hooili/spoke";
    await r.seat(DAEMON, { title: "Hub", text: "the hub" }, { title: filed, text: "we read [[Hub]]", tags: "Hub" }, { title: spoke, text: "we left [[Hub]]" });
    const out = await r.rename({ title: "Hub", to: "Hub Two" });
    expect(out).toMatchObject({ decision: "renamed", relinked: [filed] });
    expect([r.text(filed), r.fields(filed)!["tags"], r.text(spoke)]).toEqual(["we read [[Hub]]", "[[Hub Two]]", "we left [[Hub]]"]);
  });

  test("a meme moves whole with its slots, or not at all", async () => {
    await r.family("a");
    await r.hold(DAEMON, MEME, A_SLOT);
    await r.seat(DAEMON, { title: `${TO}#/a`, text: "squatter" });
    expect(await r.rename({ title: MEME, to: TO })).toMatchObject(refused("rename-target-stands"));
    expect([r.stands(A_SLOT), r.stands(TO)]).toEqual([true, false]);
    await r.del({ title: `${TO}#/a` });
    expect(await r.rename({ title: MEME, to: TO })).toMatchObject({ decision: "renamed" });
    expect([r.stands(A_SLOT), r.stands(`${TO}#/a`), r.fields(MEME)!["forward-to"]]).toEqual([false, true, TO]);
  });

  test("refuses by name, and nothing moves", async () => {
    await r.family("a");
    await r.hold(DAEMON, "Note 01", "Note 02", MEME, A_SLOT);
    await r.seat(DAEMON, { title: "$:/config/Thing", text: "yes" });
    await r.seat(CANON, { title: "Law", text: "house words" });
    const before = JSON.stringify(r.wiki.allTitles().sort());
    for (const [title, to, refusal, says] of [
      ["Note 01", "Other", "rename-target-stands", 'lares delete title="Other"'], ["Note 02", "Note 02", "rename-same-title", ""],
      [A_SLOT, `${MEME}#/z`, "slot-without-root", `lares rename title="${MEME}"`], ["Law", "Mine now", "rename-source-layer", CANON], ["Other", "Else", "rename-source-layer", "carries no layer's stamp"],
    ] as const) {
      const out = await r.rename({ title, to });
      expect(out, title).toMatchObject(refused(refusal));
      expect(out["why"], title).toContain(says);
    }
    expect(await r.rename({ title: "Missing", to: "Else" })).toMatchObject({ decision: "absent" });
    await expect(r.rename({ title: "Note 02", to: "Note Two" }, reader)).rejects.toThrow(/cap-denied/);
    for (const [title, to, reason] of [["$:/config/Thing", "Thing", "rename-system-title"], ["Note 01", "$:/tags/StartupAction", "rename-system-title"], ["Note 01", " $:/tags/StartupAction", "fields-malformed"]] as const) {
      for (const asker of ["seat", "cli"] as const) await expect(r.rename({ title, to }, { asker }), title).rejects.toMatchObject({ reason });
    }
    expect(JSON.stringify(r.wiki.allTitles().sort())).toBe(before);
  });

  test("a link it could not carry stops the whole rename: one in a layer this face cannot write, one the new title does not fit", async () => {
    await r.seat(DAEMON, { title: "Hub", text: "the hub" }, { title: "Mine", tags: "[[Hub]]" });
    await r.seat(PERSONAL, { title: "Their child", tags: "[[Hub]]" });
    const far = await r.rename({ title: "Hub", to: "Hub Two" }, only);
    expect(far).toMatchObject({ ...refused("rename-referrers-unreachable"), unreachable: 1 });
    const misfit = await r.rename({ title: "Hub", to: "Hub ]] Two" }, only);
    expect(misfit).toMatchObject({ ...refused("rename-relink-impossible"), impossible: 2 });
    expect(misfit["why"]).toContain('"Mine"');
    for (const out of [far, misfit]) expect(JSON.stringify(out)).not.toContain("Their child");
    expect([r.fields("Mine")!["tags"], r.fields("Hub")!["forward-to"], r.stands("Hub Two")]).toEqual(["Hub", undefined, false]);
  });

  test("a copy over a shared page goes to its new name, and the old name shows the shared page: no forwarder covers it, so no hand gets asked", async () => {
    const title = "lar:///t/note";
    await r.seat(CANON, { title, text: "canon words" }, { title: "Canon's own list", tags: title });
    await r.seat(DAEMON, { title, text: "mine" }, { title: "My list", tags: title });
    expect(await r.rename({ title, to: TO, dry: "summary" })).toMatchObject({ decision: "renamed", shows: CANON, preview: { shows: CANON } });
    const out = await r.rename({ title, to: TO });
    expect(out).toMatchObject({ decision: "renamed", shows: CANON, relinked: ["My list"], skipped: 1 });
    expect(out).not.toHaveProperty("forwarder");
    expect([r.text(TO), r.text(title), r.fields(title)!["forward-to"]]).toEqual(["mine", "canon words", undefined]);
    expect([r.fields("My list")!["tags"], r.fields("Canon's own list")!["tags"]]).toEqual([TO, title]);
  });

  test("a new name another layer holds takes a hand alone, for the rename would cover that page", async () => {
    await r.seat(PERSONAL, { title: TO, text: "theirs beneath" });
    await r.seat(DAEMON, { title: "Note 03", text: "mine" });
    const asked = await r.rename({ title: "Note 03", to: TO }, { asker: "seat" }).catch((fault: { reason: string }) => fault.reason);
    expect(asked).toBe("hand-act-only");
    expect(r.text(TO)).toBe("theirs beneath");
  });

  test("a meme's copy takes its sections to the new name, those the shared meme holds as copies, and the shared meme stands whole", async () => {
    await r.family("a", "b");
    await r.hold(CANON, MEME, A_SLOT, `${MEME}#/b`);
    const { title: _root, ...rootFields } = r.fields(MEME)!, { title: _slot, ...slotFields } = r.fields(A_SLOT)!, was = r.text(A_SLOT);
    await r.seat(DAEMON, { ...rootFields, title: MEME }, { ...slotFields, title: A_SLOT, text: "my own section" });
    const out = await r.rename({ title: MEME, to: TO });
    expect(out).toMatchObject({ decision: "renamed", shows: CANON });
    expect([r.text(`${TO}#/a`), r.stands(`${TO}#/b`), r.stands(TO)]).toEqual(["my own section", true, true]);
    expect([r.text(A_SLOT), r.stands(`${MEME}#/b`), r.fields(MEME)!["forward-to"]]).toEqual([was, true, undefined]);
  });

  test("a meme whose page calls its sections refuses a plain title, which no call can hold, and every word stays", async () => {
    await r.family("a", "b");
    await r.hold(DAEMON, MEME, A_SLOT, `${MEME}#/b`);
    const stood = [r.text(MEME), r.text(A_SLOT), r.text(`${MEME}#/b`)];
    expect(await r.rename({ title: MEME, to: "Plain Page" })).toMatchObject(refused("rename-relink-impossible"));
    expect([r.text(MEME), r.text(A_SLOT), r.text(`${MEME}#/b`), r.stands("Plain Page")]).toEqual([...stood, false]);
  });

  test("counts what this face may not read and never names it", async () => {
    const setups: ReadonlyArray<readonly [string, () => Promise<void>, string, string, Record<string, unknown>]> = [
      ["a path child", () => r.seat(PERSONAL, { title: `${MEME}/hidden`, text: "theirs" }), MEME, TO, { decision: "renamed", withheld: 1 }],
      ["a slot", () => r.seat(PERSONAL, { ...r.fields(A_SLOT)!, title: A_SLOT }), MEME, TO, { ...refused("rename-source-layer"), withheld: 1 }],
      ["a squatter on a slot", () => r.seat(PERSONAL, { title: `${TO}#/a`, text: "theirs" }), MEME, TO, { ...refused("rename-target-stands"), withheld: 1 }],
      ["a squatter", () => r.seat(PERSONAL, { title: "Hidden note", text: "theirs" }), "Note 01", "Hidden note", refused("rename-target-stands")],
    ];
    for (const [what, hide, title, to, expected] of setups) {
      r = await rig({ shore: true, personal: true, relink: true });
      await r.family("a");
      await r.hold(DAEMON, MEME, A_SLOT, "Note 01");
      await hide();
      const out = await r.rename({ title, to }, only);
      expect(out, what).toMatchObject(expected);
      expect(JSON.stringify([out["why"], out["leaves"], out["preview"]]), what).not.toMatch(/hidden|theirs|personal|lares delete/);
    }
  });
});
