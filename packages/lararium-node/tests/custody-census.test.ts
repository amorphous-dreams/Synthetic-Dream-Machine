import { describe, expect, it } from "vitest";
import { carrierTable, CUSTODY_PARTS, type CarrierSpec, type CustodyPart } from "../src/vault-carriers.js";

/**
 * The K15 step-zero node census, held as data: every record the spec's table names (`docs/pono/k15-custody-step-zero`
 * #/record-census-node), in its order, beside the classes it sorts into and whether the spec marks it LEAD. A record the
 * spec adds or drops moves this list in the same commit.
 */
const SPEC: ReadonlyArray<readonly [record: string, classes: readonly CustodyPart[], lead: boolean]> = [
  ["vessel-key", ["S"], true], ["relay-gate-seed", ["S"], false], ["vessel-kel", ["F"], false], ["vessel-rotating", ["S"], true], ["s-slots", ["D", "S"], true], ["sk-slots", ["S"], true], ["fk-slots", ["D"], false], ["ward-slots", ["D"], false], ["face-index", ["F"], false],
  ["charter", ["F"], false], ["carried-charter", ["F"], false],
  ["carriage-consent", ["F"], false], ["nexus-key-line", ["F"], false], ["carriage-admit", ["F"], false],
  ["sealed-rest", ["F"], false], ["sealed-own", ["F"], true], ["sealed-chunk", ["F"], false],
  ["gate-root", ["D"], true], ["veil-archive", ["D"], true], ["veil-archive-prev", ["D"], false], ["veil-archive-aside", ["D"], false], ["veil-lift", ["D"], false], ["face-atom", ["D"], false], ["face-anchor", ["D"], false], ["face-atom-ask", ["D"], false], ["promoted", ["D"], false], ["kapae-local", ["D"], false], ["face-owner", ["D"], false], ["face-ward-key", ["D"], false],
  ["switch-acts", ["D"], false], ["mailbox", ["D"], false], ["hand-store-records", ["D"], false], ["enroll-pending", ["D"], true], ["grant-pending", ["D"], true], ["admissions", ["D"], true],
  ["anchors", ["D"], false], ["persona-roster", ["D"], false],
  ["persona-petnames", ["D"], false], ["persona-declarations", ["D"], false],
  ["public-handles", ["D"], false], ["vessel-face-key", ["D"], false], ["face-address-secret", ["D"], false],
  ["vessel-face-tag", ["D"], false], ["vessel-face-tag-ask", ["D"], false],
  ["fleet-join-pending", ["D"], false], ["face-join-record", ["D"], false], ["handle-book", ["D"], false],
  ["recovery-contact-set", ["D"], false], ["face-provisional", ["D"], false], ["hosting-state", ["D"], false],
  ["hosting-spent", ["D"], false], ["hosting-carry", ["D"], false], ["walk", ["D"], false],
  ["gate-memory", ["D"], false], ["transition-pending", ["F"], false], ["transitions", ["F"], false],
  ["cofound", ["D"], false], ["outbox-key", ["D"], false], ["sealed-outbox", ["D"], false],
  ["persona-root", ["D"], false], ["face-proof-key", ["D"], false], ["seat-key", ["D"], false],
  ["intent-relay-key", ["S"], false], ["intent-relay-faces", ["S"], false], ["secret-home", ["S"], false],
  ["cadence-key", ["D"], false], ["restore-pending", ["D"], false], ["device-share", ["D"], false],
];

/** The spec's node S candidates: the only records that may carry an S part. */
const S_RECORDS = new Set(["vessel-key", "relay-gate-seed", "vessel-rotating", "s-slots", "sk-slots", "intent-relay-key", "intent-relay-faces", "secret-home"]);
const JOINTS = new Set(["place-signer", "archive-record-selector"]);

