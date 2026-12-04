import { describe, expect, test } from "vitest";
import { measureChurn, writeChurn, publishChurn, CHURN_ROOT, type ChurnHouse } from "../src/churn-gauge.js";

describe("canon churn", () => {
  test("counts distinct landings per current meme, including unmoved memes, not unrelated files", async () => {
    const files = new Map([["bags/a/a.mem", "<<^ code=`&#x0001;` to=`lar:///a.x.moves`>>"], ["bags/a/b.mem", 'title = "lar:///b.x.moves"'], ["bags/a/c.mem", 'title = "lar:///c.x.moves"']]);
    const log = "\0LANDING\0one\0bags/a/a.mem\0bags/a/a.mem\0bags/a/b.mem\0other.txt\0\0LANDING\0two\0bags/a/a.mem\0bags/deleted.mem\0";
    expect(measureChurn(files, log, 2)).toEqual([
      { title: "lar:///a.x.moves", revisions: 2 }, { title: "lar:///b.x.moves", revisions: 1 }, { title: "lar:///c.x.moves", revisions: 0 },
    ]);
  });
  test("writes one JSON data tiddler in place of per-meme records", async () => {
    const rows = new Map<string, Record<string, string> & { text?: string }>();
    const house: ChurnHouse = { put: async (title, fields, text) => { rows.set(title, { ...fields, text }); return true; } };
    await writeChurn(house, [{ title: "lar:///a/x", revisions: 0 }, { title: "lar:///b/x", revisions: 3 }], 7, "abc");
    expect(rows.size).toBe(1);
    expect(rows.get(CHURN_ROOT)).toMatchObject({ type: "application/json" });
    expect(JSON.parse(rows.get(CHURN_ROOT)!.text!)).toEqual({ head: "abc", landings: 7, rows: { "lar:///a/x": 0, "lar:///b/x": 3 } });
  });
  test("exports one post-raise callable", async () => {
    const rows: Record<string, string>[] = [];
    await publishChurn({ put: async (_title, fields) => { rows.push(fields); return true; } }, [{ title: "lar:///x.y.z", revisions: 2 }], 1, "head");
    expect(rows).toHaveLength(1);
  });
});