/** Every refusal the census law reads off a table, named; an empty list reads green. */
function refusals(table: readonly CarrierSpec[], spec = SPEC): string[] {
  const out: string[] = [];
  for (const r of table) {
    const t = r.target as CarrierSpec["target"] | undefined;
    if (t === undefined || t === null) { out.push(`${r.record}: declares no target`); continue; }
    if (t.classes.length === 0) out.push(`${r.record}: empty classes`);
    for (const c of t.classes) if (!CUSTODY_PARTS.includes(c)) out.push(`${r.record}: unknown class ${String(c)}`);
    if (new Set(t.classes).size !== t.classes.length) out.push(`${r.record}: repeats a class`);
    if (t.classes.includes("S")) {
      if (!S_RECORDS.has(r.record)) out.push(`${r.record}: S on a record the spec does not name`);
      if (!t.lead && t.joint === null && !["relay-gate-seed", "intent-relay-key", "intent-relay-faces", "secret-home"].includes(r.record)) out.push(`${r.record}: S record neither LEAD nor joint`);
    }
    if (t.joint !== null && !JOINTS.has(t.joint)) out.push(`${r.record}: unknown joint ${t.joint}`);
    if (["hot", "cold", "outbox", "face-hot", "face-cold"].includes(r.custody) && !t.classes.includes("D") && !["intent-relay-key", "intent-relay-faces", "secret-home"].includes(r.record)) out.push(`${r.record}: ${r.custody} record without a D part`);
    if (r.custody === "floor-plain" && !t.classes.includes("F")) out.push(`${r.record}: floor-plain record without an F part`);
  }
  const names = table.map((r) => r.record);
  for (const [record] of spec) if (!names.includes(record)) out.push(`${record}: spec record missing from the table`);
  for (const n of names) if (!spec.some(([record]) => record === n)) out.push(`${n}: table record the spec does not name`);
  for (const [record, classes, lead] of spec) {
    const r = table.find((x) => x.record === record);
    if (r?.target === undefined) continue;
    if (JSON.stringify(r.target.classes) !== JSON.stringify(classes)) out.push(`${record}: classes ${r.target.classes.join("/")} against the spec's ${classes.join("/")}`);
    if (r.target.lead !== lead) out.push(`${record}: lead ${r.target.lead} against the spec's ${lead}`);
  }
  return out;
}

describe("the node custody census (K15 step zero)", () => {
  const table = carrierTable();

  it("sorts every table record exactly as the spec's census sorts it", () => {
    expect(refusals(table)).toEqual([]);
    expect(table.map((r) => r.record)).toEqual(SPEC.map(([record]) => record));
  });

  it("carries S only on the named place and relay records and slot trees", () => {
    expect(table.filter((r) => r.target.classes.includes("S")).map((r) => r.record)).toEqual([...S_RECORDS]);
  });

  it("gives every face hot, cold and outbox record a D part", () => {
    const sealed = table.filter((r) => ["hot", "cold", "outbox", "face-hot", "face-cold"].includes(r.custody) && !["intent-relay-key", "intent-relay-faces", "secret-home"].includes(r.record));
    expect(sealed.length).toBeGreaterThan(20);
    for (const r of sealed) expect(r.target.classes).toContain("D");
  });

  it("names the two open joints on the records that wait on them", () => {
    const joints = Object.fromEntries(table.filter((r) => r.target.joint !== null).map((r) => [r.record, r.target.joint]));
    expect(joints).toEqual({
      "vessel-key": "place-signer", "vessel-rotating": "place-signer", "s-slots": "place-signer",
      "veil-archive": "archive-record-selector",
    });
  });

  // CONTROLS: the scan reads a table red when the law breaks, so a green table above proves something.
  describe("controls", () => {
    const strip = (name: string): CarrierSpec[] => table.map((r) => (r.record === name ? ({ ...r, target: undefined } as unknown as CarrierSpec) : r));
    const retarget = (name: string, target: CarrierSpec["target"]): CarrierSpec[] => table.map((r) => (r.record === name ? { ...r, target } : r));

    it("refuses a record with no target", () => {
      expect(refusals(strip("walk"))).toContain("walk: declares no target");
    });
    it("refuses an empty classes list", () => {
      expect(refusals(retarget("walk", { classes: [], lead: true, joint: null }))).toContain("walk: empty classes");
    });
    it("refuses an S record the spec does not name", () => {
      expect(refusals(retarget("gate-root", { classes: ["S"], lead: true, joint: null }))).toContain("gate-root: S on a record the spec does not name");
    });
    it("refuses an S record that is neither LEAD nor joint", () => {
      expect(refusals(retarget("sk-slots", { classes: ["S"], lead: false, joint: null }))).toContain("sk-slots: S record neither LEAD nor joint");
    });
    it("refuses a hot record that falls to F", () => {
      expect(refusals(retarget("anchors", { classes: ["F"], lead: false, joint: null }))).toContain("anchors: face-hot record without a D part");
    });
    it("refuses a table missing a spec record and one adding a record", () => {
      expect(refusals(table.filter((r) => r.record !== "device-share"))).toContain("device-share: spec record missing from the table");
      expect(refusals(table, SPEC.filter(([record]) => record !== "device-share"))).toContain("device-share: table record the spec does not name");
    });
  });
});
